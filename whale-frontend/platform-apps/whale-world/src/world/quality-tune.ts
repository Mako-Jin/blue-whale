/**
 * 集显自动调档（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>帧率窗口评估 + 冷却 + 升档去抖三件事挤在一个 `if` 里时最容易写错：
 * 冷却用了 `clock.t`（被 dt 截顶 0.05s 拖慢）就会导致低帧率下降档迟迟不生效。
 * 这里只吃「真实时间秒」与「帧间隔 EWMA」，状态进出都靠返回值，便于单测。</p>
 *
 * <p>口径：</p>
 * <ul>
 *   <li>每 {@link TUNE_EVAL_SEC} 秒评一次；</li>
 *   <li>&lt;17fps 降一档，连续两窗 &gt;26fps 才升一档（防抖动）；</li>
 *   <li>每次变档后 {@link TUNE_COOLDOWN_SEC} 秒内不再变——改档后 renderScale 立即生效，
 *       EWMA 要几十帧才收敛，冷却期就是留给它收敛的。</li>
 * </ul>
 */
export const TUNE_EVAL_SEC = 2.5;
export const TUNE_COOLDOWN_SEC = 6;
export const TUNE_DOWN_FPS = 17;
export const TUNE_UP_FPS = 26;
export const TUNE_UP_STREAK = 2;

export interface TuneState {
  /** 当前档位（0 起） */
  level: number;
  /** 距上次评估累计的真实秒数 */
  watch: number;
  /** 上次变档的真实时间（秒） */
  at: number;
  /** 连续高帧窗口计数 */
  upStreak: number;
  /** 最高可降到的档位（档位表长度 - 1） */
  maxLevel: number;
}

export interface TuneDecision {
  state: TuneState;
  /** 0 = 不变，-1 = 升档（画质变好），1 = 降档 */
  change: -1 | 0 | 1;
}

/**
 * 推进一次调档判定。
 *
 * @param rawDt 本帧真实间隔（秒，未截顶）
 * @param fps 帧间隔 EWMA 换算的帧率
 * @param nowSec `performance.now()/1000`，必须用真实时间
 */
export function stepQualityTune(
  state: TuneState,
  rawDt: number,
  fps: number,
  nowSec: number,
): TuneDecision {
  const watch = state.watch + rawDt;
  if (watch < TUNE_EVAL_SEC) {
    return { state: { ...state, watch }, change: 0 };
  }

  const base: TuneState = { ...state, watch: 0 };
  // 冷却期内只清空窗口，不动档位（也不清 upStreak，避免冷却刚过就误升）
  if (nowSec - state.at <= TUNE_COOLDOWN_SEC) {
    return { state: base, change: 0 };
  }

  if (fps < TUNE_DOWN_FPS && state.level < state.maxLevel) {
    return {
      state: { ...base, level: state.level + 1, at: nowSec, upStreak: 0 },
      change: 1,
    };
  }

  if (fps > TUNE_UP_FPS) {
    const upStreak = state.upStreak + 1;
    if (upStreak >= TUNE_UP_STREAK && state.level > 0) {
      return {
        state: { ...base, level: state.level - 1, at: nowSec, upStreak: 0 },
        change: -1,
      };
    }
    return { state: { ...base, upStreak }, change: 0 };
  }

  // 中间区间（17~26fps）视为稳定：清空连升计数，避免缓慢爬升时误升
  return { state: { ...base, upStreak: 0 }, change: 0 };
}
