/**
 * 城池时钟（自 city.ts 抽出，纯函数可单测）。
 *
 * <p>「与现实同步」不能靠逐帧累加 {@code dt}：主循环把 dt 钳在 0.05s（物理与
 * 相机插值要稳），集显跑到 16fps 时每帧真实间隔 66ms、只累加 50ms，一天下来
 * 表就慢 24%；后台标签页 rAF 直接停摆，回来更是差了几个小时。所以实时档
 * **每帧直取本地墙钟**——天然对齐，不存在漂移。</p>
 *
 * <p>疾行档保留累加（它本来就要脱离现实，且钩子/截图都靠它快速走昼夜），
 * 探针钉相位（{@link ClockState.pin}）优先于两者，保证 e2e 拿到的昼夜是确定的。</p>
 */

/** 现实一整天（毫秒）。 */
export const REAL_DAY_MS = 86_400_000;

/** 疾行档：一整天 150 秒（改造前的节奏，留给需要快速看昼夜的人）。 */
export const FAST_DAY_SPEED = 1 / 150;

export interface ClockState {
  /** 0..1 的一天（0 = 子夜，0.5 = 正午） */
  time: number;
  /** true = 与现实时钟同步（默认）；false = 疾行，按 {@link FAST_DAY_SPEED} 累加 */
  realTime: boolean;
  /** 非 null = 被调试探针钉住的相位；钉住期间不跟墙钟也不再累加 */
  pin: number | null;
}

/**
 * 本地墙钟在一天中的位置（0..1）。
 *
 * <p>取本地时区的小时数——用户看的是自己手表上的时间，不是 UTC。</p>
 */
export function dayFractionOf(wall: Date): number {
  const seconds =
    wall.getHours() * 3600 +
    wall.getMinutes() * 60 +
    wall.getSeconds() +
    wall.getMilliseconds() / 1000;
  return seconds / 86_400;
}

/**
 * 推进一帧，返回一天中的新位置。
 *
 * <p>优先级：探针钉住 > 现实同步 > 疾行累加。实时档每帧都返回墙钟值，
 * 所以刷帧率、切后台、卡顿都不会让城内时间与手表脱节。</p>
 */
export function nextWorldTime(state: ClockState, dt: number, wall: Date): number {
  if (state.pin !== null) return state.pin;
  if (state.realTime) return dayFractionOf(wall);
  return (state.time + dt * FAST_DAY_SPEED) % 1;
}
