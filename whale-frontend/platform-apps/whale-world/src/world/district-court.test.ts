import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createDistrictCourt, type DistrictCourtMaterials } from './district-court';

function mats(): DistrictCourtMaterials {
  const make = (color: number) => new THREE.MeshStandardMaterial({ color });
  return {
    stone: make(0xd6cfbd),
    stoneDark: make(0x6b665c),
    wood: make(0x5d3a25),
    leaf: make(0x3f6b45),
  };
}

const SPEC = { halfW: 13, halfD: 11, gateHalf: 4.5 };

describe('createDistrictCourt 坊内前庭', () => {
  it('铺三块甬路、两条牙石、两棵石槽小树', () => {
    const group = createDistrictCourt(mats(), SPEC);
    // 3 甬路 + 2 牙石 + 2 ×（石槽 + 盆土 + 树干 + 2 树冠）
    expect(group.children).toHaveLength(3 + 2 + 2 * 5);
  });

  it('所有构件落在坊域内，且顶点有限', () => {
    const group = createDistrictCourt(mats(), SPEC);
    const box = new THREE.Box3();
    for (const child of group.children) {
      const mesh = child as THREE.Mesh;
      const pos = mesh.geometry.getAttribute('position');
      expect(pos.count).toBeGreaterThan(0);
      for (let i = 0; i < pos.count; i += 1) {
        expect(Number.isFinite(pos.getX(i))).toBe(true);
        expect(Number.isFinite(pos.getY(i))).toBe(true);
        expect(Number.isFinite(pos.getZ(i))).toBe(true);
      }
      mesh.updateMatrixWorld();
      mesh.geometry.computeBoundingBox();
      if (mesh.geometry.boundingBox) {
        box.union(mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld));
      }
    }
    expect(box.min.x).toBeGreaterThanOrEqual(-SPEC.halfW);
    expect(box.max.x).toBeLessThanOrEqual(SPEC.halfW);
    expect(box.min.z).toBeGreaterThanOrEqual(-SPEC.halfD);
    expect(box.max.z).toBeLessThanOrEqual(SPEC.halfD);
    expect(box.min.y).toBeGreaterThanOrEqual(-0.02);
  });
});
