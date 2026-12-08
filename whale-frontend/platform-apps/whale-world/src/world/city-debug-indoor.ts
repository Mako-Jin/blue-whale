/**
 * 殿内进出调试探针（P5.2 第四十三片，自 `city.ts` 抽出，纳入类型检查）。
 *
 * <p>进出殿是**400 米瞬移**（厅悬在 `INTERIOR_ORIGIN.y` 高空），截图与 e2e 全靠这四支
 * 探针定位与断言。搬出前三件事只能靠人眼看：</p>
 * <ul>
 *   <li>`__bwwIndoor` 的 `screenDetail` 是**排障三件套**：搬进室内后"屏风看不见"时，
 *       `rect` 在屏幕外 = transform 没更新；`opacity 0` = 距离淡入没恢复；
 *       `face=back` = 正反面判错。这三个数一给，问题就不用猜；</li>
 *   <li>`__bwwIndoorWarp` 只能**在殿内**用（城内 `__bwwWarp` 的 y=0 会把角色拉到地面下
 *       400 米）；墙与门的边界断言要先站到墙前，否则会被家具挡在半路；</li>
 *   <li>`__bwwEnterHall` 不带 nodeKey 时按"离玩家最近的殿"入殿——脚本先 warp 再进殿，
 *       这条默认值必须留在模块里，不能靠调用方补。</li>
 * </ul>
 *
 * <p><b>不改口径</b>：函数名、参数、返回字段与搬出前逐字一致。</p>
 */

import { SCREEN_HALL, type HallEntry } from './city-hall-entries';
import type { IndoorSessionHandle } from './city-indoor-session';
import type { ProbeTarget } from './city-debug-render';

export interface IndoorProbeDeps {
  /** 殿内会话（只读五件事：是否在殿内 / 过场中 / 哪座殿 / 搬进来的那块屏风 / 进殿分段计时） */
  session: Pick<IndoorSessionHandle, 'active' | 'busy' | 'nodeKey' | 'screen' | 'timing'>;
  hallEntries: readonly HallEntry[];
  /** 厅的地面高度（`INTERIOR_ORIGIN.y`）：殿内定点必须落在这一层 */
  interiorOriginY: number;
  /** 屏风实体感计数（含每面屏风的 stat，用于和 `screenDetail` 对照） */
  screenStats: () => { list: readonly { id: string }[] };
  player: {
    pos: { x: number; y: number; z: number; set(x: number, y: number, z: number): void };
    speed: number;
  };
  snapCamera: () => void;
  enterHall: (entry: HallEntry) => void;
  exitHall: () => unknown;
  /** 找最近的殿门槛（`entryNear`）：入殿默认走它 */
  entryNear: (x: number, z: number, radius: number) => HallEntry | null;
  /** 计算样式：node 里没有布局引擎，所以由外面给 */
  computedDisplay: (el: HTMLElement) => string;
}

/** 某殿在屏风登记表里的屏风 id（没登记返回 null） */
function screenIdOfHall(nodeKey: string): string | null {
  for (const [screenId, key] of Object.entries(SCREEN_HALL)) {
    if (key === nodeKey) return screenId;
  }
  return null;
}

export function installIndoorProbes(target: ProbeTarget, deps: IndoorProbeDeps): string[] {
  const probes: Record<string, unknown> = {
    __bwwIndoor: () => ({
      active: deps.session.active(),
      busy: deps.session.busy(),
      nodeKey: deps.session.nodeKey(),
      entries: deps.hallEntries.length,
      screenId: deps.session.screen()?.id ?? null,
      /* 进殿分段：`fadeMs` 是遮罩（设计值 ≈420ms，不是卡顿），`presentMs` 才是预热
         想省掉的活；`totalMs = fadeMs + workMs`，门线只该盯 `presentMs`。 */
      timing: deps.session.timing(),
      /* 屏风落点与 DOM 实际矩形：搬进室内后若"看不见"，先看这三个数——
         rect 在屏幕外 = transform 没更新；opacity 0 = 距离淡入没恢复；
         face=back = 正反面判错。 */
      screenDetail: (() => {
        const handle = deps.session.screen();
        if (!handle) return null;
        const stat = deps.screenStats().list.find((item) => item.id === handle.id) ?? null;
        const rect = handle.el.getBoundingClientRect();
        return {
          stat,
          opacity: handle.el.style.opacity,
          face: handle.el.dataset.face ?? null,
          display: deps.computedDisplay(handle.el),
          rect: {
            x: Math.round(rect.x),
            y: Math.round(rect.y),
            w: Math.round(rect.width),
            h: Math.round(rect.height),
          },
        };
      })(),
      player: {
        x: Number(deps.player.pos.x.toFixed(2)),
        y: Number(deps.player.pos.y.toFixed(2)),
        z: Number(deps.player.pos.z.toFixed(2)),
      },
    }),
    /* 殿内定点（世界坐标，仅供走查/e2e）：厅悬在 400 米高空，城内探针 warp 用不了。
       墙与门的边界断言要先站到墙前，否则会被家具挡在半路，测不到真正的墙。 */
    __bwwIndoorWarp: (x: number, z: number) => {
      if (!deps.session.active()) {
        return false;
      }
      deps.player.pos.set(x, deps.interiorOriginY, z);
      deps.player.speed = 0;
      deps.snapCamera();
      return true;
    },
    /* 殿门槛目录（P5.6：进殿巡检要"逐殿走一遍"，而 nodeKey 不能硬编码在 e2e 脚本里——
       加一座殿就得改脚本的清单，迟早漏。这里给页面自己的那一份。
       带上屏风列：入殿后"屏风出现没出现"要跟这张表对，而不是跟"猜哪座殿有屏风"对。 */
    __bwwHalls: () =>
      deps.hallEntries.map((entry) => ({
        nodeKey: entry.nodeKey,
        name: entry.name,
        x: Number(entry.x.toFixed(2)),
        z: Number(entry.z.toFixed(2)),
        screenId: screenIdOfHall(entry.nodeKey),
      })),
    __bwwEnterHall: (nodeKey?: string) => {
      const byKey = nodeKey ? deps.hallEntries.find((entry) => entry.nodeKey === nodeKey) : null;
      const entry =
        byKey ?? deps.entryNear(deps.player.pos.x, deps.player.pos.z, 9999) ?? deps.hallEntries[0];
      if (!entry) return false;
      deps.enterHall(entry);
      return true;
    },
    __bwwExitHall: () => deps.exitHall(),
  };

  for (const [name, probe] of Object.entries(probes)) {
    target[name] = probe;
  }
  return Object.keys(probes);
}
