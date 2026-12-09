/**
 * 城外玩法节点注册表：第一个「游戏类」是南郊农庄。
 *
 * <p>以后果园、码头、灯会都往 {@link OUTSIDE_GAMES} 里加一条，行走域与
 * 小地图只认这张表，不再为每个玩法写一次特判。节点不进 30 座业务建筑、
 * 不进 32 枚城印、没有入口权限与路由。</p>
 */

import { FARM } from './farm-layout';

/** 桥廊与院门连接段：可行走域除城内方块外的两块 */
export const SOUTH_GATE_CORRIDOR = { halfWidth: 9, minZ: 106, maxZ: 130.5 } as const;
export const FARM_GATE_CORRIDOR = { halfWidth: 3, minZ: 130.5, maxZ: 131.5 } as const;

export interface OutsideGameDef {
  nodeKey: string;
  nameZh: string;
  nameEn: string;
  center: { x: number; z: number };
  /** 可行走域（围栏内） */
  walkable: { minX: number; maxX: number; minZ: number; maxZ: number };
}

/** 南郊农庄：城外第一个玩法节点 */
export const NANJIAO_FARM: OutsideGameDef = {
  nodeKey: 'nanjiao-farm',
  nameZh: '南郊农庄',
  nameEn: 'Southern Farm',
  center: { ...FARM.center },
  walkable: { ...FARM.walkable },
};

/** 城外玩法节点（按加入顺序） */
export const OUTSIDE_GAMES: readonly OutsideGameDef[] = [NANJIAO_FARM];

/** 按 nodeKey 查玩法节点 */
export function outsideGameOf(nodeKey: string): OutsideGameDef | undefined {
  return OUTSIDE_GAMES.find((game) => game.nodeKey === nodeKey);
}
