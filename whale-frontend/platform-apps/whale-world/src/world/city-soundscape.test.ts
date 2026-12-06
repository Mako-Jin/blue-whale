import { describe, expect, it } from 'vitest';
import {
  INNER_RADIUS,
  ROYAL_RADIUS,
  cityZoneMix,
  dominantCityZone,
} from './city-soundscape';

describe('cityZoneMix 城区声景权重', () => {
  it('城心为皇城，58 米外为外城，权重和恒为 1', () => {
    for (const [x, z] of [
      [0, 0],
      [0, 20],
      [0, 30],
      [0, 40],
      [0, 58],
      [0, 70],
      [30, 40],
      [-25, 50],
    ]) {
      const mix = cityZoneMix(x, z);
      expect(mix.royal + mix.inner + mix.outer).toBeCloseTo(1, 6);
    }
    expect(cityZoneMix(0, 0).royal).toBeCloseTo(1, 6);
    expect(cityZoneMix(0, INNER_RADIUS + 10).outer).toBeCloseTo(1, 6);
  });

  it('皇城与内城之间、内城与外城之间各有 6 米交叉过渡', () => {
    const midRoyalInner = cityZoneMix(0, ROYAL_RADIUS - 2 + 3);
    expect(midRoyalInner.royal).toBeCloseTo(0.5, 6);
    expect(midRoyalInner.inner).toBeCloseTo(0.5, 6);
    expect(midRoyalInner.outer).toBe(0);

    const midInnerOuter = cityZoneMix(0, INNER_RADIUS - 2 + 3);
    expect(midInnerOuter.inner).toBeCloseTo(0.5, 6);
    expect(midInnerOuter.outer).toBeCloseTo(0.5, 6);
    expect(midInnerOuter.royal).toBe(0);
  });

  it('主分区随半径推进：皇城 → 内城 → 外城', () => {
    expect(dominantCityZone(cityZoneMix(0, 10))).toBe('royal');
    expect(dominantCityZone(cityZoneMix(0, 45))).toBe('inner');
    expect(dominantCityZone(cityZoneMix(0, 80))).toBe('outer');
  });
});
