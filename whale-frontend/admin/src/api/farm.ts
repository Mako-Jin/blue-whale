// 南郊农庄作物目录管理 API（经网关 → whale-farm /farm）
// 作物目录为平台级共享资源：管理员新增/上下架后，玩家端动态读取，无需发版。

import { del, get, post, put } from './client';

/** 作物目录视图（GET /farm/v1/admin/crops） */
export interface FarmCropVO {
  /** 后端 Long 序列化为字符串 */
  id: string | number;
  /** 作物编码（平台唯一） */
  cropCode: string;
  nameZh: string;
  nameEn: string;
  /** 适种季：0 春 / 1 夏 / 2 秋 / 3 冬 */
  season: number;
  /** 未浇水全熟秒数 */
  growSeconds: number;
  /** 未浇水全熟毫秒 */
  growMs: number;
  /** 浇水缩短比例 */
  waterBoost: number;
  /** 收获数量 */
  yieldAmount: number;
  leafColor: string;
  ripeColor: string;
  /** 植株高度（米） */
  plantHeight: number;
  /** 茎粗（米） */
  stemWidth: number;
  /** 叶片数量 */
  leafCount: number;
  /** 叶宽（米） */
  leafWidth: number;
  /** 叶长（米） */
  leafLength: number;
  /** 果实直径（米，0 表示无果实） */
  fruitSize: number;
  /** 苗期颜色整数 0xRRGGBB */
  leaf: number;
  /** 成熟颜色整数 0xRRGGBB */
  ripe: number;
  iconUrl?: string | null;
  enabled: boolean;
  sortNo: number;
  description?: string | null;
  createTime?: string;
  updateTime?: string;
}

/** 新增/编辑入参 */
export interface FarmCropInput {
  cropCode: string;
  nameZh: string;
  nameEn: string;
  season: number;
  growSeconds: number;
  waterBoost: number;
  yieldAmount: number;
  leafColor: string;
  ripeColor: string;
  /** 植株高度（米） */
  plantHeight: number;
  /** 茎粗（米） */
  stemWidth: number;
  /** 叶片数量 */
  leafCount: number;
  /** 叶宽（米） */
  leafWidth: number;
  /** 叶长（米） */
  leafLength: number;
  /** 果实直径（米，0 表示无果实） */
  fruitSize: number;
  iconUrl?: string;
  enabled?: boolean;
  sortNo?: number;
  description?: string;
}

export function listFarmCrops(): Promise<FarmCropVO[]> {
  return get<FarmCropVO[]>('/farm/v1/admin/crops');
}

export function createFarmCrop(input: FarmCropInput): Promise<FarmCropVO> {
  return post<FarmCropVO>('/farm/v1/admin/crops', input);
}

export function updateFarmCrop(id: string | number, input: FarmCropInput): Promise<FarmCropVO> {
  return put<FarmCropVO>(`/farm/v1/admin/crops/${id}`, input);
}

export function changeFarmCropEnabled(
  id: string | number,
  enabled: boolean,
): Promise<FarmCropVO> {
  return post<FarmCropVO>(`/farm/v1/admin/crops/${id}/enabled`, { enabled });
}

export function deleteFarmCrop(id: string | number): Promise<void> {
  return del<void>(`/farm/v1/admin/crops/${id}`);
}
