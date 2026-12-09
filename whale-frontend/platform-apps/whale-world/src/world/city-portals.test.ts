import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  DISC_TIME_RATE,
  PORTAL_NEAR,
  RING_PULSE,
  createCityPortals,
  createPortalFocus,
} from './city-portals';
import type { PlacedPalace } from './city-palaces';
import { MAIN_PORTAL } from './layout';

function palace(x: number, z: number, color: number, yaw: number): PlacedPalace {
  return {
    nodeKey: `stub-${x}`,
    name: '配殿',
    sub: 'sub',
    route: '/stub',
    x,
    z,
    yaw,
    portal: { x, z, color },
    group: new THREE.Group(),
  } as unknown as PlacedPalace;
}

describe('传送门数据与装配（P5.2 第十九片）', () => {
  it('主门在前且不带宫殿，宫殿门带上自己的 palace', () => {
    const palaces = [palace(10, 20, 0x33ccff, 0.5), palace(-30, 40, 0xffaa00, -1.2)];
    const { portals } = createCityPortals({
      scene: new THREE.Scene(),
      palaces,
      stone: new THREE.MeshBasicMaterial(),
    });

    expect(portals).toHaveLength(palaces.length + 1);
    const [main, first, second] = portals;
    expect(main.main).toBe(true);
    expect(main.palace).toBeUndefined();
    expect(main.x).toBe(MAIN_PORTAL.x);
    expect(main.z).toBe(MAIN_PORTAL.z);
    expect(main.color).toBe(MAIN_PORTAL.color);

    expect(first.palace).toBe(palaces[0]);
    expect(first.x).toBe(10);
    expect(first.z).toBe(20);
    expect(first.color).toBe(0x33ccff);
    expect(first.yaw).toBe(0.5);

    expect(second.nodeKey).toBe(palaces[1].nodeKey);
  });

  it('实例数量与门数一致，光环基准矩阵抬到 3.2 米', () => {
    const palaces = [palace(10, 20, 0x33ccff, 0.5)];
    const { portals, ringMesh, ringBase, discUTime } = createCityPortals({
      scene: new THREE.Scene(),
      palaces,
      stone: new THREE.MeshBasicMaterial(),
    });

    expect(ringMesh.count).toBe(portals.length);
    expect(ringBase).toHaveLength(portals.length);

    const p = new THREE.Vector3().setFromMatrixPosition(ringBase[1]);
    expect(p.x).toBeCloseTo(10, 6);
    expect(p.y).toBeCloseTo(3.2, 6);
    expect(p.z).toBeCloseTo(20, 6);

    discUTime.value = 3;
    expect(discUTime.value).toBe(3);
  });

  it('四件合批 mesh 全部挂到场景（石台 / 地面辉光 / 光环 / 纹盘）', () => {
    const scene = new THREE.Scene();
    createCityPortals({
      scene,
      palaces: [palace(10, 20, 0x33ccff, 0.5)],
      stone: new THREE.MeshBasicMaterial(),
    });
    /* 四件收在一个有名容器里（归因表按顶层容器分行，不命名就是四行 `(anon)`） */
    expect(scene.children).toHaveLength(1);
    const group = scene.children[0] as THREE.Group;
    expect(group.name).toBe('bww-portals');
    expect(group.children).toHaveLength(4);
  });
});

describe('传送门逐帧焦点（P5.2 第二十六片）', () => {
  function build() {
    const { portals, ringMesh, ringBase, discUTime } = createCityPortals({
      scene: new THREE.Scene(),
      palaces: [palace(10, 20, 0x33ccff, 0.5)],
      stone: new THREE.MeshBasicMaterial(),
    });
    const clockRef = { t: 0 };
    const pos = { x: 10, z: 20 };
    const focus = createPortalFocus({
      portals,
      ringMesh,
      ringBase,
      discUTime,
      playerPos: () => pos,
      time: () => clockRef.t,
    });
    return { portals, ringMesh, ringBase, discUTime, focus, pos, clockRef };
  }

  it('最近的按距离选，9 米内才打 near 标记', () => {
    const { portals, focus, pos } = build();
    pos.x = 10;
    pos.z = 20;
    focus.update(0.016);
    expect(focus.nearest()).toBe(portals[1]);
    expect(focus.nearestDist()).toBeCloseTo(0, 9);
    expect(portals[1].near).toBe(true);

    /* 往宫殿门东侧挪 8.5 米：仍在 9 米内，但不再是 0 距离 */
    pos.x = 18.5;
    focus.update(0.016);
    expect(portals[1].near).toBe(true);
    expect(focus.nearestDist()).toBeCloseTo(8.5, 9);

    /* 再挪 1 米就出圈；主门在城北，两座都不该被误标 */
    pos.x = 19.5;
    focus.update(0.016);
    expect(portals[1].near).toBe(false);
    expect(PORTAL_NEAR).toBe(9);
  });

  it('脉动写进实例矩阵，相位按门序号错开', () => {
    const { focus, ringMesh, ringBase, clockRef } = build();
    clockRef.t = 1;
    focus.update(0.25);

    const actual = new THREE.Matrix4();
    const scale = new THREE.Vector3();
    const expected = [1 + Math.sin(2) * RING_PULSE, 1 + Math.sin(3) * RING_PULSE];
    for (let i = 0; i < 2; i++) {
      ringMesh.getMatrixAt(i, actual);
      scale.setFromMatrixScale(actual);
      expect(scale.x).toBeCloseTo(expected[i], 6);
      // 与「基准矩阵 × 脉动」逐元素一致：位置不能被脉动带跑
      const want = ringBase[i].clone().scale(new THREE.Vector3().setScalar(expected[i]));
      expect(actual.elements[12]).toBeCloseTo(want.elements[12], 6);
      expect(actual.elements[13]).toBeCloseTo(want.elements[13], 6);
      expect(actual.elements[14]).toBeCloseTo(want.elements[14], 6);
    }
  });

  it('纹盘时间按倍率推进', () => {
    const { focus, discUTime } = build();
    discUTime.value = 1;
    focus.update(0.5);
    expect(discUTime.value).toBeCloseTo(1 + 0.5 * DISC_TIME_RATE, 9);
  });
});
