/**
 * 世界坐标 → 屏幕标签（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>城里两类悬浮标签共用同一套口径：NPC / 玩家人名、传送门名。原先两处各写一遍
 * 「投影 + 距离剔除 + 淡出」，淡出起点与跨度散落在各自调用点（名字 58 米、传送门
 * 42 米），改一处必忘另一处。这里只做计算，写 DOM 仍在调用方。</p>
 *
 * <p>三个常量值得记：</p>
 * <ul>
 *   <li>`p.z > 1` 是相机背后与远裁剪面的统一剔除——投影后 z 超 1 的点会画到屏幕反面；</li>
 *   <li>淡出默认从 `maxDist × 0.65` 起、用剩余 `maxDist × 0.35` 走完，下限 0.12 而非 0：
 *       0.12 仍能看见半个字，标签"突然消失"比"渐隐到几乎看不见"更刺眼；</li>
 *   <li>传送门标签在屏幕顶会聚成一排遮住 HUD，所以它的淡出起点（26 米）比名字标签更早。</li>
 * </ul>
 */
import * as THREE from 'three';

export interface LabelProjection {
  /** 落在画面内且未超过最大距离 */
  visible: boolean;
  /** 屏幕像素坐标（左上角原点） */
  x: number;
  y: number;
  /** 该帧应有的不透明度（不可见时为 0） */
  opacity: number;
}

export interface LabelProjectionOptions {
  /** 超过这个距离直接隐藏 */
  maxDist: number;
  /** 淡出起点（默认 `maxDist × 0.65`） */
  fadeStart?: number;
  /** 从起点到完全淡出跨过的距离（默认 `maxDist × 0.35`） */
  fadeSpan?: number;
  /** 淡出下限（默认 0.12） */
  minOpacity?: number;
}

/** 复用的临时向量：标签每帧几十次投影，不分配新对象 */
const _v = new THREE.Vector3();

/**
 * 把一个世界坐标投影成屏幕标签位置与透明度。
 *
 * <p>写 DOM 的 transform 由调用方决定（名字标签锚在脚下 `-50%,-100%`，
 * 传送门标签居中 `-50%,-50%`），本函数不碰 DOM 也不持有元素。</p>
 */
export function projectLabelToScreen(
  pos: { x: number; y: number; z: number },
  camera: THREE.Camera,
  width: number,
  height: number,
  opts: LabelProjectionOptions,
): LabelProjection {
  const { maxDist, minOpacity = 0.12 } = opts;
  _v.set(pos.x, pos.y, pos.z);
  const dist = camera.position.distanceTo(_v);
  const p = _v.project(camera);
  if (p.z > 1 || dist > maxDist) {
    return { visible: false, x: 0, y: 0, opacity: 0 };
  }
  const fadeStart = opts.fadeStart ?? maxDist * 0.65;
  const fadeSpan = opts.fadeSpan ?? maxDist * 0.35;
  const raw = 1 - Math.max(0, dist - fadeStart) / fadeSpan;
  return {
    visible: true,
    x: (p.x * 0.5 + 0.5) * width,
    y: (-p.y * 0.5 + 0.5) * height,
    opacity: Math.min(1, Math.max(minOpacity, raw)),
  };
}
