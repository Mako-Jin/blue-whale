/**
 * 自动寻路的「场景侧装配」（Phase 5.2 第二十三片，自 city.ts 抽出，纳入类型检查）。
 *
 * <p>三块零件各有归属：算路在 path.ts（网格 A*）、状态机在 autowalk.ts（起步 /
 * 转向 / 判卡住）、落点水面在 walk-marker.ts（一个 shader 平面）。这里只负责把
 * 它们接成「点一下地面就能走」，顺手钉住两个接错就静默失效的口径：</p>
 *
 * <p><b>一、寻路边界必须与 updatePlayer 的 clamp 取同一个数（OUTER - 4）。</b>
 * 若图省事给个更大的 WORLD_BOUND，A* 会把落点安排到贴墙外侧，玩家看着地上有
 * 水波纹、却永远走不到跟前——不报错、不崩溃，只是"点了没反应"。</p>
 *
 * <p><b>二、落点水膜要抬 12cm，不是 6cm。</b>城内路面分三层：环路 0.06、横向
 * 御道 0.065、中轴御道 0.07。按 6cm 抬正好与环路共面、又被御道压住，整片水
 * 埋在路面下，连 z-fighting 都看不见。12cm 是压过最高一层再留 5cm；材质那边
 * 另有 polygon offset 兜住远机位的深度精度。</p>
 */
import type * as THREE from 'three';
import { createNavGrid, type NavBlocker, type NavGrid } from './path';
import {
  cancelAutoWalk as cancelAutoWalkImpl,
  createAutoWalkState,
  setWalkTarget as setWalkTargetImpl,
  steerAutoWalk as steerAutoWalkImpl,
  updateAutoWalkGuard as updateAutoWalkGuardImpl,
  type AutoWalkState,
  type DirSink,
  type WalkPoint,
} from './autowalk';
import { createWalkMarker, type WalkMarker } from './walk-marker';
import { terrainHeight } from './terrain';

/** 落点水膜相对地形的抬升（米）：压过环路 0.06 / 御道 0.065 与 0.07 三层路面 */
export const MARKER_LIFT = 0.12;

/** 只需要 add 的场景载体（`THREE.Scene` 直接可传，单测不必造真场景） */
export interface WalkSceneSink {
  add(object: THREE.Object3D): unknown;
}

export interface CityWalkDeps {
  /** 水波纹根节点挂这里（动态材质件，必须直接挂场景、不进静态合批） */
  scene: WalkSceneSink;
  /** 全城碰撞盒：外墙 / 坊墙 / 殿身与家具，寻路按它膨胀 */
  blockers: NavBlocker[];
  /** 可走绝对边界：与 updatePlayer 的 clamp 同源（城外玩法区另用 walkable 判） */
  bound: number;
  /** 额外可行走判定：城外桥廊 / 农庄地块；不给则退回方形边界 */
  walkable?: (x: number, z: number) => boolean;
  toast: (title: string, sub?: string) => void;
  /** 玩家当前位置（每帧读，不缓存） */
  playerPos: () => WalkPoint;
  /** 玩家当前移动速率（米/秒）：拐点提前量按它算 */
  playerSpeed: () => number;
}

export interface CityWalk {
  readonly nav: NavGrid;
  readonly autoWalk: AutoWalkState;
  readonly marker: WalkMarker;
  /** 落点水波纹定位（含地形高度 + 抬升） */
  showMarker(x: number, z: number): void;
  /** 设定目的地；返回是否成功起步 */
  setWalkTarget(x: number, z: number): boolean;
  /** 停止；返回是否原本在走（Esc 据此决定要不要消费这次按键） */
  cancelAutoWalk(reason?: string | null): boolean;
  /** 沿路径推进并写方向；返回是否仍在自动行走 */
  steerAutoWalk(dt: number, dir: DirSink): boolean;
  /** 卡住检测（2 秒一次按实际位移判） */
  updateAutoWalkGuard(dt: number): void;
}

/**
 * 建自动寻路的场景侧装配。
 *
 * <p>导航网格在这里一次性生成（全城约 176×176 格）；玩家位置与速率用 getter
 * 注入而不是值，是因为角色每帧都在动，缓存一份就会让"从哪里起步"永远停在
 * 建场那一刻。</p>
 */
export function createCityWalk(deps: CityWalkDeps): CityWalk {
  const nav = createNavGrid(deps.blockers, { bound: deps.bound, walkable: deps.walkable });
  const autoWalk = createAutoWalkState();

  const marker = createWalkMarker();
  deps.scene.add(marker.root);

  const showMarker = (x: number, z: number): void => {
    marker.show(x, terrainHeight(x, z) + MARKER_LIFT, z);
  };

  /* 状态机只认这五个能力（见 autowalk.AutoWalkDeps），场景侧的玩家 / 导航 /
     提示 / 光环在这里绑定，行走逻辑本身留在那边单测。 */
  const walkDeps = {
    nav,
    toast: deps.toast,
    playerPos: deps.playerPos,
    playerSpeed: deps.playerSpeed,
    showMarker,
  };

  return {
    nav,
    autoWalk,
    marker,
    showMarker,
    setWalkTarget: (x, z) => setWalkTargetImpl(walkDeps, autoWalk, x, z),
    cancelAutoWalk: (reason) => cancelAutoWalkImpl(walkDeps, autoWalk, reason ?? undefined),
    steerAutoWalk: (dt, dir) => steerAutoWalkImpl(walkDeps, autoWalk, dt, dir),
    updateAutoWalkGuard: (dt) => updateAutoWalkGuardImpl(walkDeps, autoWalk, dt),
  };
}
