import { describe, expect, it, vi } from 'vitest';
import { createClimateActions, type ClimatePinState } from './city-climate-toolbar';
import type { CalendarHandle } from './city-calendar';
import { SEASONS, WEATHER } from './hud-text';
import { seasonOf } from './world-calendar';

const NOW = new Date('2026-12-06T12:00:00+08:00');

function setup(overrides: Partial<ClimatePinState> = {}) {
  const world: ClimatePinState = { weatherPin: null, seasonPin: null, ...overrides };
  const calendar = {
    setWeather: vi.fn(),
    setSeason: vi.fn(),
    resyncAuto: vi.fn(),
    refreshLive: vi.fn(),
    sync: vi.fn(),
    readLivePref: vi.fn(),
    writeLivePref: vi.fn(),
  } as unknown as CalendarHandle;
  const notify = vi.fn();
  const refreshLabels = vi.fn();
  const actions = createClimateActions({
    world,
    calendar,
    notify,
    refreshLabels,
    now: () => NOW,
  });
  return { world, calendar, notify, refreshLabels, actions };
}

describe('工具栏季候 / 天象循环（P5.2）', () => {
  it('天象：自动 → 晴，最后一项 → 自动', () => {
    const first = setup();
    first.actions.cycleWeather();
    expect(first.world.weatherPin).toBe(0);
    expect(first.calendar.setWeather).toHaveBeenCalledWith(0);
    expect(first.notify).toHaveBeenCalledTimes(1);
    expect(first.refreshLabels).toHaveBeenCalledTimes(1);

    const last = setup({ weatherPin: WEATHER.length - 1 });
    last.actions.cycleWeather();
    expect(last.world.weatherPin).toBeNull();
    expect(last.calendar.resyncAuto).toHaveBeenCalledTimes(1);
    expect(last.calendar.setWeather).not.toHaveBeenCalled();
  });

  it('季候：自动 → 春，最后一项 → 按现实节气回到自动', () => {
    const first = setup();
    first.actions.cycleSeason();
    expect(first.world.seasonPin).toBe(0);
    expect(first.calendar.setSeason).toHaveBeenCalledWith(0);

    const last = setup({ seasonPin: SEASONS.length - 1 });
    last.actions.cycleSeason();
    expect(last.world.seasonPin).toBeNull();
    expect(last.calendar.setSeason).toHaveBeenCalledWith(seasonOf(NOW));
  });
});
