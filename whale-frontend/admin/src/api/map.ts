// 地图服务管理 API（经网关 → whale-service-map /map）
// Key 只以脱敏形式返回；保存时留空表示不修改。

import { get, put } from './client';

/** 供应商接入配置视图（GET /map/v1/provider/settings） */
export interface MapProviderSettingVO {
  /** 供应商名：amap / tencent */
  provider: string;
  /** 是否已配置（Key 与基址齐全且启用） */
  configured: boolean;
  /** 脱敏 Key */
  keyMasked?: string;
  /** Key 来源：DB / ENV / NONE */
  keySource?: string;
  /** 接口基址 */
  baseUrl?: string;
  /** 月度配额上限（0 表示不限） */
  monthlyQuota: number;
  /** 状态：1 启用 / 0 停用 */
  status: number;
  /** 配置版本 */
  version?: number;
  /** 后端 Long 序列化为字符串 */
  updatedBy?: string;
  updateTime?: string;
  /** 本月已用次数 */
  usedThisMonth: number;
  /** 本月上限（0 表示不限） */
  monthlyLimit: number;
  /** 本月剩余（上限为 0 时返回 -1） */
  monthlyRemaining: number;
}

/** 供应商配置保存入参（PUT /map/v1/provider/settings/{provider}） */
export interface MapProviderSettingInput {
  /** 新 Key；留空表示不修改 */
  apiKey?: string;
  baseUrl?: string;
  monthlyQuota?: number;
  status?: number;
}

/** 调用方 IP 白名单视图（GET /map/v1/access/settings） */
export interface MapAccessSettingVO {
  /** 每行一个 IP 或 CIDR；空表示不限制 */
  ipWhitelist?: string;
  /** 生效规则数 */
  ruleCount?: number;
  /** 后端 Long 序列化为字符串 */
  updatedBy?: string;
  updateTime?: string;
}

/** 白名单保存入参（PUT /map/v1/access/settings） */
export interface MapAccessSettingInput {
  ipWhitelist: string;
}

export function listMapProviderSettings(): Promise<MapProviderSettingVO[]> {
  return get<MapProviderSettingVO[]>('/map/v1/provider/settings');
}

export function saveMapProviderSetting(
  provider: string,
  input: MapProviderSettingInput,
): Promise<MapProviderSettingVO> {
  return put<MapProviderSettingVO>(`/map/v1/provider/settings/${provider}`, input);
}

export function getMapAccessSetting(): Promise<MapAccessSettingVO> {
  return get<MapAccessSettingVO>('/map/v1/access/settings');
}

export function saveMapAccessSetting(input: MapAccessSettingInput): Promise<MapAccessSettingVO> {
  return put<MapAccessSettingVO>('/map/v1/access/settings', input);
}
