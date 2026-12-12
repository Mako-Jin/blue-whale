/**
 * 历法 / 天象 / 时段调试探针（P5.2 第四十一片）。
 *
 * <p>用例钉的是**优先级**而不是"能不能调通"：钉住（pin）与自动档、实时档的先后关系，
 * 以及"设了相位不钉住就会被墙钟覆盖"这条踩过的坑。截图脚本全部依赖这两条。</p>
 */
import { describe, expect, it } from 'vitest';
import { installClimateProbes, type WorldClimateState } from './city-debug-climate';

const PROBE_NAMES = [
  '__bwwWeather',
  '__bwwClimate',
  '__bwwSetSeason',
  '__bwwSetWeather',
  '__bwwLiveWeather',
  '__bwwSetTime',
];

function harness() {
  const calls: string[] = [];
  const world: WorldClimateState = {
    time: 0.3,
    pin: null,
    season: 0,
    seasonPin: null,
    weather: 0,
    weatherPin: null,
    weatherLive: false,
    weatherSlot: 7,
    weatherMix: [1, 0, 0, 0],
  };

  let fxProbe = {
    active: 0,
    visible: false,
    sample: null as null | {
      x: number;
      y: number;
      z: number;
      op: number;
      scale: number;
      vis: boolean;
    },
  };
  let wet = 0;

  const calendar = {
    setSeason: (season: number) => {
      world.season = season;
      calls.push(`setSeason:${season}`);
    },
    resyncAuto: () => {
      calls.push('resyncAuto');
    },
    refreshLive: async () => {
      calls.push('refreshLive');
    },
  };

  const target: Record<string, unknown> = { keepMe: true };
  const names = installClimateProbes(target, {
    world,
    weatherFx: { probe: () => fxProbe },
    wetOpacity: () => wet,
    calendar,
    seasonOf: () => 2,
    now: () => new Date('2026-12-08T09:40:00Z'),
    setWeatherAudio: (kind) => calls.push(`audio:${kind}`),
    refreshToolbarLabels: () => calls.push('toolbar'),
    writeLiveWeatherPref: (on) => calls.push(`pref:${on}`),
  });

  return {
    target: target as Record<string, (...args: unknown[]) => unknown>,
    names,
    calls,
    world,
    setFx: (next: Partial<typeof fxProbe>) => {
      fxProbe = { ...fxProbe, ...next };
    },
    setWet: (value: number) => {
      wet = value;
    },
  };
}

describe('历法探针安装', () => {
  it('挂齐六支探针，名字不变，且不动目标上已有的键', () => {
    const h = harness();
    expect(h.names).toEqual(PROBE_NAMES);
    for (const name of PROBE_NAMES) {
      expect(typeof h.target[name]).toBe('function');
    }
    expect(h.target.keepMe).toBe(true);
  });
});

describe('__bwwClimate 的来源口径', () => {
  it('都没钉住且没开实时 → 全自动', () => {
    const h = harness();
    expect(h.target.__bwwClimate()).toEqual({
      season: 0,
      seasonSource: 'auto',
      weather: 0,
      weatherSource: 'auto',
      live: false,
      slot: 7,
    });
  });

  it('钉住写 manual，实时天象写 live，天象钉住优先于实时', () => {
    const h = harness();
    h.world.seasonPin = 1;
    h.world.weatherLive = true;
    expect(h.target.__bwwClimate()).toMatchObject({
      seasonSource: 'manual',
      weatherSource: 'live',
    });
    h.world.weatherPin = 2;
    expect(h.target.__bwwClimate()).toMatchObject({ weatherSource: 'manual' });
  });
});

describe('__bwwSetSeason', () => {
  it('传数字即钉住并交给历法控制器，回执来源为 manual', () => {
    const h = harness();
    const reply = h.target.__bwwSetSeason(3) as { seasonSource: string };
    expect(h.world.seasonPin).toBe(3);
    expect(h.calls).toEqual(['setSeason:3']);
    expect(reply.seasonSource).toBe('manual');
  });

  it('传 null 交还自动：pin 清空，季候按当前日期重算', () => {
    const h = harness();
    h.world.seasonPin = 1;
    const reply = h.target.__bwwSetSeason(null) as { seasonSource: string };
    expect(h.world.seasonPin).toBeNull();
    // seasonOf 在测试里固定返回 2（秋）
    expect(h.calls).toEqual(['setSeason:2']);
    expect(reply.seasonSource).toBe('auto');
  });
});

describe('__bwwSetWeather', () => {
  it('钉住指定天象：权重直接顶到位，声音与牌子同步', () => {
    const h = harness();
    h.world.weatherMix = [0.4, 0.6, 0, 0];
    h.target.__bwwSetWeather(2);
    expect(h.world.weatherPin).toBe(2);
    expect(h.world.weather).toBe(2);
    // 渐变逐帧插值要等三秒，探针必须立刻到位，否则 e2e 拍到的是半晴半雪
    expect(h.world.weatherMix).toEqual([0, 0, 1, 0]);
    expect(h.calls).toEqual(['audio:2', 'toolbar']);
  });

  it('传 null 交还自动：pin 清空并让历法重算', () => {
    const h = harness();
    h.world.weatherPin = 1;
    h.target.__bwwSetWeather(null);
    expect(h.world.weatherPin).toBeNull();
    expect(h.calls).toEqual(['resyncAuto']);
  });
});

describe('__bwwLiveWeather', () => {
  it('打开：落盘偏好并联网拉一次', async () => {
    const h = harness();
    await h.target.__bwwLiveWeather(true);
    expect(h.world.weatherLive).toBe(true);
    expect(h.calls).toEqual(['pref:true', 'refreshLive']);
  });

  it('关闭且未钉住天象时才交还自动；钉住时不动（手动优先）', async () => {
    const h = harness();
    h.world.weatherLive = true;
    await h.target.__bwwLiveWeather(false);
    expect(h.calls).toEqual(['pref:false', 'resyncAuto']);

    const pinned = harness();
    pinned.world.weatherLive = true;
    pinned.world.weatherPin = 1;
    await pinned.target.__bwwLiveWeather(false);
    expect(pinned.calls).toEqual(['pref:false']);
  });
});

describe('__bwwSetTime', () => {
  it('设相位必须同时钉住，否则下一帧就被墙钟覆盖', () => {
    const h = harness();
    h.target.__bwwSetTime(0.5);
    expect(h.world.time).toBe(0.5);
    expect(h.world.pin).toBe(0.5);
  });

  it('传 null 只解钉，不动当前相位', () => {
    const h = harness();
    h.target.__bwwSetTime(null);
    expect(h.world.pin).toBeNull();
    expect(h.world.time).toBe(0.3);
  });
});

describe('__bwwWeather', () => {
  it('读出雨雪权重、水花状态与撑伞透明度', () => {
    const h = harness();
    h.world.weatherMix = [0.2, 0.5, 0.3, 0];
    h.setFx({
      active: 12,
      visible: true,
      sample: { x: 1, y: 0.1, z: 2, op: 0.8, scale: 1, vis: true },
    });
    h.setWet(0.75);
    expect(h.target.__bwwWeather()).toEqual({
      weather: 0,
      wet: 0.5,
      snow: 0.3,
      splashes: 12,
      splashVisible: true,
      splashSample: { x: 1, y: 0.1, z: 2, op: 0.8, scale: 1, vis: true },
      umbrella: 0.75,
    });
  });
});
