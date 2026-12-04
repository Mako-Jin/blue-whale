import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createDistrictDecor, type DistrictDecorMaterials } from './district-decor';

function mats(): DistrictDecorMaterials {
  const make = (color: number) => new THREE.MeshStandardMaterial({ color });
  return {
    stone: make(0xd6cfbd),
    stoneDark: make(0x6b665c),
    wood: make(0x5d3a25),
    red: make(0x8f2f24),
    gold: make(0xc9a13a),
    lamp: new THREE.MeshBasicMaterial({ color: 0xff5a3c }),
  };
}

const SPEC = { halfW: 13, halfD: 11, gateHalf: 3.6 };

describe('createDistrictDecor 坊门氛围件', () => {
  it('每坊补齐门墩、门阶、灯笼、拴马桩、旗幡与挂铃', () => {
    const group = createDistrictDecor(mats(), SPEC);
    expect(group.children.length).toBeGreaterThanOrEqual(20);
  });

  it('所有顶点有限，且落在坊门附近的合理范围内', () => {
    const group = createDistrictDecor(mats(), SPEC);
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
    expect(box.max.z).toBeLessThanOrEqual(SPEC.halfD + 2);
    expect(box.min.y).toBeGreaterThanOrEqual(-0.05);
  });
});
