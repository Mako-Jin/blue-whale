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

/** 光环脉动幅度（±3%）：再大门环会撞到门柱，再小看不出"门是活着的" */
export const RING_PULSE = 0.03;

/** 「站在这座门跟前」的半径（米）：门上给 E 键与高亮用，比提示条的 7 米宽 */
export const PORTAL_NEAR = 9;

/** 纹盘 uTime 的推进速率（每秒）：略快于真实时间，水纹才看得出在流 */
export const DISC_TIME_RATE = 1.6;

export interface PortalFocusDeps {
  portals: PortalEntry[];
  /** 光环实例：每帧写脉动矩阵（同一次 draw call，比逐 mesh scale 便宜得多） */
  ringMesh: {
    instanceMatrix: { needsUpdate: boolean };
    setMatrixAt(index: number, matrix: THREE.Matrix4): unknown;
  };
  /** 每座门光环的基准矩阵（含位置与基础缩放） */
  ringBase: THREE.Matrix4[];
  discUTime: { value: number };
  /** 玩家位置（每帧读） */
  playerPos: () => { x: number; z: number };
  /** 世界时间（秒）：脉动相位按门序号错开，12 座门才不会同频呼吸 */
  time: () => number;
}

export interface PortalFocus {
  /** 每帧推进：写脉动矩阵、纹盘时间，并重算最近门与 `near` 标记 */
  update(dt: number): void;
  /** 最近的门（可能是几十米外那座，是否可用由提示条按 7 米再判） */
  nearest(): PortalEntry | null;
  nearestDist(): number;
}

/**
 * 传送门的逐帧焦点（Phase 5.2 第二十六片，自 city.ts 主循环抽出）。
 *
 * <p>三件事挤在一段循环里：回写实例矩阵（脉动）、推进纹盘 uTime、以及"最近的是
 * 哪座门 / 哪几座在 9 米内"。后者是提示条与 E 键共用的输入，必须与脉动同一帧算，
 * 否则会出现"光环亮着但按 E 没反应"。抽出来之后这三件在单测里都能用真实
 * InstancedMesh 验，不必起整个城。</p>
 */
export function createPortalFocus(deps: PortalFocusDeps): PortalFocus {
  let near: PortalEntry | null = null;
  let nearDist = Infinity;
  const pulseMat = new THREE.Matrix4();
  const pulseVec = new THREE.Vector3();

  const update = (dt: number): void => {
    const pos = deps.playerPos();
    const t = deps.time();
    let best: PortalEntry | null = null;
    let bestDist = 1e9;
    deps.discUTime.value += dt * DISC_TIME_RATE;

    for (let i = 0; i < deps.portals.length; i++) {
      const p = deps.portals[i];
      pulseVec.setScalar(1 + Math.sin(t * 2 + i) * RING_PULSE);
      pulseMat.copy(deps.ringBase[i]).scale(pulseVec);
      deps.ringMesh.setMatrixAt(i, pulseMat);

      const d = Math.hypot(pos.x - p.x, pos.z - p.z);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
      p.near = d < PORTAL_NEAR;
    }
    deps.ringMesh.instanceMatrix.needsUpdate = true;
    near = best;
    nearDist = bestDist;
  };

  return { update, nearest: () => near, nearestDist: () => nearDist };
}
