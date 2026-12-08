/**
 * 历法 / 天象 / 时段调试探针（P5.2 第四十一片，自 `city.ts` 抽出，纳入类型检查）。
 *
 * <p>这六支探针是**时间的遥控器**：截图评审要确定的昼夜相位、确定的季候与天象；
 * e2e 要断言"钉住之后自动档不再覆盖"。</p>
 *
 * <p>三条口径原先只活在注释里，搬出来时全部保留并写进类型：</p>
 * <ul>
 *   <li><b>钉住（pin）与自动档的优先级</b>：`seasonPin !== null` 时自动档不再覆盖；
 *       天象的来源分三档 `manual / live / auto`，探针把来源一起带出去，断言不用猜；</li>
 *   <li><b>时段同理</b>：实时档每帧都取墙钟，设完不钉的话下一帧就被现实时间覆盖回去——
 *       `__bwwSetTime(n)` 必须同时写 `pin`；传 `null` 才是"交还现实"。这是踩过的坑
 *       （"设了正午，截图还是黄昏"）；</li>
 *   <li><b>天象渐变</b>：正常是逐帧插值的，e2e 不必等三秒，探针直接把目标值顶到位。</li>
 * </ul>
 *
 * <p><b>不改口径</b>：函数名、参数、返回字段与搬出前逐字一致。</p>
 */

import type { WeatherFxProbe } from './weather-fx';
import type { ProbeTarget } from './city-debug-render';

/** 探针要读写的那部分世界状态（`world` 里与时间/天象有关的字段） */
export interface WorldClimateState {
  /** 一天中的相位 0..1（0.5 = 正午，0.25 = 日出，0.75 = 日落） */
  time: number;
  /** 非 null = 相位被钉住，实时档不再覆盖 */
  pin: number | null;
  /** 0 春 1 夏 2 秋 3 冬 */
  season: number;
  seasonPin: number | null;
  /** 0 晴 1 雨 2 雪 3 雾 */
  weather: number;
  weatherPin: number | null;
  weatherLive: boolean;
  /** 当前天象时段序号（每 3 小时一班） */
  weatherSlot: number;
  /** 四档权重（晴/雨/雪/雾），逐帧插值到目标 */
  weatherMix: number[];
}

export interface ClimateProbeDeps {
  /** 世界状态对象本身（探针要写 pin，所以不能传快照） */
  world: WorldClimateState;
  weatherFx: { probe: () => WeatherFxProbe };
  /** 雨雪天 NPC 撑伞的透明度：0 = 都收着 */
  wetOpacity: () => number;
  calendar: {
    setSeason: (season: number) => void;
    /** 交还自动档：按当前时刻重算季候与天象 */
    resyncAuto: () => void;
    /** 联网拉一次真实天象（失败时内部回落季节模型） */
    refreshLive: () => Promise<void>;
  };
  /** 日期 → 季候（0..3），交还自动档时用 */
  seasonOf: (date: Date) => number;
  now: () => Date;
  setWeatherAudio: (kind: number) => void;
  /** 天象牌文案要跟着改（否则牌子还写着上一种天象） */
  refreshToolbarLabels: () => void;
  /** 真实天气偏好落盘：下次进城保持"跟随现实" */
  writeLiveWeatherPref: (on: boolean) => void;
}

export function installClimateProbes(target: ProbeTarget, deps: ClimateProbeDeps): string[] {
  /** 历法读数：季候 / 天象 / 来源 / 时段序号。动作型探针共用这份回执。 */
  const climateProbe = () => ({
    season: deps.world.season,
    seasonSource: deps.world.seasonPin === null ? 'auto' : 'manual',
    weather: deps.world.weather,
    weatherSource:
      deps.world.weatherPin !== null ? 'manual' : deps.world.weatherLive ? 'live' : 'auto',
    live: deps.world.weatherLive,
    slot: deps.world.weatherSlot,
  });

  const probes: Record<string, unknown> = {
    /* 天象：e2e 无法"看"，只能读强度与可见性——真好不好看仍需人眼 */
    __bwwWeather: () => {
      const fx = deps.weatherFx.probe();
      return {
        weather: deps.world.weather,
        wet: Number(deps.world.weatherMix[1].toFixed(3)),
        snow: Number(deps.world.weatherMix[2].toFixed(3)),
        splashes: fx.active,
        splashVisible: fx.visible,
        /* 第一个活跃水花的实际状态：看不见时用来分辨"没画"还是"太淡" */
        splashSample: fx.sample,
        umbrella: Number(deps.wetOpacity().toFixed(3)),
      };
    },
    /* 历法（季候 / 天象）：传数字 = 钉住（之后自动档不再覆盖），传 null = 交还自动。
       返回值里带 **来源**（auto / live / manual），断言不用猜当前是哪个档。 */
    __bwwClimate: climateProbe,
    __bwwSetSeason: (season: number | null) => {
      deps.world.seasonPin = season;
      deps.calendar.setSeason(season === null ? deps.seasonOf(deps.now()) : season);
      return climateProbe();
    },
    __bwwSetWeather: (kind: number | null) => {
      deps.world.weatherPin = kind;
      if (kind === null) {
        deps.calendar.resyncAuto();
      } else {
        deps.world.weather = kind;
        deps.setWeatherAudio(kind);
        // 渐变是逐帧插值的，e2e 不必等 3 秒：直接把目标值顶到位
        deps.world.weatherMix = [0, 0, 0, 0];
        deps.world.weatherMix[kind] = 1;
        deps.refreshToolbarLabels();
      }
      return climateProbe();
    },
    /* 真实天气开关（默认关）：开了会联网拉一次，失败回落季节模型。 */
    __bwwLiveWeather: async (on = true) => {
      deps.world.weatherLive = on;
      deps.writeLiveWeatherPref(on);
      if (on) {
        await deps.calendar.refreshLive();
      } else if (deps.world.weatherPin === null) {
        deps.calendar.resyncAuto();
      }
      return climateProbe();
    },
    /* 时段（视觉合并批3）：直接设相位。传数值 = **钉住**该相位（实时档每帧都取墙钟，
       不钉的话设完下一帧就被现实时间覆盖回去）；传 null = 解除，时钟回到现实同步。 */
    __bwwSetTime: (t: number | null) => {
      deps.world.pin = t;
      if (t !== null) deps.world.time = t;
    },
  };

  for (const [name, probe] of Object.entries(probes)) {
    target[name] = probe;
  }
  return Object.keys(probes);
}
