/**
 * 帧策略（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>两件事都不该散在主循环里：</p>
 * <ul>
 *   <li><b>帧诊断</b>：帧间隔与 JS 段耗时各走一条指数滑动平均（EWMA 0.05 ≈ 一秒半收敛），
 *       fps 由「帧间隔的 EWMA 取倒数」得出，而不是对 `1/dt` 再取平均——后者会被短帧放大，
 *       系统性高估。采样时先跑动十几秒再读，别拿入城第一帧当基线。</li>
 *   <li><b>阴影节流</b>：阴影贴图每 0.5 秒或玩家每走 3 米才重渲一次。昼夜 150 秒一圈，
 *       0.5 秒内太阳只走 1.2°，阴影转向看不出来；±44 米阴影盒走 3 米仍在中心附近。</li>
 * </ul>
 *
 * <p>注意：丢上下文期间帧数照样累加（e2e 按帧判停滞），但帧间隔不采样——恢复后第一帧
 * 的 dt 才不会攒成一个巨值。</p>
 */

export interface FrameStats {
  /** 帧间隔 EWMA（秒） */
  dtEma: number;
  /** 本帧 JS 段耗时 EWMA（毫秒） */
  jsMsEma: number;
  /** 累计帧数：e2e 判「走不动了」按帧算而不是按墙钟 */
  frames: number;
}

export function createFrameStats(initialDt = 1 / 60): FrameStats {
  return { dtEma: initialDt, jsMsEma: 0, frames: 0 };
}

/** 记一帧（丢上下文时也要走，帧数不能停）。 */
export function countFrame(stats: FrameStats): void {
  stats.frames += 1;
}

/** 采帧间隔；`rawDt <= 0`（同一毫秒内两帧）不采，避免把 EMA 拉向 0。 */
export function stepFrameDt(stats: FrameStats, rawDt: number): void {
  if (rawDt > 0) {
    stats.dtEma += (rawDt - stats.dtEma) * 0.05;
  }
}

/** 采本帧 JS 段耗时（到提交渲染为止，不含 rAF 等待）。 */
export function stepJsMs(stats: FrameStats, jsMs: number): void {
  stats.jsMsEma += (jsMs - stats.jsMsEma) * 0.05;
}

/** 当前帧率：帧间隔 EWMA 的倒数。 */
export function fpsOf(stats: FrameStats): number {
  return stats.dtEma > 0 ? 1 / stats.dtEma : 0;
}

export interface ShadowRefresh {
  /** 距上次重渲的累计时间（秒） */
  since: number;
  /** 上次重渲时的玩家位置 */
  anchorX: number;
  anchorY: number;
  anchorZ: number;
}

/** 间隔阈值：秒 */
export const SHADOW_INTERVAL_SEC = 0.5;
/** 位移阈值：米（平方比较，省一次开方） */
export const SHADOW_MOVE_SQ = 9;

export function createShadowRefresh(x = 0, y = 0, z = 0): ShadowRefresh {
  return { since: 0, anchorX: x, anchorY: y, anchorZ: z };
}

/**
 * 这一帧该不该重渲阴影：距上次满 0.5 秒，或玩家离上次重渲点超过 3 米。
 *
 * <p>命中时把状态推进到本帧（重置计时与锚点）并返回 true，调用方只管搬灯位。</p>
 */
export function shadowRefreshDue(
  state: ShadowRefresh,
  x: number,
  y: number,
  z: number,
  dt: number,
): boolean {
  state.since += dt;
  const movedSq = (x - state.anchorX) ** 2 + (y - state.anchorY) ** 2 + (z - state.anchorZ) ** 2;
  if (state.since < SHADOW_INTERVAL_SEC && movedSq < SHADOW_MOVE_SQ) {
    return false;
  }
  state.anchorX = x;
  state.anchorY = y;
  state.anchorZ = z;
  state.since = 0;
  return true;
}
