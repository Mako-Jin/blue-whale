// 南郊农庄服务端接口（/farm/v1）
//
// 登录后农场状态以服务端为权威：作物目录、32 块菜畦、粮仓与农事册都从后端读取；
// 游客无 token 时调用方继续使用本地存档，不影响单机玩法。

import { setCropCatalog, type CropDef, type SeasonIndex } from './farm-crops';
import { emptyPlots, type PlotStage, type PlotState } from './farm-plots';
import type { FarmStore } from './farm-save';

/** 服务端作物目录项 */
export interface FarmServerCrop {
  id: string | number;
  cropCode: string;
  nameZh: string;
  nameEn: string;
  season: number;
  growSeconds: number;
  growMs: number;
  waterBoost: number;
  yieldAmount: number;
  leafColor: string;
  ripeColor: string;
  /** 植株形态参数（米/片），缺省前端按内置兜底 */
  plantHeight?: number;
  stemWidth?: number;
  leafCount?: number;
  leafWidth?: number;
  leafLength?: number;
  fruitSize?: number;
  leaf: number;
  ripe: number;
  iconUrl?: string | null;
  enabled: boolean;
  sortNo: number;
  description?: string | null;
}

/** 服务端菜畦状态 */
export interface FarmServerPlot {
  index: number;
  cropCode: string | null;
  plantedAt: number | null;
  wateredAt: number | null;
  watered: boolean;
  growthMs: number;
  totalMs: number;
  progress: number;
  stage: string;
  paused: boolean;
  ripe: boolean;
}

/** 服务端农场完整状态 */
export interface FarmServerState {
  serverTime: number;
  season: number;
  stateVersion: number;
  plots: FarmServerPlot[];
  granary: Record<string, number>;
  album: string[];
  crops: FarmServerCrop[];
}

/** 本地存档导入的单块菜畦 */
export interface FarmImportPlot {
  index: number;
  cropCode: string;
  /** 本地播种时间（epoch 毫秒） */
  plantedAt: number;
  /** 本地是否已浇水 */
  watered: boolean;
}

/** 本地存档一次性导入请求 */
export interface FarmImportPayload {
  expectedVersion: number;
  plots: FarmImportPlot[];
  granary: Record<string, number>;
  album: string[];
}

/** 收获结果 */
export interface FarmServerHarvest {
  plotIndex: number;
  cropCode: string;
  amount: number;
  firstTime: boolean;
  state: FarmServerState;
}

/** 统一响应体 */
interface Envelope<T> {
  code?: number;
  message?: string;
  data?: T;
}

/** 农庄接口错误：保留业务码，便于识别版本冲突（41901） */
export class FarmApiError extends Error {
  readonly code: number;

  constructor(code: number, message: string) {
    super(message);
    this.name = 'FarmApiError';
    this.code = code;
  }
}

const BASE = '/farm/v1';

async function parse<T>(response: Response): Promise<T> {
  const payload = (await response.json().catch(() => null)) as Envelope<T> | null;
  if (!response.ok || !payload) {
    throw new FarmApiError(response.status, `HTTP ${response.status}`);
  }
  if (payload.code !== 0 || payload.data === undefined) {
    throw new FarmApiError(payload.code ?? response.status, payload.message ?? '农庄请求失败');
  }
  return payload.data;
}

function headers(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

/** 拉取农场状态 */
export async function fetchFarmState(token: string): Promise<FarmServerState> {
  const response = await fetch(`${BASE}/state`, { headers: headers(token) });
  return parse<FarmServerState>(response);
}

/** 播种 */
export async function plantCrop(
  token: string,
  index: number,
  cropCode: string,
  expectedVersion: number,
): Promise<FarmServerState> {
  const response = await fetch(`${BASE}/plots/${index}/plant`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify({ cropCode, expectedVersion }),
  });
  return parse<FarmServerState>(response);
}

/** 浇水 */
export async function waterPlotRemote(
  token: string,
  index: number,
  expectedVersion: number,
): Promise<FarmServerState> {
  const response = await fetch(`${BASE}/plots/${index}/water`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify({ expectedVersion }),
  });
  return parse<FarmServerState>(response);
}

/** 一次性导入本地旧存档（仅空白农场可用） */
export async function importFarmState(
  token: string,
  payload: FarmImportPayload,
): Promise<FarmServerState> {
  const response = await fetch(`${BASE}/state/import`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(payload),
  });
  return parse<FarmServerState>(response);
}

/** 从一帧 SSE 的 data 里取出版本号；心跳/坏帧返回 null */
function stateVersionOf(data: string): number | null {
  try {
    const payload = JSON.parse(data) as { stateVersion?: unknown };
    const version = Number(payload.stateVersion);
    return Number.isFinite(version) && version > 0 ? version : null;
  } catch {
    return null;
  }
}

/**
 * 订阅农场状态变更（SSE over fetch）。
 *
 * <p>不用 `EventSource`：它无法携带 `Authorization` 头，而农庄接口依赖 Bearer
 * token（网关注入身份头）。这里用 fetch 流式读取，断线时以 reject 结束，
 * 由调用方退避重连。事件只含版本号，收到后自行决定是否重拉完整状态。</p>
 *
 * @param token 登录令牌
 * @param onVersion 收到新版本号时回调
 * @param signal 取消信号（页面卸载/重新登录时中止）
 * @returns 流正常结束（服务端关闭）时 resolve；网络错误时 reject
 */
export async function streamFarmEvents(
  token: string,
  onVersion: (version: number) => void,
  signal: AbortSignal,
): Promise<void> {
  const response = await fetch(`${BASE}/events`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' },
    signal,
  });
  if (!response.ok || !response.body) {
    throw new FarmApiError(response.status, `HTTP ${response.status}`);
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return;
    buffer += decoder.decode(value, { stream: true });
    let boundary = buffer.indexOf('\n\n');
    while (boundary >= 0) {
      const frame = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      const data = frame
        .split('\n')
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).trim())
        .join('\n');
      if (data) {
        const version = stateVersionOf(data);
        if (version !== null) onVersion(version);
      }
      boundary = buffer.indexOf('\n\n');
    }
  }
}

/** 收获 */
export async function harvestPlotRemote(
  token: string,
  index: number,
  expectedVersion: number,
): Promise<FarmServerHarvest> {
  const response = await fetch(`${BASE}/plots/${index}/harvest`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify({ expectedVersion }),
  });
  return parse<FarmServerHarvest>(response);
}

/**
 * 把服务端作物目录映射为前端 CropDef 并注入。
 *
 * @param crops 服务端已启用作物
 */
export function applyCropCatalog(crops: readonly FarmServerCrop[]): void {
  if (crops.length === 0) {
    setCropCatalog(null);
    return;
  }
  const list: CropDef[] = crops.map((crop) => {
    // 后端 Long 统一序列化为字符串，这里显式收敛为 number，避免前端做时间算术时隐式转换
    const growSeconds = Number(crop.growSeconds) || 0;
    const growMs = Number(crop.growMs) || growSeconds * 1000;
    return {
      id: crop.cropCode,
      zh: crop.nameZh,
      en: crop.nameEn,
      season: Math.max(0, Math.min(3, Number(crop.season))) as SeasonIndex,
      growMs,
      waterBoost: Number(crop.waterBoost),
      yield: Number(crop.yieldAmount),
      leaf: Number(crop.leaf),
      ripe: Number(crop.ripe),
      plantHeight: Number(crop.plantHeight ?? 0.55),
      stemWidth: Number(crop.stemWidth ?? 0.07),
      leafCount: Number(crop.leafCount ?? 3),
      leafWidth: Number(crop.leafWidth ?? 0.16),
      leafLength: Number(crop.leafLength ?? 0.38),
      fruitSize: Number(crop.fruitSize ?? 0),
      iconUrl: crop.iconUrl ?? null,
    };
  });
  setCropCatalog(list);
}

/**
 * 服务端状态映射为本地渲染用存档结构。
 *
 * @param state 服务端状态
 * @returns 地块、粮仓与农事册
 */
export function toFarmStore(state: FarmServerState): FarmStore {
  const plots = emptyPlots();
  for (const item of state.plots) {
    if (item.index < 0 || item.index >= plots.length) continue;
    const stage = toStage(item.stage);
    const plot: PlotState = {
      cropId: item.cropCode,
      plantedAt: Number(item.plantedAt ?? 0),
      wateredAt: item.wateredAt == null ? null : Number(item.wateredAt),
      serverStage: stage,
      serverProgress: Number(item.progress) || 0,
      serverPaused: item.paused,
    };
    plots[item.index] = plot;
  }
  return {
    plots,
    granary: { ...state.granary },
    album: [...state.album],
  };
}

function toStage(stage: string): PlotStage {
  if (stage === 'seed' || stage === 'sprout' || stage === 'ripe' || stage === 'empty') {
    return stage;
  }
  return 'empty';
}
