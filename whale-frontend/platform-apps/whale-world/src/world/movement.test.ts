import { describe, expect, it } from 'vitest';
import {
  forwardOf,
  isRunning,
  MAX_SUBSTEP,
  maxSpeedFor,
  readMoveInput,
  rightOf,
  RUN_SPEED,
  substepsFor,
  turnTowardYaw,
  WALK_SPEED,
} from './movement';

const keysOf = (...codes: string[]) => new Set(codes);

describe('movement', () => {
  it('yaw=0 时前方是 -Z、右方是 +X（A/D 不能颠倒）', () => {
    expect(forwardOf(0)).toEqual({ x: -0, z: -1 });
    expect(rightOf(0)).toEqual({ x: 1, z: -0 });
    // 转 +90°（面朝 -X 西）后，右手边是 -Z（北）
    const yaw = Math.PI / 2;
    expect(rightOf(yaw).x).toBeCloseTo(0, 6);
    expect(rightOf(yaw).z).toBeCloseTo(-1, 6);
  });

  it('W/A/S/D 都投到相机基底上，斜向是两轴叠加', () => {
    const w = readMoveInput(keysOf('KeyW'), 0);
    expect(w).toMatchObject({ manual: true });
    expect(w.dir.z).toBeCloseTo(-1, 6);

    const d = readMoveInput(keysOf('KeyD'), 0);
    expect(d.dir.x).toBeCloseTo(1, 6);

    const wd = readMoveInput(keysOf('KeyW', 'KeyD'), 0);
    expect(wd.dir.x).toBeCloseTo(1, 6);
    expect(wd.dir.z).toBeCloseTo(-1, 6);
    // 归一化交给调用方：这里保留原长，便于分辨"0 向量"与"按下"
    expect(Math.hypot(wd.dir.x, wd.dir.z)).toBeCloseTo(Math.SQRT2, 6);
  });

  it('方向键与 WASD 等价，相反键互相抵消但仍算手动输入', () => {
    const arrows = readMoveInput(keysOf('ArrowUp'), 0);
    expect(arrows.dir.z).toBeCloseTo(-1, 6);

    const both = readMoveInput(keysOf('KeyW', 'ArrowDown', 'KeyS'), 0);
    expect(both.manual).toBe(true);
    expect(Math.hypot(both.dir.x, both.dir.z)).toBeCloseTo(0, 6);
  });

  it('没按方向键时不抢控制权（manual=false，才允许自动寻路接管）', () => {
    const idle = readMoveInput(keysOf('ShiftLeft'), 0);
    expect(idle).toEqual({ dir: { x: 0, z: 0 }, manual: false });
  });

  it('奔跑判定与速率：两侧 Shift 都算，速率 16 / 7.5', () => {
    expect(isRunning(keysOf('ShiftLeft'))).toBe(true);
    expect(isRunning(keysOf('ShiftRight'))).toBe(true);
    expect(isRunning(keysOf('KeyW'))).toBe(false);
    expect(maxSpeedFor(true)).toBe(RUN_SPEED);
    expect(maxSpeedFor(false)).toBe(WALK_SPEED);
  });

  it('转身按最短弧：179° → -179° 只转 2°，不绕整圈', () => {
    const yaw = (179 * Math.PI) / 180;
    const target = (-179 * Math.PI) / 180;
    const dir = { x: Math.sin(target), z: Math.cos(target) };
    // 一帧就把 dt*12 拉满，近似直接到位
    const next = turnTowardYaw(yaw, dir.x, dir.z, 1);
    const diff = Math.abs(((next - target + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    expect(diff).toBeLessThan(1e-6);
  });

  it('转身受帧率节流：小 dt 只走一小步', () => {
    const yaw = 0;
    const next = turnTowardYaw(yaw, 1, 0, 1 / 120);
    expect(next).toBeGreaterThan(0);
    expect(next).toBeLessThan(Math.PI / 2);
  });
});

describe('子步（薄墙防穿模）', () => {
  it('单帧位移 0.1 米以内不拆步', () => {
    expect(substepsFor(0.08, 0.05)).toBe(1);
  });

  it('疾行 + 掉帧（16 米/秒 × 0.05 秒 = 0.8 米）至少拆 8 步', () => {
    expect(substepsFor(0.8, 0)).toBe(8);
    // 每步都不超过上限，才不会跨过室内墙的半厚 0.25
    expect(0.8 / substepsFor(0.8, 0)).toBeLessThanOrEqual(MAX_SUBSTEP);
  });

  it('极端掉帧也有上限，不会把一帧拆成几百次推挤', () => {
    expect(substepsFor(50, 0)).toBe(24);
  });
});
