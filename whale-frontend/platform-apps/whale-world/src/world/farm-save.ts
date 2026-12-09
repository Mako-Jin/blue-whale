/**
 * 农庄本地存档：新键 `bww-farm`，与曲牌 / 典籍 / 信件 / 城印各自独立。
 *
 * <p>结构带版本号，读到损坏或缺字段时静默退回空地——一块地坏掉不该让整座城进不去。
 * 隐私模式下 storage 为 null，读写都变成空操作，玩法仍能玩一局。</p>
 */

import { cropOf } from './farm-crops';
import { emptyPlots, normalizePlots, type PlotState } from './farm-plots';

/** 最小存储接口（window.localStorage 即可，单测可注入） */
export interface FarmStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface FarmStore {
  plots: PlotState[];
  /** 粮仓：作物 id → 数量 */
  granary: Record<string, number>;
  /** 农事册：收过的作物 id（首次收获记一条） */
  album: string[];
}

export const FARM_STORAGE_KEY = 'bww-farm';
/** 本地存档是否已尝试迁移到服务端（避免每次轮询重复导入） */
export const FARM_IMPORT_KEY = 'bww-farm-imported-v1';
const FARM_VERSION = 1;

/** 一块地都没种、粮仓为空的初始存档 */
export function emptyFarmStore(): FarmStore {
  return { plots: emptyPlots(), granary: {}, album: [] };
}

/** 读存档；任何异常都退回初始态 */
export function loadFarm(storage: FarmStorage | null): FarmStore {
  if (!storage) return emptyFarmStore();
  try {
    const raw = storage.getItem(FARM_STORAGE_KEY);
    if (!raw) return emptyFarmStore();
    const parsed = JSON.parse(raw) as Partial<FarmStore> & { version?: number };
    if (!parsed || parsed.version !== FARM_VERSION) return emptyFarmStore();
    return {
      plots: normalizePlots(parsed.plots),
      granary: sanitizeGranary(parsed.granary),
      album: sanitizeAlbum(parsed.album),
    };
  } catch {
    return emptyFarmStore();
  }
}

/** 写存档；写入失败静默忽略 */
export function saveFarm(storage: FarmStorage | null, store: FarmStore): void {
  if (!storage) return;
  try {
    storage.setItem(
      FARM_STORAGE_KEY,
      JSON.stringify({
        version: FARM_VERSION,
        plots: store.plots,
        granary: store.granary,
        album: store.album,
      }),
    );
  } catch {
    // 隐私模式 / 配额满：本局照玩，只是不留档
  }
}

/**
 * 本地存档是否有可迁移的农事进度。
 *
 * @param store 本地存档
 * @returns 有种下的作物、粮仓有收成或农事册非空时为 true
 */
export function hasFarmProgress(store: FarmStore): boolean {
  return (
    store.plots.some((plot) => plot.cropId !== null) ||
    Object.keys(store.granary).length > 0 ||
    store.album.length > 0
  );
}

/**
 * 记一次收获：粮仓累加、农事册首次收录。
 *
 * @returns 是否首次收这种作物（用来决定弹「新作物」还是普通入仓）
 */
export function recordHarvest(store: FarmStore, cropId: string, amount: number): boolean {
  if (!cropOf(cropId)) return false;
  store.granary[cropId] = (store.granary[cropId] ?? 0) + Math.max(0, Math.floor(amount));
  if (store.album.includes(cropId)) return false;
  store.album.push(cropId);
  return true;
}

function sanitizeGranary(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    const count = Number(value);
    if (cropOf(id) && Number.isFinite(count) && count > 0) {
      out[id] = Math.floor(count);
    }
  }
  return out;
}

function sanitizeAlbum(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return [
    ...new Set(raw.filter((id): id is string => typeof id === 'string' && Boolean(cropOf(id)))),
  ];
}
