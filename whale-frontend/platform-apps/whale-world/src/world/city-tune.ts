/**
 * 集显自适应调档的接线层（Phase 5.2 第三十一片，自 city.ts 抽出，纳入类型检查）。
 *
 * <p>判定逻辑本来就在 `quality-tune.ts` 里且有单测；散在主循环里的是**四样状态**：
 * 自动开关、累计窗口、上次变档时刻、连升计数，再加"只在 mid 档 / 页面可见时生效"
 * 这个门。它们谁也不该被别处改，却又被调试探针 `__bwwAutoTune` 直接写——典型的
 * "一改就坏、不报错"状态。</p>
 *
 * <p>抽出后对外只有四个读口（开关 / 当前档 / 档位配置）与一个 `step`，档位表也搬过来：
 * 原来 `TUNE_LEVELS` 在 `city.ts` 里同时被调档、档位探针、HUD 三处按不同下标读取，
 * 想加第五档要搜三遍。</p>
 *
 * <p>顺手修了一处时间基准不一致：`__bwwAutoTune` 重新打开时原来把冷却起点记成
 * `clock.t`（模拟时钟，低帧率下被 dt 截顶拖慢），而判定用的是真实时间——于是"刚
 * 打开就立刻降档"这种时序在低帧率机器上会提前。现在统一走 `now()` 真实秒。</p>
 */
import { TUNE_EVAL_SEC, stepQualityTune, type TuneState } from './quality-tune';

/** 档位表：scale 渲染倍率 / env 环境贴图重烘间隔（秒）/ shadow 阴影贴图边长 / bloom 开关 */
export interface TuneLevel {
  scale: number;
  env: number;
  shadow: number;
  bloom: boolean;
}

export const TUNE_LEVELS: readonly TuneLevel[] = [
  { scale: 1, env: 6, shadow: 1024, bloom: true },
  { scale: 0.85, env: 10, shadow: 1024, bloom: true },
  { scale: 0.75, env: 12, shadow: 512, bloom: false },
  { scale: 0.65, env: 18, shadow: 512, bloom: false },
];

export interface CityTuneDeps {
  /** 画质档：只有 mid 参与自适应（low 是软渲染 e2e 专用、high 是独显档） */
  quality: () => string;
  /** 页面不可见时 rAF 停跑，帧率不可信 */
  hidden: () => boolean;
  /** 真实时间（秒）：冷却必须按真实时间，不能用被 dt 截顶拖慢的模拟时钟 */
  now: () => number;
  /** 变档落地：改渲染倍率、阴影贴图、env 间隔与 bloom */
  apply: (level: number) => void;
}

export interface CityTune {
  /** 每帧推进（rawDt 未截顶） */
  step(rawDt: number, fps: number): void;
  autoTune(): boolean;
  /** 手动重新打开 / 关闭自适应；打开时把冷却起点重置到"现在" */
  setAutoTune(on: boolean): void;
  level(): number;
  config(): TuneLevel;
}

/** 首次评估的延迟（秒）：`at = 0` 时首评要等真实时间超过冷却，正好跳过入城加载尖峰 */
export const TUNE_FIRST_EVAL_SEC = TUNE_EVAL_SEC;

/**
 * 建调档控制器。
 *
 * <p>初始档位固定 0（最高）：进城先给好画质，降档是"发现问题后的补救"，不是默认。</p>
 */
export function createCityTune(deps: CityTuneDeps): CityTune {
  let autoTune = deps.quality() === 'mid';
  let state: TuneState = {
    level: 0,
    watch: 0,
    at: 0,
    upStreak: 0,
    maxLevel: TUNE_LEVELS.length - 1,
  };

  const step = (rawDt: number, fps: number): void => {
    if (!autoTune || deps.quality() !== 'mid' || deps.hidden()) return;
    const decision = stepQualityTune(state, rawDt, fps, deps.now());
    state = decision.state;
    if (decision.change !== 0) deps.apply(decision.state.level);
  };

  return {
    step,
    autoTune: () => autoTune,
    setAutoTune(on: boolean) {
      autoTune = on;
      // 重开时以真实时间重置冷却起点：否则低帧率机器上会"刚打开就立刻降档"
      state = { ...state, at: deps.now(), watch: 0 };
    },
    level: () => state.level,
    config: () => TUNE_LEVELS[state.level],
  };
}
