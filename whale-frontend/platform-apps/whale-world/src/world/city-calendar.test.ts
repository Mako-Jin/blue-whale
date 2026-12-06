import { describe, expect, it, vi } from 'vitest';
import {
  createCalendarController,
  readLiveWeatherPref,
  writeLiveWeatherPref,
  type CalendarWorldState,
} from './city-calendar';
import { seasonOf, weatherOf, weatherSlotOf } from './world-calendar';

const NOW = new Date('2026-12-06T12:00:00+08:00');

function makeWorld(overrides: Partial<CalendarWorldState> = {}): CalendarWorldState {
  return {
    season: 0,
    weather: 0,
    seasonPin: null,
    weatherPin: null,
    weatherSlot: 0,
    weatherLive: false,
    ...overrides,
  };
}

function harness(
  overrides: Partial<CalendarWorldState> = {},
  fetchLive?: () => Promise<number | null>,
  refreshMs = 1000,
) {
  const world = makeWorld(overrides);
  const applySeason = vi.fn();
  const onWeatherChange = vi.fn();
  const refreshLabels = vi.fn();
  const notify = vi.fn();
  const calendar = createCalendarController({
    world,
    applySeason,
    onWeatherChange,
    refreshLabels,
    notify,
    fetchLive,
    refreshMs,
    now: () => NOW,
  });
  return { world, calendar, applySeason, onWeatherChange, refreshLabels, notify };
}

describe('城池历法（P5.2 第四片）', () => {
  it('换季 / 换天象只在值变化时触发重刷，但每次都刷新工具栏文案', () => {
    const h = harness({ season: 0, weather: 0 });

    h.calendar.setSeason(0);
    expect(h.applySeason).not.toHaveBeenCalled();
    expect(h.refreshLabels).toHaveBeenCalledTimes(1);

    h.calendar.setSeason(2);
    expect(h.world.season).toBe(2);
    expect(h.applySeason).toHaveBeenCalledTimes(1);

    h.calendar.setWeather(1);
    expect(h.world.weather).toBe(1);
    expect(h.onWeatherChange).toHaveBeenCalledWith(1);
    expect(h.refreshLabels).toHaveBeenCalledTimes(3);
  });

  it('自动档按现实时间换季并弹提示；被钉住时不动', () => {
    const expected = seasonOf(NOW);
    const h = harness({ season: (expected + 1) % 4 });

    h.calendar.sync(NOW);
    expect(h.world.season).toBe(expected);
    expect(h.notify).toHaveBeenCalledTimes(1);
    expect(h.applySeason).toHaveBeenCalledTimes(1);

    const pinned = harness({ season: (expected + 1) % 4, seasonPin: 0 });
    pinned.calendar.sync(NOW);
    expect(pinned.world.season).toBe((expected + 1) % 4);
    expect(pinned.notify).not.toHaveBeenCalled();
  });

  it('天象换班：槽位变化才重抽，手动钉住时不抽', () => {
    const season = seasonOf(NOW);
    const slot = weatherSlotOf(NOW);
    const nextWeather = (weatherOf(NOW, season) + 1) % 4;
    const h = harness({ season, weather: nextWeather, weatherSlot: slot - 1 });

    h.calendar.sync(NOW);
    expect(h.world.weatherSlot).toBe(slot);
    expect(h.world.weather).toBe(weatherOf(NOW, season));
    expect(h.notify).toHaveBeenCalledTimes(1);

    const pinned = harness({ season, weatherSlot: slot - 1, weatherPin: 0 });
    pinned.calendar.sync(NOW);
    expect(pinned.world.weatherSlot).toBe(slot - 1);
    expect(pinned.notify).not.toHaveBeenCalled();
  });

  it('回到自动：离线档直接重抽当前时段的天气', () => {
    const season = seasonOf(NOW);
    const h = harness({ season, weather: 0, weatherSlot: 0 });

    h.calendar.resyncAuto();
    expect(h.world.weatherSlot).toBe(weatherSlotOf(NOW));
    expect(h.world.weather).toBe(weatherOf(NOW, season));
    expect(h.refreshLabels).toHaveBeenCalled();
  });

  it('实时档刷新：成功回填天气，未钉住才覆盖；并发请求只跑一次', async () => {
    const live = vi.fn().mockResolvedValue(3);
    const h = harness({ weatherLive: true }, live);

    const first = h.calendar.refreshLive();
    const second = h.calendar.refreshLive();
    await Promise.all([first, second]);

    expect(live).toHaveBeenCalledTimes(1);
    expect(h.world.weather).toBe(3);
    expect(h.onWeatherChange).toHaveBeenCalledWith(3);

    const pinned = harness({ weatherLive: true, weatherPin: 0 }, vi.fn().mockResolvedValue(2));
    await pinned.calendar.refreshLive();
    expect(pinned.world.weather).toBe(0);
  });

  it('实时档每秒对齐：累计满 refreshMs 才拉一次', async () => {
    const live = vi.fn().mockResolvedValue(1);
    const h = harness({ weatherLive: true, seasonPin: 0, weatherPin: 0 }, live, 3000);

    h.calendar.sync(NOW);
    h.calendar.sync(NOW);
    expect(live).not.toHaveBeenCalled();

    h.calendar.sync(NOW);
    await Promise.resolve();
    expect(live).toHaveBeenCalledTimes(1);
  });

  it('实时偏好读写：localStorage 异常时静默回落', () => {
    const store = new Map<string, string>();
    const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: {
          getItem: (key: string) => store.get(key) ?? null,
          setItem: (key: string, value: string) => store.set(key, value),
          removeItem: (key: string) => store.delete(key),
        },
      },
    });

    expect(readLiveWeatherPref()).toBe(false);
    writeLiveWeatherPref(true);
    expect(readLiveWeatherPref()).toBe(true);
    writeLiveWeatherPref(false);
    expect(readLiveWeatherPref()).toBe(false);

    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: {
          getItem: () => {
            throw new Error('blocked');
          },
          setItem: () => {
            throw new Error('blocked');
          },
          removeItem: () => {
            throw new Error('blocked');
          },
        },
      },
    });
    expect(readLiveWeatherPref()).toBe(false);
    expect(() => writeLiveWeatherPref(true)).not.toThrow();

    if (original) {
      Object.defineProperty(globalThis, 'window', original);
    } else {
      delete (globalThis as { window?: unknown }).window;
    }
  });
});
