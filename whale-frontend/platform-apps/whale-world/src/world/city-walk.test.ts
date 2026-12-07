/**
 * 自动寻路场景侧装配（P5.2 第二十三片）。
 *
 * <p>状态机本身在 autowalk.test.ts 里逐条钉（太近不起步 / 提前转向 / 按位移判
 * 卡住）。这里只断言「接起来之后对外的那几件事」：水波纹有没有真的挂进场景、
 * 落点有没有按地形抬 12cm、寻路边界是不是注入的那个数、点太近 / 点墙后有没有
 * 明确的回执。这些任一条断了，表现都是"点了没反应"。</p>
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MARKER_LIFT, createCityWalk, type CityWalkDeps } from './city-walk';
import { terrainHeight } from './terrain';

function harness(overrides: Partial<CityWalkDeps> = {}) {
  const scene = new THREE.Scene();
  const toasts: Array<{ title: string; sub?: string }> = [];
  const pos = { x: 0, z: 0 };

  const walk = createCityWalk({
    scene,
    blockers: [],
    bound: 20,
    toast: (title, sub) => toasts.push({ title, sub }),
    playerPos: () => ({ x: pos.x, z: pos.z }),
    playerSpeed: () => 4,
    ...overrides,
  });

  return { scene, walk, toasts, pos };
}

describe('city-walk 场景装配', () => {
  it('水波纹根节点直接挂进场景（动态材质件不进静态合批）', () => {
    const { scene, walk } = harness();
    expect(scene.children).toContain(walk.marker.root);
    expect(walk.marker.state().visible).toBe(false);
  });

  it('寻路边界就取注入的 bound，墙外判不可走', () => {
    const { walk } = harness({ bound: 20 });
    expect(walk.nav.bound).toBe(20);
    expect(walk.nav.walkable(0, 0)).toBe(true);
    expect(walk.nav.walkable(25, 0)).toBe(false);
  });

  it('点太近不起步，只给一句提示', () => {
    const { walk, toasts } = harness();
    expect(walk.setWalkTarget(0.6, 0)).toBe(false);
    expect(walk.autoWalk.active).toBe(false);
    expect(walk.marker.state().visible).toBe(false);
    expect(toasts).toHaveLength(1);
    expect(toasts[0].sub).toBeTruthy();
  });

  it('点远处起步：路径进状态机、落点水膜抬 12cm 且可见', () => {
    const { walk, pos } = harness();
    pos.x = -6;
    pos.z = -6;
    expect(walk.setWalkTarget(6, 6)).toBe(true);

    expect(walk.autoWalk.active).toBe(true);
    expect(walk.autoWalk.points.length).toBeGreaterThan(0);
    /* 落点按 1 米网格吸附，这里只要求落在目标附近，再以实际落点为基准 */
    const goal = walk.autoWalk.goal;
    expect(Math.abs(goal.x - 6)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(goal.z - 6)).toBeLessThanOrEqual(0.5);

    const st = walk.marker.state();
    expect(st.visible).toBe(true);
    expect(st.x).toBeCloseTo(goal.x, 2);
    expect(st.z).toBeCloseTo(goal.z, 2);
    /* 抬升必须真的加上去：6cm 会被御道压住，整片水埋在路面下 */
    expect(walk.marker.root.position.y).toBeCloseTo(
      terrainHeight(goal.x, goal.z) + MARKER_LIFT,
      6,
    );
    expect(MARKER_LIFT).toBeGreaterThan(0.07);
  });

  it('起步后转向给出单位方向；停下后不再接管移动', () => {
    const { walk } = harness();
    expect(walk.steerAutoWalk(1 / 60, new THREE.Vector3())).toBe(false);

    expect(walk.setWalkTarget(10, 4)).toBe(true);
    const dir = new THREE.Vector3();
    expect(walk.steerAutoWalk(1 / 60, dir)).toBe(true);
    expect(dir.length()).toBeCloseTo(1, 3);
    expect(dir.x).toBeGreaterThan(0);
    expect(dir.y).toBe(0);
  });

  it('取消幂等：走着的第一次停并提示，第二次什么都不做', () => {
    const { walk, toasts } = harness();
    walk.setWalkTarget(10, 0);
    const before = toasts.length;

    expect(walk.cancelAutoWalk('手动')).toBe(true);
    expect(walk.autoWalk.active).toBe(false);
    expect(toasts).toHaveLength(before + 1);

    expect(walk.cancelAutoWalk('手动')).toBe(false);
    expect(toasts).toHaveLength(before + 1);
  });

  it('墙后目标算不出路：回「过不去」，不起步', () => {
    /* 一道横贯全城的墙（膨胀后半宽更大），把目标隔在另一侧 */
    const { walk, toasts } = harness({
      blockers: [{ x: 0, z: 5, hx: 40, hz: 0.5 }],
      bound: 20,
    });
    expect(walk.setWalkTarget(0, 15)).toBe(false);
    expect(walk.autoWalk.active).toBe(false);
    expect(toasts).toHaveLength(1);
    expect(toasts[0].title).not.toBe('');
  });
});
