/**
 * 传送门数据与装配（Phase 5.2 第十九片，自 city.ts 抽出，纳入类型检查）。
 *
 * <p>两件事：一是把「哪座门通向哪」这份数据拼齐（皇城主门 + 八方宫殿各自的
 * `portal_*`），二是把 12 座门 × 4 mesh = 48 DC 压成 4 DC（几何与合批在
 * `portals.ts`）。数据与装配放一起，是因为后者必须等前者收集完才能建——
 * 实例化数量就是门数，少收一座门，光环实例就少一格。</p>
 *
 * <p>门条目上的 `palace` 不是装饰：出殿传送要看宫殿朝向把玩家放到台阶前，
 * 主门没有宫殿，所以只有它带 {@code main: true}。</p>
 */

import * as THREE from 'three';
import type { PlacedPalace } from './city-palaces';
import { MAIN_PORTAL } from './layout';
import { buildPortals, type PortalSpec } from './portals';

/** 一座可用传送门：位置 / 光色 / 朝向 + 通往的内页与业务节点 */
export type PortalEntry = PortalSpec & {
  nodeKey: string;
  name: string;
  sub: string;
  route: string;
  /** 皇城主门（唯一没有 palace 的一座） */
  main?: boolean;
  palace?: PlacedPalace;
  /** 每帧算出的「玩家是否站在这座门 9 米内」 */
  near?: boolean;
};

export interface CityPortalsOptions {
  scene: THREE.Scene;
  /** 已落位宫殿（与 `PALACES` 同序，带场景组） */
  palaces: PlacedPalace[];
  /** 石台材质：与城墙石材共享，夜间不点亮 */
  stone: THREE.Material;
}

export interface CityPortalsHandle {
  /** 全部传送门数据（小地图 / 面板 / 传送判定共用这一份） */
  portals: PortalEntry[];
  /** 光环实例（每帧写脉动矩阵） */
  ringMesh: THREE.InstancedMesh;
  /** 纹盘着色器的 uTime（每帧推进） */
  discUTime: { value: number };
  /** 每座门光环的基准矩阵 */
  ringBase: THREE.Matrix4[];
}

/**
 * 拼齐传送门数据并装配合批 mesh。
 *
 * <p>主门取 `MAIN_PORTAL`（数枢殿前，坐标来自 city-layout.json 的 `portal.main`），
 * 其余八座跟着宫殿走。low 档也照建：传送门是玩法入口，不是可省的氛围件。</p>
 */
export function createCityPortals(options: CityPortalsOptions): CityPortalsHandle {
  const { scene, palaces, stone } = options;

  const portals: PortalEntry[] = [];
  portals.push({
    nodeKey: MAIN_PORTAL.nodeKey,
    name: MAIN_PORTAL.name,
    sub: MAIN_PORTAL.sub,
    route: MAIN_PORTAL.route,
    x: MAIN_PORTAL.x,
    z: MAIN_PORTAL.z,
    color: MAIN_PORTAL.color,
    yaw: 0,
    main: true,
  });

  // 八方宫殿传送门（位置与光色在库里对应 sc_node_world.portal_*）
  for (const pal of palaces) {
    portals.push({
      nodeKey: pal.nodeKey,
      name: pal.name,
      sub: pal.sub,
      route: pal.route,
      palace: pal,
      x: pal.portal.x,
      z: pal.portal.z,
      color: pal.portal.color,
      yaw: pal.yaw,
    });
  }

  const { ringMesh, discUTime, ringBase } = buildPortals(scene, portals, stone);
  return { portals, ringMesh, discUTime, ringBase };
}
