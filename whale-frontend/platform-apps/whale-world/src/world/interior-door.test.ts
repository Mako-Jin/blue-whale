import { describe, expect, it } from 'vitest';
import { INTERIOR_EAST_ROOM, INTERIOR_SIDE_DESK, doorOpenAmount } from './interior';

describe('殿门自动开合（P4.1）', () => {
  it('5 米内全开、9 米外全关，中间线性', () => {
    expect(doorOpenAmount(0)).toBe(1);
    expect(doorOpenAmount(5)).toBe(1);
    expect(doorOpenAmount(7)).toBeCloseTo(0.5, 6);
    expect(doorOpenAmount(9)).toBe(0);
    expect(doorOpenAmount(30)).toBe(0);
  });

  it('耳房小案落在耳房内，靠近北墙', () => {
    expect(INTERIOR_SIDE_DESK.x).toBeGreaterThan(INTERIOR_EAST_ROOM.x0);
    expect(INTERIOR_SIDE_DESK.x).toBeLessThan(INTERIOR_EAST_ROOM.x1);
    expect(INTERIOR_SIDE_DESK.z).toBeGreaterThan(INTERIOR_EAST_ROOM.z0);
    expect(INTERIOR_SIDE_DESK.z).toBeLessThan(INTERIOR_EAST_ROOM.z1);
    expect(INTERIOR_SIDE_DESK.z).toBeLessThan(0);
  });
});
