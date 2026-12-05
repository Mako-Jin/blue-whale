import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createRoyalAxis, type RoyalAxisMaterials } from './royal-axis';

function mats(): RoyalAxisMaterials {
  const make = (color: number) => new THREE.MeshStandardMaterial({ color });
  return {
    stone: make(0xd6cfbd),
    ashlar: make(0xb9b09b),
    red: make(0x8f3a2c),
    redDark: make(0x6b2a20),
    gold: make(0xc9a13a),
    wood: make(0x5d3a25),
    roof: make(0x9c7426),
    water: make(0x2f5a66),
    lamp: new THREE.MeshBasicMaterial({ color: 0xff5a3c }),
    leaf: make(0x3f6b45),
  };
}

function parts(group: THREE.Group): THREE.Mesh[] {
  return group.children.filter((c): c is THREE.Mesh => (c as THREE.Mesh).isMesh);
}

describe('createRoyalAxis 皇城中轴', () => {
  it('按材质合批：常驻 6–10 个 mesh，不逐件建 mesh', () => {
    const group = createRoyalAxis(mats());
    const meshes = parts(group);
    expect(meshes.length).toBeGreaterThanOrEqual(6);
    expect(meshes.length).toBeLessThanOrEqual(10);
    expect(group.name).toBe('royal-axis');
  });

  it('所有顶点有限，且整组落在皇城墙内（|x|、|z| ≤ 30.5）', () => {
    const group = createRoyalAxis(mats());
    const box = new THREE.Box3();
    for (const mesh of parts(group)) {
      const pos = mesh.geometry.getAttribute('position');
      expect(pos.count).toBeGreaterThan(0);
      for (let i = 0; i < pos.count; i += 1) {
        expect(Number.isFinite(pos.getX(i))).toBe(true);
        expect(Number.isFinite(pos.getY(i))).toBe(true);
        expect(Number.isFinite(pos.getZ(i))).toBe(true);
      }
      mesh.geometry.computeBoundingBox();
      if (mesh.geometry.boundingBox) box.union(mesh.geometry.boundingBox);
    }
    expect(box.min.x).toBeGreaterThanOrEqual(-30.5);
    expect(box.max.x).toBeLessThanOrEqual(30.5);
    expect(box.min.z).toBeGreaterThanOrEqual(-30.5);
    expect(box.max.z).toBeLessThanOrEqual(30.5);
    expect(box.min.y).toBeGreaterThanOrEqual(-0.2);
  });

  it('低画质 detail:false 关闭小件，但御道 / 桥 / 廊庑 / 牌楼仍在', () => {
    const m = mats();
    const full = createRoyalAxis(m, { detail: true });
    const low = createRoyalAxis(m, { detail: false });
    const lowMats = new Set(parts(low).map((mesh) => mesh.material as THREE.Material));
    expect(parts(low).length).toBeLessThan(parts(full).length);
    // 灯笼只在 detail 档出现
    expect(lowMats.has(m.lamp)).toBe(false);
    expect(parts(low).length).toBeGreaterThanOrEqual(4);
  });
});
