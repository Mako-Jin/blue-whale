import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createDistrictLanes, type DistrictLaneMaterials } from './district-lane';

const SPEC = { halfW: 13, halfD: 11 };

function mats(): DistrictLaneMaterials {
  const make = (color: number) => new THREE.MeshStandardMaterial({ color });
  return {
    stone: make(0xd6cfbd),
    stoneDark: make(0x8f8a7e),
    wood: make(0x6b4a2f),
    roof: make(0x3a3b40),
  };
}

function parts(group: THREE.Group): THREE.Mesh[] {
  return group.children.filter((c): c is THREE.Mesh => (c as THREE.Mesh).isMesh);
}

describe('createDistrictLanes 坊内街巷与厢房', () => {
  it('按材质合批为四组：巷道 / 厢房墙身 / 木作 / 屋面', () => {
    const group = createDistrictLanes(mats(), SPEC);
    expect(group.name).toBe('district-lanes');
    expect(parts(group)).toHaveLength(4);
  });

  it('全部几何压在坊墙内，且正房与厢房之间留出可走支巷', () => {
    const group = createDistrictLanes(mats(), SPEC);
    const box = new THREE.Box3();
    for (const mesh of parts(group)) {
      const pos = mesh.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i += 1) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        expect(Number.isFinite(x)).toBe(true);
        expect(Math.abs(x)).toBeLessThanOrEqual(12.7 + 1e-6);
        expect(Math.abs(z)).toBeLessThanOrEqual(10.4 + 1e-6);
        // 支巷带（正房台基外缘 8.55 → 厢房内缘 10.4）里不得出现高于地面的体块
        if (y > 0.4 && Math.abs(x) > 8.56 && Math.abs(x) < 10.29) {
          throw new Error(`支巷被体块占用: x=${x}, y=${y}, z=${z}`);
        }
      }
      mesh.geometry.computeBoundingBox();
      if (mesh.geometry.boundingBox) box.union(mesh.geometry.boundingBox);
    }
    expect(box.min.x).toBeCloseTo(-box.max.x, 6);
    expect(box.max.y).toBeLessThanOrEqual(3.1);
  });

  it('低画质档跳过门窗与门阶，只留巷道与厢房体块', () => {
    const full = parts(createDistrictLanes(mats(), SPEC, { detail: true }));
    const low = parts(createDistrictLanes(mats(), SPEC, { detail: false }));
    expect(low.length).toBeLessThan(full.length);
    expect(low.length).toBe(3);
  });
});
