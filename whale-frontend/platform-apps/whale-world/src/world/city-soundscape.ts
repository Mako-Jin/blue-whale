/**
 * 城区声景分区权重（P1.9）。
 *
 * <p>皇城、内城、外城在听觉上应当能分出来：皇城是宫墙内的低频风声与钟鼓余韵，
 * 内城是坊市人声，外城是开阔的街市与戏台。这里只做一件事：按玩家到城心的
 * 半径给出三条 0..1 的权重，权重之和恒为 1，供 {@code audio.ts} 交叉淡化。</p>
 *
 * <p>边界取自 `city-zoning.md` 与 `city-layout.json`：皇城半径 30、内城半径 58。
 * 两侧各留 2 米进入过渡、6 米完成过渡，避免玩家站在墙线上时声音突然切换。</p>
 */

export type CityZone = 'royal' | 'inner' | 'outer';

export interface CityZoneMix {
  royal: number;
  inner: number;
  outer: number;
}

/** 皇城墙半径（米） */
export const ROYAL_RADIUS = 30;
/** 内城墙半径（米） */
export const INNER_RADIUS = 58;
/** 过渡带宽度（米） */
export const ZONE_FADE = 6;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/**
 * 按世界坐标给出三区声景权重。
 *
 * @param x 玩家 x
 * @param z 玩家 z
 * @returns 三条权重，和为 1
 */
export function cityZoneMix(x: number, z: number): CityZoneMix {
  const r = Math.hypot(x, z);
  // 28→34 完成皇城→内城过渡；56→62 完成内城→外城过渡
  const toInner = clamp01((r - (ROYAL_RADIUS - 2)) / ZONE_FADE);
  const toOuter = clamp01((r - (INNER_RADIUS - 2)) / ZONE_FADE);
  return {
    royal: 1 - toInner,
    inner: toInner * (1 - toOuter),
    outer: toOuter,
  };
}

/**
 * 取权重最大的分区，用来触发「进皇城敲钟」这类一次性事件。
 *
 * @param mix 三区权重
 * @returns 当前主分区
 */
export function dominantCityZone(mix: CityZoneMix): CityZone {
  if (mix.royal >= mix.inner && mix.royal >= mix.outer) return 'royal';
  return mix.inner >= mix.outer ? 'inner' : 'outer';
}
