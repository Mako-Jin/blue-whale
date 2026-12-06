/**
 * 城池历法（Phase 5.2 第四片）。
 *
 * <p>从 `city.ts` 抽出的季候 / 天象自动档：跨节气换季、每 3 小时换一班天象、
 * 联网真实天气的 15 分钟轮询与本地偏好。这里只改 `world` 上的季节天气字段，
 * 树冠重刷、音频切换、工具栏重绘与提示音都通过回调交回调用方。</p>
 *
 * <p>口径不变：手动点过或被探针钉住之后，自动档不再覆盖；起手那次不弹提示。</p>
 */

import { LIVE_REFRESH_MS, fetchLiveWeather } from './weather-live';
import { seasonOf, weatherOf, weatherSlotOf } from './world-calendar';
import { SEASONS, WEATHER } from './hud-text';
import { ct, ctf } from './city-terms';

/** 真实天象偏好（localStorage）：开过一次就记住，`?weather=auto` 关掉。 */
const LIVE_WEATHER_PREF = 'bww.weather.live';

/** 控制器只认这几个可变字段，其余世界状态不碰 */
export interface CalendarWorldState {
  season: number;
  weather: number;
  seasonPin: number | null;
  weatherPin: number | null;
  weatherSlot: number;
  weatherLive: boolean;
}

export interface CalendarOptions {
  world: CalendarWorldState;
  /** 季节变化后重刷树冠与地面色 */
  applySeason: () => void;
  /** 天象变化后切换音频（渐变仍由主循环逐帧收敛） */
  onWeatherChange: (next: number) => void;
  /** 刷新工具栏上的季候 / 天象文案 */
  refreshLabels: () => void;
  /** 弹一条提示（标题, 副题） */
  notify: (title: string, sub: string) => void;
  /** 测试可注入；默认走真实接口 */
  fetchLive?: () => Promise<number | null>;
  /** 测试可注入；默认 15 分钟 */
  refreshMs?: number;
  /** 测试可注入时钟 */
  now?: () => Date;
}

export interface CalendarHandle {
  /** 换季（含重刷树冠与地面）。传进来的值必须已归一化到 0..3。 */
  setSeason: (next: number) => void;
  /** 换天象（渐变由主循环逐帧收敛，这里只改目标档）。 */
  setWeather: (next: number) => void;
  /** 交还给自动：重抽当前时段的天象 */
  resyncAuto: () => void;
  /** 拉取真实天气（仅 weatherLive 时） */
  refreshLive: () => Promise<void>;
  /** 每秒对齐一次现实时间 */
  sync: (now: Date) => void;
  readLivePref: () => boolean;
  writeLivePref: (on: boolean) => void;
}

export function readLiveWeatherPref(): boolean {
  try {
    return window.localStorage.getItem(LIVE_WEATHER_PREF) === '1';
  } catch {
    // 隐私模式/localStorage 被禁：当成没开过，回落离线模型
    return false;
  }
}

export function writeLiveWeatherPref(on: boolean): void {
  try {
    if (on) {
      window.localStorage.setItem(LIVE_WEATHER_PREF, '1');
    } else {
      window.localStorage.removeItem(LIVE_WEATHER_PREF);
    }
  } catch {
    /* 存不下不影响本次会话：内存里的 weatherLive 才是当前真源 */
  }
}

export function createCalendarController(options: CalendarOptions): CalendarHandle {
  const { world, applySeason, onWeatherChange, refreshLabels, notify } = options;
  const now = options.now ?? (() => new Date());
  const fetchLive = options.fetchLive ?? fetchLiveWeather;
  const refreshMs = options.refreshMs ?? LIVE_REFRESH_MS;

  let liveInFlight = false;
  let livePoll = 0;

  const setSeason = (next: number): void => {
    if (world.season !== next) {
      world.season = next;
      applySeason();
    }
    refreshLabels();
  };

  const setWeather = (next: number): void => {
    if (world.weather !== next) {
      world.weather = next;
      onWeatherChange(next);
    }
    refreshLabels();
  };

  /* 失败**不是错误**——断网/被墙就回落季节模型，这条路径必须安静：
     它在每 15 分钟的后台刷新里，刷红会淹没真正的异常。 */
  const refreshLive = async (): Promise<void> => {
    if (liveInFlight) {
      return;
    }
    liveInFlight = true;
    try {
      const live = await fetchLive();
      /* 请求期间用户可能已点成手动、或关掉了实时档：只认「仍是实时且没被钉住」 */
      if (world.weatherLive && world.weatherPin === null) {
        setWeather(live ?? weatherOf(now(), world.season));
      }
    } finally {
      liveInFlight = false;
    }
  };

  const resyncAuto = (): void => {
    const at = now();
    world.weatherSlot = weatherSlotOf(at);
    if (world.weatherLive) {
      /* 开着实时档时「回到自动」应该是回到真实天气，而不是先给一档离线值再等
         15 分钟刷新。拉取失败时 refreshLive 自己会回落季节模型。 */
      void refreshLive();
      return;
    }
    setWeather(weatherOf(at, world.season));
  };

  const sync = (at: Date): void => {
    if (world.seasonPin === null) {
      const season = seasonOf(at);
      if (season !== world.season) {
        setSeason(season);
        notify(ctf('时节 · {season}', { season: ct(SEASONS[season]) }), '');
      }
    }
    if (world.weatherPin === null && !world.weatherLive) {
      const slot = weatherSlotOf(at);
      if (slot !== world.weatherSlot) {
        world.weatherSlot = slot;
        const weather = weatherOf(at, world.season);
        if (weather !== world.weather) {
          setWeather(weather);
          notify(ctf('天象 · {weather}', { weather: ct(WEATHER[weather]) }), '');
        }
      }
    }
    if (world.weatherLive) {
      livePoll += 1;
      if (livePoll * 1000 >= refreshMs) {
        livePoll = 0;
        void refreshLive();
      }
    }
  };

  return {
    setSeason,
    setWeather,
    resyncAuto,
    refreshLive,
    sync,
    readLivePref: readLiveWeatherPref,
    writeLivePref: writeLiveWeatherPref,
  };
}
