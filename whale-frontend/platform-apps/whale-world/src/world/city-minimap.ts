/**
 * 城图与殿内小地图的场景侧接线（P5.2 第三十二片）。
 *
 * <p>两块画布共用同一张 `<canvas>`：城里画城池平面，进殿后换画 18×14 米的厅堂。
 * 原先这段直接写在 `city.ts` 的闭包里，藏着三条容易改坏的节拍：</p>
 *
 * <ul>
 *   <li>每 3 帧才画一次——小地图是装饰，不该每帧抢主循环的时间；</li>
 *   <li>面板收起时连节拍都不走，否则重新打开第一帧还停在旧位置；</li>
 *   <li>重新打开要先 `resize()`，`display:none` 期间画布尺寸是 0×0。</li>
 * </ul>
 *
 * <p>数据全部走 getter/数组注入：玩家位姿与 NPC / 其他玩家每帧在变，
 * 来了就取，不在建模块时拍快照。</p>
 */
import { createIndoorMap, type IndoorMapHandle } from './indoor-map';
import { createMinimap, type MinimapGeometry, type MinimapHandle } from './minimap';

interface Point {
  x: number;
  z: number;
}

interface PlayerPose extends Point {
  yaw: number;
}

export interface CityMinimapDeps {
  /** 共用画布；缺 DOM（单测 / 无地图模式）时为 null */
  canvas: HTMLCanvasElement | null;
  /** 地图面板，控制 `bww-hidden` */
  panel: HTMLElement | null;
  /** 是否在殿内：决定画城池还是厅堂 */
  indoor: () => boolean;
  player: () => PlayerPose;
  /** 殿内灯架 / 香炉交互点 */
  lamp: () => Point;
  incense: () => Point;
  /** 茶楼地标（没有传送门，单独补一枚） */
  teaHouse: Point;
  /** 城外农庄地标（可选；有则一并画在城图上） */
  farm?: Point;
  /** 词条翻译（地标「茶」） */
  text: (text: string) => string;
  portals: ReadonlyArray<Point & { color: number }>;
  palaces: ReadonlyArray<Point>;
  npcs: () => ReadonlyArray<Point>;
  peers: () => ReadonlyArray<Point>;
  /** 面板重新展开后的下一帧回调（默认 requestAnimationFrame） */
  requestFrame?: (fn: () => void) => void;
  /** 建图工厂，单测可替换 */
  factories?: {
    minimap?: (canvas: HTMLCanvasElement) => MinimapHandle;
    indoorMap?: (canvas: HTMLCanvasElement) => IndoorMapHandle;
  };
}

export interface CityMinimapHandle {
  /** 切换显示；重新展开时下一帧补一次 resize */
  toggle(): void;
  /** 每帧调用；内部按 3 帧节流 */
  update(): void;
  /** 语言切换后重绘底图（不影响节拍） */
  redraw(): void;
  visible(): boolean;
  /** e2e 用的派生尺度；没有画布时为 null */
  geometry(): MinimapGeometry | null;
  dispose(): void;
}

/** 地图 3 帧画一次：装饰性内容，不跟主循环争时间 */
const MAP_EVERY_FRAMES = 3;

export function createCityMinimap(deps: CityMinimapDeps): CityMinimapHandle {
  const { canvas, panel } = deps;
  const buildMinimap = deps.factories?.minimap ?? createMinimap;
  const buildIndoor = deps.factories?.indoorMap ?? createIndoorMap;
  const requestFrame = deps.requestFrame ?? ((fn: () => void) => requestAnimationFrame(fn));
  const minimap = canvas ? buildMinimap(canvas) : null;
  const indoorMap = canvas ? buildIndoor(canvas) : null;
  let visible = true;
  let tick = 0;

  return {
    toggle() {
      visible = !visible;
      panel?.classList.toggle('bww-hidden', !visible);
      /* display:none 期间画布是 0×0，重新展开要先量一次尺寸 */
      if (visible) requestFrame(() => minimap?.resize());
    },

    update() {
      if ((!minimap && !indoorMap) || !visible) return;
      tick++;
      if (tick % MAP_EVERY_FRAMES !== 0) return;
      const player = deps.player();
      /* 殿内画厅堂平面：玩家坐标在城池外 600 米，城图只会画出边框外的点 */
      if (deps.indoor()) {
        indoorMap?.render({ player, lamp: deps.lamp(), incense: deps.incense() });
        return;
      }
      minimap?.render({
        player,
        // 茶楼与农庄没有传送门，补成地标，玩家才知道城外还有可去之处
        landmarks: [
          { x: deps.teaHouse.x, z: deps.teaHouse.z, label: deps.text('茶') },
          ...(deps.farm ? [{ x: deps.farm.x, z: deps.farm.z, label: deps.text('农') }] : []),
        ],
        portals: [...deps.portals],
        palaces: [...deps.palaces],
        npcs: [...deps.npcs()],
        peers: [...deps.peers()],
      });
    },

    redraw() {
      minimap?.redraw();
      indoorMap?.redraw();
    },

    visible: () => visible,
    geometry: () => minimap?.geometry() ?? null,
    dispose() {
      minimap?.dispose();
    },
  };
}
