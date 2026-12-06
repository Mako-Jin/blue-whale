import { describe, expect, it } from 'vitest';
import { FAST_DAY_SPEED, REAL_DAY_MS, dayFractionOf, nextWorldTime } from './world-clock';

const at = (h: number, m = 0, s = 0, ms = 0) => new Date(2026, 11, 6, h, m, s, ms);

describe('dayFractionOf', () => {
  it('子夜为 0、正午为 0.5、日末逼近 1', () => {
    expect(dayFractionOf(at(0))).toBe(0);
    expect(dayFractionOf(at(12))).toBe(0.5);
    expect(dayFractionOf(at(23, 59, 59, 999))).toBeGreaterThan(0.9999);
  });

  it('按本地时区取值，任意时刻都能反算出时分', () => {
    const t = dayFractionOf(at(10, 20));
    expect(t * 24).toBeCloseTo(10 + 20 / 60, 6);
  });

  it('一天常数与 86400 秒一致（毫秒口径）', () => {
    expect(REAL_DAY_MS).toBe(86_400_000);
  });
});

describe('nextWorldTime', () => {
  it('实时档直取墙钟：与上一帧的 time / dt 无关', () => {
    const wall = at(9, 15);
    const state = { time: 0.7, realTime: true, pin: null };
    expect(nextWorldTime(state, 0.016, wall)).toBeCloseTo(dayFractionOf(wall), 9);
    // 刷帧率（dt 不同）也不影响结果——低帧率机不会慢下来
    expect(nextWorldTime(state, 0.05, wall)).toBe(nextWorldTime(state, 0.016, wall));
  });

  it('疾行档按累加走，且绕过墙钟', () => {
    const state = { time: 0.25, realTime: false, pin: null };
    const next = nextWorldTime(state, 15, at(9, 15));
    expect(next).toBeCloseTo(0.25 + 15 * FAST_DAY_SPEED, 9);
  });

  it('疾行档跨日归零', () => {
    const state = { time: 0.99, realTime: false, pin: null };
    expect(nextWorldTime(state, 30, at(0))).toBeCloseTo(0.19, 6);
  });

  it('探针钉住相位时压过实时与疾行', () => {
    expect(nextWorldTime({ time: 0.2, realTime: true, pin: 0.92 }, 5, at(9, 15))).toBe(0.92);
    expect(nextWorldTime({ time: 0.2, realTime: false, pin: 0.0 }, 5, at(9, 15))).toBe(0);
  });
});
