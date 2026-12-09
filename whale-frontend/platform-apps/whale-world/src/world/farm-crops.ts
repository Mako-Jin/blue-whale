/**
 * 农庄作物表（第一个游戏类的静态数据）。
 *
 * <p>四季各一种主作物：春青菜、夏西瓜、秋稻谷、冬萝卜。换季不删旧苗，
 * 只是非适种季停止生长；冬季的萝卜按温棚半速算。生长时长是「现实分钟」，
 * 用绝对时间戳推进，关掉页面也照长。</p>
 */

/** 季候下标：与 world-calendar.ts / world.season 一致 */
export type SeasonIndex = 0 | 1 | 2 | 3;

export interface CropDef {
  id: string;
  zh: string;
  en: string;
  /** 适种季（0 春 / 1 夏 / 2 秋 / 3 冬） */
  season: SeasonIndex;
  /** 全熟所需毫秒（未浇水） */
  growMs: number;
  /** 浇水一次缩短的比例（0.4 = 少等 40%） */
  waterBoost: number;
  /** 收获数量 */
  yield: number;
  /** 苗期颜色 */
  leaf: number;
  /** 成熟颜色 */
  ripe: number;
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
  /** 管理端上传的图标地址（可空；3D 端按形态参数渲染） */
  iconUrl?: string | null;
}

export const FARM_CROPS: readonly CropDef[] = [
  {
    id: 'qingcai',
    zh: '青菜',
    en: 'Greens',
    season: 0,
    growMs: 3 * 60_000,
    waterBoost: 0.4,
    yield: 2,
    leaf: 0x6f9a45,
    ripe: 0xa8c95a,
    plantHeight: 0.45,
    stemWidth: 0.05,
    leafCount: 4,
    leafWidth: 0.14,
    leafLength: 0.32,
    fruitSize: 0,
  },
  {
    id: 'xigua',
    zh: '西瓜',
    en: 'Watermelon',
    season: 1,
    growMs: 5 * 60_000,
    waterBoost: 0.4,
    yield: 1,
    leaf: 0x4f8a3d,
    ripe: 0x3f7f34,
    plantHeight: 0.35,
    stemWidth: 0.08,
    leafCount: 5,
    leafWidth: 0.28,
    leafLength: 0.55,
    fruitSize: 0.55,
  },
  {
    id: 'daogu',
    zh: '稻谷',
    en: 'Rice',
    season: 2,
    growMs: 6 * 60_000,
    waterBoost: 0.4,
    yield: 3,
    leaf: 0x7a9a3a,
    ripe: 0xd8b84a,
    plantHeight: 0.95,
    stemWidth: 0.05,
    leafCount: 6,
    leafWidth: 0.1,
    leafLength: 0.62,
    fruitSize: 0,
  },
  {
    id: 'luobo',
    zh: '萝卜',
    en: 'Radish',
    season: 3,
    growMs: 4 * 60_000,
    waterBoost: 0.4,
    yield: 2,
    leaf: 0x5f8b4a,
    ripe: 0xe8d8c8,
    plantHeight: 0.55,
    stemWidth: 0.06,
    leafCount: 5,
    leafWidth: 0.16,
    leafLength: 0.42,
    fruitSize: 0,
  },
];

let activeCrops: readonly CropDef[] = FARM_CROPS;
let cropById = new Map(activeCrops.map((crop) => [crop.id, crop]));

/**
 * 注入服务端作物目录；传空表示回退内置四季表（游客/离线）。
 *
 * @param list 服务端已启用作物（字段已映射为 CropDef）
 */
export function setCropCatalog(list: readonly CropDef[] | null): void {
  activeCrops = list && list.length > 0 ? [...list] : FARM_CROPS;
  cropById = new Map(activeCrops.map((crop) => [crop.id, crop]));
}

/** 当前生效的作物目录（服务端优先，游客回退内置表） */
export function allCrops(): readonly CropDef[] {
  return activeCrops;
}

/** 按 id 取作物；非法 id 返回 null */
export function cropOf(id: string | null): CropDef | null {
  return id ? (cropById.get(id) ?? null) : null;
}

/** 当前季候的推荐作物 */
export function cropForSeason(season: number): CropDef {
  return activeCrops.find((crop) => crop.season === season) ?? activeCrops[0] ?? FARM_CROPS[0];
}

/**
 * 当前季候的生长系数：0 = 停长，0.5 = 温棚半速，1 = 正常。
 *
 * <p>冬季萝卜虽是适种季，但露天只能按半速长（温棚口径）。</p>
 */
export function seasonFactor(crop: CropDef, season: number): number {
  if (crop.season !== season) return 0;
  return season === 3 ? 0.5 : 1;
}
