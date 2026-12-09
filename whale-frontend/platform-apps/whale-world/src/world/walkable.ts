/**
 * 可行走域：城内方块 + 南门桥廊 + 农庄院门连接段 + 农庄地块。
 *
 * <p>为什么不是把方形钳位直接放大：护城河（116–130 米）与城外坡地都没有
 * 碰撞体，放成一个大方块玩家会直接走进水里。这里把「能站的地方」显式
 * 写成四块的并集，移动钳位与寻路网格共用同一个判定——两套各写一份，
 * 就会出现「寻路能到、人走不过去」的静默失效。</p>
 */

import { FARM } from './farm-layout';
import { CITY_GEOMETRY } from './layout';
import { FARM_GATE_CORRIDOR, SOUTH_GATE_CORRIDOR } from './outside-games';

/** 城内方形边界：沿用既有口径（外墙内收 4 米） */
export const CITY_WALK_BOUND = CITY_GEOMETRY.outerWall - 4;

/** 寻路网格覆盖范围：必须包住农庄最南端（167 米） */
export const NAV_BOUND = 172;

/**
 * 世界坐标是否可站。
 *
 * @param cityBound 城内方形半径；正常玩法取 `CITY_WALK_BOUND`，
 *   单测注入不同外墙时由调用方传入同一个值。
 */
export function isWalkable(x: number, z: number, cityBound: number = CITY_WALK_BOUND): boolean {
  if (Math.abs(x) <= cityBound && Math.abs(z) <= cityBound) {
    return true;
  }
  if (
    Math.abs(x) <= SOUTH_GATE_CORRIDOR.halfWidth &&
    z >= SOUTH_GATE_CORRIDOR.minZ &&
    z <= SOUTH_GATE_CORRIDOR.maxZ
  ) {
    return true;
  }
  if (
    Math.abs(x) <= FARM_GATE_CORRIDOR.halfWidth &&
    z >= FARM_GATE_CORRIDOR.minZ &&
    z <= FARM_GATE_CORRIDOR.maxZ
  ) {
    return true;
  }
  const farm = FARM.walkable;
  return x >= farm.minX && x <= farm.maxX && z >= farm.minZ && z <= farm.maxZ;
}

/**
 * 从 (px,pz) 走到 (nx,nz) 时允许落到的位置。
 *
 * <p>越界先试单轴滑行（沿围栏 / 墙边走动不粘手），两轴都不行才原地停下。
 * 与三点寻路不同，这里只处理一帧不到 0.1 米的子步，不需要真正的 A*。</p>
 */
export function slideWalkable(
  px: number,
  pz: number,
  nx: number,
  nz: number,
  cityBound: number = CITY_WALK_BOUND,
): { x: number; z: number } {
  if (isWalkable(nx, nz, cityBound)) return { x: nx, z: nz };
  /* 从城内贴边往外走时保留原有的方形钳位手感：把越界分量夹回边界，
     只要夹完仍可站就采用（测试与老玩家都依赖"贴墙停在 106"这个行为）。 */
  if (Math.abs(px) <= cityBound && Math.abs(pz) <= cityBound) {
    const cx = Math.max(-cityBound, Math.min(cityBound, nx));
    const cz = Math.max(-cityBound, Math.min(cityBound, nz));
    if (isWalkable(cx, cz, cityBound)) return { x: cx, z: cz };
  }
  if (isWalkable(nx, pz, cityBound)) return { x: nx, z: pz };
  if (isWalkable(px, nz, cityBound)) return { x: px, z: nz };
  return { x: px, z: pz };
}
