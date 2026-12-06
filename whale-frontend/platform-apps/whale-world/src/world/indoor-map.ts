/**
 * 殿内小地图（P4.2）：进殿后把城图换成同一间厅的俯视图。
 *
 * <p>城池小地图的坐标在城墙内，而厅堂驻留在城池上空 400 米（见
 * {@link INTERIOR_ORIGIN}），直接复用只会画出一个跑到边框外的点。所以殿内
 * 单独画一张 18×14 米的平面：南墙门洞、北墙公案、右侧灯架、左侧香炉与玩家
 * 箭头。尺寸全部取自 {@link INTERIOR_SIZE} / {@link INTERIOR_SCREEN}，内景
 * 改尺寸时这张图会跟着变。</p>
 *
 * <p>灯架与香炉的交互点由 {@code interior.lampSpot()} / {@code incenseSpot()}
 * 传入（世界坐标），这里统一减驻地转成局部坐标；玩家位置同理。</p>
 */

import { INTERIOR_EAST_ROOM, INTERIOR_ORIGIN, INTERIOR_SCREEN, INTERIOR_SIZE } from './interior';
import { ct } from './city-terms';

export interface IndoorMapState {
  /** 玩家（世界坐标） */
  player: { x: number; z: number; yaw: number };
  /** 右侧灯架交互点（世界坐标） */
  lamp: { x: number; z: number };
  /** 左侧香炉交互点（世界坐标） */
  incense: { x: number; z: number };
}

export interface IndoorMapGeometry {
  /** 厅堂宽 / 深（米） */
  w: number;
  d: number;
  /** 南墙门洞宽（米） */
  doorW: number;
  /** 公案（局部坐标） */
  screen: { x: number; z: number };
  /** 灯架与香炉（局部坐标） */
  lamp: { x: number; z: number };
  incense: { x: number; z: number };
  /** 东耳房（局部坐标） */
  eastRoom: { x0: number; x1: number; z0: number; z1: number; doorW: number };
  /** 俯视图要覆盖的总范围（主厅 + 耳房） */
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

const MAP_BG = '#08121a';
/** 门洞宽度与 interior.ts 的南墙门洞一致 */
const DOOR_W = 3.6;

/** 俯视图用的静态几何：不依赖 Canvas，可单测 */
export function indoorMapGeometry(): IndoorMapGeometry {
  const W = INTERIOR_SIZE.w;
  const D = INTERIOR_SIZE.d;
  return {
    w: W,
    d: D,
    doorW: DOOR_W,
    screen: { x: INTERIOR_SCREEN.x, z: INTERIOR_SCREEN.z },
    lamp: { x: W / 2 - 3.4, z: -1.2 },
    incense: { x: -W / 2 + 3.4, z: 1.2 },
    eastRoom: {
      x0: INTERIOR_EAST_ROOM.x0,
      x1: INTERIOR_EAST_ROOM.x1,
      z0: INTERIOR_EAST_ROOM.z0,
      z1: INTERIOR_EAST_ROOM.z1,
      doorW: INTERIOR_EAST_ROOM.doorW,
    },
    bounds: {
      minX: -W / 2,
      maxX: INTERIOR_EAST_ROOM.x1,
      minZ: -D / 2,
      maxZ: D / 2,
    },
  };
}

export interface IndoorMapHandle {
  render: (state: IndoorMapState) => void;
  resize: () => void;
  redraw: () => void;
  geometry: () => IndoorMapGeometry;
  dispose: () => void;
}

/**
 * 在城图同一块 canvas 上绘制殿内平面。
 *
 * @param canvas `#bww-minimap` 画布（与城池小地图共用）
 */
export function createIndoorMap(canvas: HTMLCanvasElement): IndoorMapHandle {
  const ctx = canvas.getContext('2d');
  let dpr = 1;
  let size = 180;

  const resize = (): void => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    size = Math.max(120, Math.round(canvas.clientWidth || 180));
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  };
  resize();

  const localX = (x: number): number => x - INTERIOR_ORIGIN.x;
  const localZ = (z: number): number => z - INTERIOR_ORIGIN.z;

  const render = (state: IndoorMapState): void => {
    if (!ctx) {
      return;
    }
    const G = indoorMapGeometry();
    const s = size;
    const pad = Math.max(12, s * 0.1);
    const bw = G.bounds.maxX - G.bounds.minX;
    const bh = G.bounds.maxZ - G.bounds.minZ;
    const scale = Math.min((s - pad * 2) / bw, (s - pad * 2) / bh);
    const centerX = (G.bounds.minX + G.bounds.maxX) / 2;
    const centerZ = (G.bounds.minZ + G.bounds.maxZ) / 2;
    const toX = (lx: number): number => s / 2 + (lx - centerX) * scale;
    const toY = (lz: number): number => s / 2 + (lz - centerZ) * scale;

    ctx.clearRect(0, 0, s, s);
    ctx.fillStyle = MAP_BG;
    ctx.fillRect(0, 0, s, s);

    // 地面与四壁
    const left = toX(-G.w / 2);
    const top = toY(-G.d / 2);
    const w = G.w * scale;
    const h = G.d * scale;
    ctx.fillStyle = 'rgba(216, 180, 90, 0.07)';
    ctx.fillRect(left, top, w, h);
    ctx.strokeStyle = 'rgba(216, 180, 90, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(left, top, w, h);

    // 东耳房：与主厅共墙，东墙外一间小屋
    const room = G.eastRoom;
    const roomX = toX(room.x0);
    const roomY = toY(room.z0);
    const roomW = (room.x1 - room.x0) * scale;
    const roomH = (room.z1 - room.z0) * scale;
    ctx.fillStyle = 'rgba(216, 180, 90, 0.045)';
    ctx.fillRect(roomX, roomY, roomW, roomH);
    ctx.strokeRect(roomX, roomY, roomW, roomH);

    // 南墙门洞：把墙线擦开，再在两侧点一小截门槛
    const doorPx = G.doorW * scale;
    ctx.fillStyle = MAP_BG;
    ctx.fillRect(toX(-G.doorW / 2), toY(G.d / 2) - 2, doorPx, 4);
    // 东墙耳房门洞：擦开共墙中段
    ctx.fillRect(toX(room.x0) - 2, toY(-room.doorW / 2), 4, room.doorW * scale);
    ctx.fillStyle = 'rgba(216, 180, 90, 0.9)';
    ctx.fillRect(toX(-G.doorW / 2) - 1, toY(G.d / 2) - 2, 2, 4);
    ctx.fillRect(toX(G.doorW / 2) - 1, toY(G.d / 2) - 2, 2, 4);

    // 公案（屏风）
    ctx.fillStyle = 'rgba(255, 209, 102, 0.85)';
    ctx.fillRect(toX(G.screen.x) - 2.8 * scale, toY(G.screen.z) - 2, 5.6 * scale, 4);

    // 灯架 / 香炉：交互点用世界坐标，避免内景挪位后地图不跟
    const lamp = { x: localX(state.lamp.x), z: localZ(state.lamp.z) };
    const incense = { x: localX(state.incense.x), z: localZ(state.incense.z) };
    const dot = (p: { x: number; z: number }, r: number, color: string): void => {
      ctx.beginPath();
      ctx.arc(toX(p.x), toY(p.z), r, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    };
    dot(lamp, 2.2, '#ffb45a');
    dot(incense, 2.2, 'rgba(232, 220, 192, 0.9)');

    // 玩家箭头
    const px = toX(localX(state.player.x));
    const py = toY(localZ(state.player.z));
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.PI - state.player.yaw);
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(-4.2, 4.5);
    ctx.lineTo(0, 2.4);
    ctx.lineTo(4.2, 4.5);
    ctx.closePath();
    ctx.fillStyle = '#ff8a4c';
    ctx.fill();
    ctx.strokeStyle = 'rgba(10, 18, 24, 0.8)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    // 指北 + 三处题名
    ctx.fillStyle = 'rgba(216, 180, 90, 0.75)';
    ctx.beginPath();
    ctx.moveTo(9, 4);
    ctx.lineTo(5.6, 11);
    ctx.lineTo(12.4, 11);
    ctx.closePath();
    ctx.fill();
    ctx.font = '9px "Songti SC", "SimSun", serif';
    ctx.textAlign = 'left';
    ctx.fillText(ct('北'), 15, 12);

    ctx.fillStyle = 'rgba(232, 220, 192, 0.8)';
    ctx.fillText(ct('公案'), toX(G.screen.x) + 4, toY(G.screen.z) - 5);
    ctx.fillText(ct('门'), toX(0) - 4, toY(G.d / 2) + 11);
    ctx.fillStyle = 'rgba(255, 180, 90, 0.85)';
    ctx.fillText(ct('灯架'), toX(lamp.x) - 9, toY(lamp.z) - 5);
    ctx.fillStyle = 'rgba(232, 220, 192, 0.75)';
    ctx.fillText(ct('香炉'), toX(incense.x) - 9, toY(incense.z) - 5);
    ctx.fillStyle = 'rgba(232, 220, 192, 0.6)';
    ctx.fillText(ct('耳房'), toX((room.x0 + room.x1) / 2) - 9, toY(0) + 3);
  };

  return {
    render,
    resize,
    // render 每帧完整重画（图很小），语言切换与内景变化都无需额外缓存失效
    redraw() {},
    geometry: indoorMapGeometry,
    dispose() {
      // 无外部资源，交给 GC
    },
  };
}
