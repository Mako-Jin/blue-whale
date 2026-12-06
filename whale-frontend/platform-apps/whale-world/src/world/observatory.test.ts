import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { PALACES } from './layout';
import {
  OBSERVATORY_LAYOUT,
  createObservatory,
  observatoryPose,
  starDistanceFactor,
  starVisibility,
  type ObservatoryMaterials,
} from './observatory';

function mats(): ObservatoryMaterials {
  const make = (color: number) => new THREE.MeshStandardMaterial({ color });
  return {
    stone: make(0x9a9284),
    stoneDark: make(0x6f695f),
    wood: make(0x5d3a25),
    gold: make(0xc9a13a),
  };
}

describe('observatory 露天星象台', () => {
  it('落在观星台 +z 侧、外城带内，且避开接驳路与入口石', () => {
    const pose = observatoryPose();
    const palace = PALACES.find((item) => item.nodeKey === 'guanxing-stage');
    expect(palace).toBeDefined();

    const r = Math.hypot(pose.x, pose.z);
    expect(r).toBeGreaterThan(78);
    expect(r).toBeLessThan(106);

    // +z 侧：与浑天仪、屏风所在的 -z 侧相反
    expect(pose.z).toBeGreaterThan(0);
    // 接驳路沿 z≈0 铺 3.2 米宽；台身半宽 2.3 米，中心至少要退到 4 米外
    expect(pose.z - OBSERVATORY_LAYOUT.half).toBeGreaterThan(4);

    const portal = palace!.portal;
    const offset = Math.hypot(pose.x - portal.x, pose.z - portal.z);
    expect(offset).toBeGreaterThan(8);
    expect(offset).toBeLessThan(11);
  });

  it('石台、三面栏杆、三级踏跺、星图石案与灯柱都齐全', () => {
    const observatory = createObservatory(mats());
    // 台身 + 台面压边
    // 栏杆：2 侧 × (3 柱 + 2 枋) + 后侧 (3 柱 + 2 枋)
    // 踏跺 3 + 石案 5（墩/面/两圈/北极星）+ 灯柱 2 × (柱 + 顶)
    expect(observatory.statics.children).toHaveLength(2 + 2 * (3 + 2) + (3 + 2) + 3 + 5 + 2 * 2);
  });

  it('星点数量可调，位置都在台上方的半球里', () => {
    const observatory = createObservatory(mats(), { starCount: 64 });
    expect(observatory.starCount()).toBe(64);

    const points = observatory.dynamic.getObjectByName('observatory-stars') as THREE.Points;
    expect(points).toBeDefined();
    const attr = points.geometry.getAttribute('position');
    expect(attr.count).toBe(64);
    for (let i = 0; i < attr.count; i += 1) {
      const x = attr.getX(i);
      const y = attr.getY(i);
      const z = attr.getZ(i);
      expect(Number.isFinite(x)).toBe(true);
      expect(Number.isFinite(y)).toBe(true);
      expect(Number.isFinite(z)).toBe(true);
      // 球心 2.4 米、半径 4.6 米、仰角 ≥0.22：最低一颗也在 3.3 米以上
      expect(y).toBeGreaterThan(3.3);
      expect(Math.hypot(x, z)).toBeLessThanOrEqual(OBSERVATORY_LAYOUT.starRadius);
    }
  });

  it('距离与夜色共同决定星点可见度', () => {
    expect(starDistanceFactor(0)).toBe(1);
    expect(starDistanceFactor(14)).toBe(1);
    expect(starDistanceFactor(22)).toBeCloseTo(0.5, 5);
    expect(starDistanceFactor(30)).toBe(0);
    expect(starVisibility(1, 5)).toBe(1);
    expect(starVisibility(0, 5)).toBe(0);
    expect(starVisibility(0.5, 5)).toBeCloseTo(0.5, 5);
    // 夜色与距离各自成立，乘法叠加
    expect(starVisibility(0.5, 22)).toBeCloseTo(0.25, 5);
  });

  it('入夜走近星点渐亮并缓转，白天或走远熄灭', () => {
    const observatory = createObservatory(mats(), { starCount: 48 });
    const pose = observatoryPose();
    const points = observatory.dynamic.getObjectByName('observatory-stars') as THREE.Points;
    const mat = points.material as THREE.PointsMaterial;
    const sky = observatory.dynamic.getObjectByName('observatory-sky') as THREE.Group;

    for (let i = 0; i < 90; i += 1) observatory.update(0.1, pose.x, pose.z, 1);
    expect(observatory.intensity()).toBeGreaterThan(0.9);
    expect(points.visible).toBe(true);
    expect(mat.opacity).toBeGreaterThan(0.8);
    const spin = sky.rotation.y;
    expect(spin).toBeGreaterThan(0);

    // 白天：即使站在台上也不显星
    for (let i = 0; i < 120; i += 1) observatory.update(0.1, pose.x, pose.z, 0);
    expect(observatory.intensity()).toBeLessThan(0.02);
    expect(points.visible).toBe(false);
    expect(sky.rotation.y).not.toBe(spin);
  });

  it('星象显亮只提示一次，走远再回来可再次触发', () => {
    const observatory = createObservatory(mats());
    const pose = observatoryPose();
    let shown = 0;
    for (let i = 0; i < 90; i += 1) {
      if (observatory.update(0.1, pose.x, pose.z, 1)) shown += 1;
    }
    expect(shown).toBe(1);

    for (let i = 0; i < 200; i += 1) {
      if (observatory.update(0.1, 0, 0, 1)) shown += 1;
    }
    expect(shown).toBe(1);

    for (let i = 0; i < 90; i += 1) {
      if (observatory.update(0.1, pose.x, pose.z, 1)) shown += 1;
    }
    expect(shown).toBe(2);
  });

  it('静态件顶点有限', () => {
    const observatory = createObservatory(mats());
    for (const child of observatory.statics.children) {
      const mesh = child as THREE.Mesh;
      const pos = mesh.geometry.getAttribute('position');
      expect(pos.count).toBeGreaterThan(0);
      for (let i = 0; i < pos.count; i += 1) {
        expect(Number.isFinite(pos.getX(i))).toBe(true);
        expect(Number.isFinite(pos.getY(i))).toBe(true);
        expect(Number.isFinite(pos.getZ(i))).toBe(true);
      }
    }
  });
});
