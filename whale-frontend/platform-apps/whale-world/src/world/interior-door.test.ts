import { describe, expect, it } from 'vitest';
import { doorOpenAmount } from './interior';

describe('殿门自动开合（P4.1）', () => {
  it('5 米内全开、9 米外全关，中间线性', () => {
    expect(doorOpenAmount(0)).toBe(1);
    expect(doorOpenAmount(5)).toBe(1);
    expect(doorOpenAmount(7)).toBeCloseTo(0.5, 6);
    expect(doorOpenAmount(9)).toBe(0);
    expect(doorOpenAmount(30)).toBe(0);
  });
});
