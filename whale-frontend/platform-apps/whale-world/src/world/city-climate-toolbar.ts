/**
 * 工具栏上的季候 / 天象循环（Phase 5.2 第四片的收尾片）。
 *
 * <p>从 `city.ts` 的 `[data-action]` 大 switch 里抽出两条纯规则：
 * 自动 → 晴 → 雨 → 雪 → 雾 → 自动；自动 → 春 → 夏 → 秋 → 冬 → 自动。
 * 第一下即接管成手动，最后一下交还自动档；不碰场景、音频或 DOM。</p>
 */

import { seasonOf } from './world-calendar';
import { SEASONS, WEATHER } from './hud-text';
import { ct, ctf } from './city-terms';
import type { CalendarHandle } from './city-calendar';

/** 只认两个手动钉 */
export interface ClimatePinState {
  weatherPin: number | null;
  seasonPin: number | null;
}

export interface ClimateActionsOptions {
  world: ClimatePinState;
  calendar: CalendarHandle;
  notify: (title: string) => void;
  refreshLabels: () => void;
  /** 测试可注入时钟 */
  now?: () => Date;
}

export interface ClimateActionsHandle {
  cycleWeather: () => void;
  cycleSeason: () => void;
}

export function createClimateActions(options: ClimateActionsOptions): ClimateActionsHandle {
  const { world, calendar, notify, refreshLabels } = options;
  const now = options.now ?? (() => new Date());

  const cycleWeather = (): void => {
    const cur = world.weatherPin;
    if (cur !== null && cur >= WEATHER.length - 1) {
      world.weatherPin = null;
      calendar.resyncAuto();
      notify(ct('天象 · 自动'));
    } else {
      const next = cur === null ? 0 : cur + 1;
      world.weatherPin = next;
      calendar.setWeather(next);
      notify(ctf('天象 · {weather}', { weather: ct(WEATHER[next]) }));
    }
    refreshLabels();
  };

  const cycleSeason = (): void => {
    const cur = world.seasonPin;
    if (cur !== null && cur >= SEASONS.length - 1) {
      world.seasonPin = null;
      calendar.setSeason(seasonOf(now()));
      notify(ct('时节 · 自动'));
    } else {
      const next = cur === null ? 0 : cur + 1;
      world.seasonPin = next;
      calendar.setSeason(next);
      notify(ctf('时节 · {season}', { season: ct(SEASONS[next]) }));
    }
    refreshLabels();
  };

  return { cycleWeather, cycleSeason };
}
