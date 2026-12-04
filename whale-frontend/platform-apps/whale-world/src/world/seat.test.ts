import { describe, expect, it } from 'vitest';
import { createSeatController } from './seat';

const SPEC = { x: 21.35, z: 79.69, radius: 3 };

describe('seat 看台入座', () => {
  it('站稳 0.6 秒才入座，路过（有移动输入）不触发', () => {
    const seat = createSeatController(SPEC);
    expect(seat.update(0.2, SPEC.x, SPEC.z, false)).toBeNull();
    // 中间动了一下：停留时间清零
    expect(seat.update(0.2, SPEC.x, SPEC.z, true)).toBeNull();
    expect(seat.update(0.3, SPEC.x, SPEC.z, false)).toBeNull();
    expect(seat.update(0.2, SPEC.x, SPEC.z, false)).toBeNull();
    expect(seat.isSeated()).toBe(false);
    expect(seat.update(0.2, SPEC.x, SPEC.z, false)).toBe('sit');
    expect(seat.isSeated()).toBe(true);
  });

  it('圈外站再久也不入座', () => {
    const seat = createSeatController(SPEC);
    for (let i = 0; i < 30; i += 1) seat.update(0.1, SPEC.x + 5, SPEC.z, false);
    expect(seat.isSeated()).toBe(false);
  });

  it('按方向键起身，且可以再次入座', () => {
    const seat = createSeatController(SPEC);
    for (let i = 0; i < 7; i += 1) seat.update(0.1, SPEC.x, SPEC.z, false);
    expect(seat.isSeated()).toBe(true);
    expect(seat.update(0.016, SPEC.x, SPEC.z, true)).toBe('stand');
    expect(seat.isSeated()).toBe(false);
  });

  it('被传送走后自动起身，不会把人锁在看台上', () => {
    const seat = createSeatController(SPEC);
    for (let i = 0; i < 7; i += 1) seat.update(0.1, SPEC.x, SPEC.z, false);
    expect(seat.update(0.016, 0, 0, false)).toBe('stand');
    expect(seat.isSeated()).toBe(false);
  });

  it('stand() 可被外部状态切换立即调用', () => {
    const seat = createSeatController(SPEC);
    for (let i = 0; i < 7; i += 1) seat.update(0.1, SPEC.x, SPEC.z, false);
    seat.stand();
    expect(seat.isSeated()).toBe(false);
  });
});
