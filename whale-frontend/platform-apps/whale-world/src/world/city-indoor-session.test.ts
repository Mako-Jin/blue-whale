import { describe, expect, it } from 'vitest';
import { crossedHallDoor, findIndoorFocus, stepDoorOpen } from './city-indoor-session';

const SPOTS = {
  lamp: { x: 0, z: 0, radius: 2 },
  incense: { x: 5, z: 0, radius: 2 },
  desk: { x: 10, z: 0, radius: 2 },
};

describe('殿门自动开合（P5.2）', () => {
  it('5 米内目标全开、9 米外目标全关', () => {
    expect(stepDoorOpen(0, 4, 1)).toBe(1);
    expect(stepDoorOpen(1, 10, 1)).toBe(0);
  });

  it('中间距离按 dt 逼近，小步长不会过冲', () => {
    expect(stepDoorOpen(0, 7, 1 / 6)).toBeCloseTo(0.5);
    const small = stepDoorOpen(0, 7, 0.01);
    expect(small).toBeGreaterThan(0);
    expect(small).toBeLessThan(0.5);
  });
});

describe('出殿门线（P5.2）', () => {
  const door = { x: 0, z: 10 };

  it('越过门线且在门洞宽度内才算出殿', () => {
    expect(crossedHallDoor({ x: 0.5, z: 9.8 }, door)).toBe(true);
  });

  it('横向超出半宽或尚未越线都不触发出殿', () => {
    expect(crossedHallDoor({ x: 2, z: 9.8 }, door)).toBe(false);
    expect(crossedHallDoor({ x: 0, z: 9.6 }, door)).toBe(false);
  });
});

describe('殿内家具接近判定（P5.2）', () => {
  it('只命中半径内的那一件', () => {
    expect(findIndoorFocus({ x: 1, z: 0 }, SPOTS)).toEqual({
      lamp: true,
      incense: false,
      desk: false,
    });
  });

  it('半径边界算命中，超出则全部落空', () => {
    expect(findIndoorFocus({ x: 2, z: 0 }, SPOTS).lamp).toBe(true);
    expect(findIndoorFocus({ x: 2.5, z: 0 }, SPOTS)).toEqual({
      lamp: false,
      incense: false,
      desk: false,
    });
  });
});
