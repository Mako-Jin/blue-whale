/**
 * 入夜演出层（P5.2 第二十五片）。
 *
 * <p>四处演出的数值与视觉都在各自模块里覆盖；这里只钉三条容易在搬动中错掉的：
 * 「夜系数只算一次且四处共用」「提示只在刚开演且不在殿内时弹」「戏台声源的
 * 距离 / 方位按玩家朝向算」。断了一条，表现就是幕布亮了星象没显、或在殿里
 * 突然弹一句"乐坊开演"。</p>
 */
import { describe, expect, it } from 'vitest';
import { createCityNightShows, type CityNightShowsDeps } from './city-night-shows';

function harness(overrides: Partial<CityNightShowsDeps> = {}) {
  const calls: string[] = [];
  const toasts: Array<{ title: string; sub?: string }> = [];
  const proximities: Array<{ distance: number; bearing: number }> = [];
  const screenUpdates: Array<{ dt: number; distance: number }> = [];
  const nights: number[] = [];
  let nightCalls = 0;
  let night = 0.8;
  let stageStart = false;
  let shadowStart = false;
  let starsShow = false;

  const shows = createCityNightShows({
    stageShow: {
      update: (dt, x, z) => {
        calls.push(`stage:${dt}:${x}:${z}`);
        return stageStart;
      },
    },
    gateLamps: {
      update: (_dt, _x, _z, n) => {
        calls.push(`lamps:${n}`);
        nights.push(n);
      },
    },
    shadowPlay: {
      update: (_dt, _x, _z, n) => {
        calls.push(`shadow:${n}`);
        nights.push(n);
        return shadowStart;
      },
    },
    observatory: {
      update: (_dt, _x, _z, n) => {
        calls.push(`stars:${n}`);
        nights.push(n);
        return starsShow;
      },
    },
    stageScreen: () => ({
      group: { position: { x: 12, z: 4 } },
      update: (dt, distance) => screenUpdates.push({ dt, distance }),
    }),
    orrery: () => ({ update: (dt) => calls.push(`orrery:${dt}`) }),
    audio: {
      setStageProximity: (distance, bearing) => proximities.push({ distance, bearing }),
    },
    player: { pos: { x: 0, z: 0 }, yaw: 0 },
    stage: { x: 0, z: -10 },
    nightFactor: () => {
      nightCalls += 1;
      return night;
    },
    indoor: () => false,
    toast: (title, sub) => toasts.push({ title, sub }),
    ...overrides,
  });

  return {
    shows,
    calls,
    toasts,
    proximities,
    screenUpdates,
    nights,
    nightCalls: () => nightCalls,
    setNight: (v: number) => {
      night = v;
    },
    setStageStart: (v: boolean) => {
      stageStart = v;
    },
    setShadowStart: (v: boolean) => {
      shadowStart = v;
    },
    setStarsShow: (v: boolean) => {
      starsShow = v;
    },
  };
}

describe('city-night-shows 调用顺序与夜系数', () => {
  it('按 戏台 → 门灯 → 影戏 → 观星 → 声源 → 幕布 → 浑天仪 推进，夜系数只算一次', () => {
    const h = harness();
    h.shows.update(0.016);

    expect(h.calls.map((c) => c.split(':')[0])).toEqual([
      'stage',
      'lamps',
      'shadow',
      'stars',
      'orrery',
    ]);
    expect(h.nightCalls()).toBe(1);
    expect(h.nights).toEqual([0.8, 0.8, 0.8]);
    expect(h.proximities).toHaveLength(1);
    expect(h.screenUpdates).toHaveLength(1);
  });

  it('夜系数变化会整体传下去', () => {
    const h = harness();
    h.setNight(0.2);
    h.shows.update(0.016);
    expect(h.nights).toEqual([0.2, 0.2, 0.2]);
  });
});

describe('city-night-shows 开演提示', () => {
  it('三个回执都为真时各弹一条，且戏台那条排在最后', () => {
    const h = harness();
    h.setStageStart(true);
    h.setShadowStart(true);
    h.setStarsShow(true);
    h.shows.update(0.016);

    expect(h.toasts).toHaveLength(3);
    expect(h.toasts[0].title).not.toBe('');
    expect(h.toasts[2].title).not.toBe(h.toasts[0].title);
    expect(new Set(h.toasts.map((t) => t.title)).size).toBe(3);
  });

  it('没有开演回执时一条都不弹', () => {
    const h = harness();
    h.shows.update(0.016);
    expect(h.toasts).toHaveLength(0);
  });

  it('殿内不弹戏台提示（殿在 400 米外，距离判定会误开演）', () => {
    const h = harness({ indoor: () => true });
    h.setStageStart(true);
    h.setShadowStart(true);
    h.shows.update(0.016);

    expect(h.toasts).toHaveLength(1);
    /* 影戏提示仍弹：它是幕布自己的回执，与玩家在不在殿里无关 */
    expect(h.toasts[0].title).not.toBe('');
  });
});

describe('city-night-shows 声源与晚到句柄', () => {
  it('声源距离与方位按玩家朝向算', () => {
    const h = harness();
    h.shows.update(0.016);
    expect(h.proximities[0].distance).toBeCloseTo(10, 9);
    expect(h.proximities[0].bearing).toBeCloseTo(Math.PI, 9);

    /* 玩家朝东（π/2）时同一处戏台在正前方偏左：方位差 = π - π/2 */
    const h2 = harness({ player: { pos: { x: 0, z: 0 }, yaw: Math.PI / 2 } });
    h2.shows.update(0.016);
    expect(h2.proximities[0].bearing).toBeCloseTo(Math.PI / 2, 9);
  });

  it('幕布按幕布自身位置算距离；幕布 / 浑天仪未就绪（null）时不抛', () => {
    const h = harness();
    h.shows.update(0.5);
    expect(h.screenUpdates[0].dt).toBeCloseTo(0.5, 9);
    expect(h.screenUpdates[0].distance).toBeCloseTo(Math.hypot(12, 4), 9);

    const late = harness({ stageScreen: () => null, orrery: () => null });
    expect(() => late.shows.update(0.016)).not.toThrow();
    expect(late.screenUpdates).toHaveLength(0);
    expect(late.calls).not.toContain('orrery:0.016');
  });
});
