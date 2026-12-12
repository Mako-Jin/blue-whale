/**
 * 走位 / 地标 / 城图 / 寻路调试探针（P5.2 第四十二片，自 `city.ts` 抽出，纳入类型检查）。
 *
 * <p>十支探针覆盖"人在哪、能往哪走、走过去有没有回执"这一整条链：</p>
 * <ul>
 *   <li>`__bwwWarp` / `__bwwFreeRoam`：传送与放开出城钳位（截图脚本靠它们摆机位）；</li>
 *   <li>`__bwwLandmarks` / `__bwwMinimap`：门楼地标表、脚下最近门楼、提示条文案；城图派生尺度；</li>
 *   <li>`__bwwNav` / `__bwwPath` / `__bwwWalkTo`：格网与碰撞是否一致、寻路进度、不经鼠标设目标；</li>
 *   <li>`__bwwMarker` / `MarkerShow` / `MarkerRelease`：目的地水波纹的回执与钉住。</li>
 * </ul>
 *
 * <p>两条口径踩过坑，搬出来时保留：</p>
 * <ul>
 *   <li><b>传送要先把自动行走掐掉</b>：否则下一帧会朝旧目标倒着走回去，脚本以为传送失败；</li>
 *   <li><b>地标的"最近门楼"要用玩家真实坐标现算</b>，不能复用每帧缓存——e2e 的 warp
 *       与下一帧之间还没跑主循环，缓存是上一处的位置。</li>
 * </ul>
 *
 * <p><b>不改口径</b>：函数名、参数、返回字段与搬出前逐字一致。</p>
 */

import type { Blocker } from './collision';
import type { GateTowerSpec } from './landmarks';
import type { CityMinimapHandle } from './city-minimap';
import type { WalkMarker } from './walk-marker';
import type { ProbeTarget } from './city-debug-render';

/** 导航探针里的碰撞盒余量：与推挤半径同量级，用来解释"格网放行但人被顶住" */
const NAV_PROBE_MARGIN = 0.55;

/** 寻路状态里探针要读的那几个字段 */
export interface AutoWalkSnapshot {
  active: boolean;
  index: number;
  points: readonly { x: number; z: number }[];
  goal: { x: number; z: number };
}

export interface RoamProbeDeps {
  /** 玩家：`pos` 与 `speed` 都是主循环在用的同一个对象 */
  player: {
    pos: { x: number; z: number; set(x: number, y: number, z: number): void };
    speed: number;
  };
  /** 传送前先掐掉自动行走 */
  cancelAutoWalk: () => void;
  freeRoam: (on: boolean) => void;
  gates: readonly GateTowerSpec[];
  nearestGate: (x: number, z: number) => { spec: GateTowerSpec; distance: number } | null;
  /** 门楼提示条（读 `bww-show` 与文案） */
  hintEl: () => { classList: { contains(token: string): boolean }; textContent: string | null };
  /** 传送面板 */
  panelEl: () => { classList: { contains(token: string): boolean } };
  minimap: Pick<CityMinimapHandle, 'geometry' | 'visible'>;
  nav: { walkable: (x: number, z: number) => boolean };
  blockers: readonly Blocker[];
  autoWalk: AutoWalkSnapshot;
  setWalkTarget: (x: number, z: number) => unknown;
  marker: WalkMarker;
  showMarker: (x: number, z: number) => void;
}

export function installRoamProbes(target: ProbeTarget, deps: RoamProbeDeps): string[] {
  const probes: Record<string, unknown> = {
    __bwwWarp: (x: number, z: number) => {
      // 传送式挪位会作废现有路径，先停掉自动行走，否则会朝旧目标倒着走回去
      deps.cancelAutoWalk();
      deps.player.speed = 0;
      deps.player.pos.set(x, 0, z);
    },
    /* 出城（视觉合并批4）：门楼外立面/城外河道的机位都被 OUTER-4 的钳位挡住，
       截图脚本必须先开这个。只在 ?debug=1 下存在。 */
    __bwwFreeRoam: (on: boolean) => {
      deps.freeRoam(Boolean(on));
    },
    /* 城门楼地标（S5/T5.10）：地标表、脚下最近的门楼、以及提示条当前文案。
       门楼没有内页，能自动验的只有"认得出 + 说明没骗人"这两件事。 */
    __bwwLandmarks: () => ({
      gates: deps.gates.map((gate) => ({
        nodeKey: gate.nodeKey,
        name: gate.name,
        tier: gate.tier,
        landmark: gate.landmark,
        x: gate.x,
        z: gate.z,
        gateHalf: gate.gateHalf,
      })),
      // 用玩家真实坐标算，而不是复用每帧缓存：e2e 的 warp 与下一帧之间可能还没跑
      near: (() => {
        const hit = deps.nearestGate(deps.player.pos.x, deps.player.pos.z);
        return hit
          ? {
              nodeKey: hit.spec.nodeKey,
              name: hit.spec.name,
              distance: Number(hit.distance.toFixed(2)),
            }
          : null;
      })(),
      hint: {
        shown: deps.hintEl().classList.contains('bww-show'),
        text: (deps.hintEl().textContent ?? '').replace(/\s+/g, ' ').trim(),
      },
      panelOpen: deps.panelEl().classList.contains('bww-open'),
    }),
    /* 城图派生尺度：断言"城图 = 布局数据"，不去读画布像素（软渲染下像素不可靠） */
    __bwwMinimap: () => ({
      ...(deps.minimap.geometry() ?? {}),
      visible: deps.minimap.visible(),
    }),
    /* 导航探针：某个世界坐标"格网说能走"与"实际会被推出"是不是一致的。

       这两个判断用的是同一批碰撞盒，但**格网是轴对齐近似、碰撞按真实旋转盒**，
       所以角落上可能出现"格网放行、人却被顶住"的格子——A* 会把路走到那种格上，
       角色顶着墙推不进去，最后放弃在路中间。跑长距离走位失败时先问这个探针：
       `grid:true` 且 `hits` 非空就是这类格子。 */
    __bwwNav: (x: number, z: number) => {
      const hits: string[] = [];
      for (const [index, box] of deps.blockers.entries()) {
        const yaw = box.yaw ?? 0;
        const dx = x - box.x;
        const dz = z - box.z;
        const cos = Math.cos(-yaw);
        const sin = Math.sin(-yaw);
        const localX = dx * cos - dz * sin;
        const localZ = dx * sin + dz * cos;
        if (
          Math.abs(localX) <= box.hx + NAV_PROBE_MARGIN &&
          Math.abs(localZ) <= box.hz + NAV_PROBE_MARGIN
        ) {
          hits.push(`${index}:${box.kind ?? '?'}@${box.x.toFixed(1)},${box.z.toFixed(1)}`);
        }
      }
      return { x, z, grid: deps.nav.walkable(x, z), hits };
    },
    /* 自动寻路：读状态，以及不经鼠标直接设目标（单独验算路） */
    __bwwPath: () => {
      const autoWalk = deps.autoWalk;
      const next = autoWalk.points[autoWalk.index];
      return {
        active: autoWalk.active,
        index: autoWalk.index,
        total: autoWalk.points.length,
        goalX: Number(autoWalk.goal.x.toFixed(2)),
        goalZ: Number(autoWalk.goal.z.toFixed(2)),
        nextX: next ? Number(next.x.toFixed(2)) : null,
        nextZ: next ? Number(next.z.toFixed(2)) : null,
      };
    },
    __bwwWalkTo: (x: number, z: number) => deps.setWalkTarget(x, z),
    /* 目的地水波纹：e2e 断言"点了有回执、到了就消失"。视觉对不对仍需人眼，但
       "根本没画出来"这种失败必须能被自动抓到。 */
    __bwwMarker: () => deps.marker.state(),
    /* 把标记钉在指定点：外观走查/截图用（正常玩要它随抵达淡出，所以只在 debug 下开） */
    __bwwMarkerShow: (x: number, z: number) => {
      deps.showMarker(x, z);
      deps.marker.hold(true);
      return true;
    },
    __bwwMarkerRelease: () => deps.marker.hold(false),
  };

  for (const [name, probe] of Object.entries(probes)) {
    target[name] = probe;
  }
  return Object.keys(probes);
}
