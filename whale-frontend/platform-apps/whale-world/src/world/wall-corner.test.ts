import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CITY_GEOMETRY } from './layout';
import { createWallDecor, type WallDecorMaterials } from './wall-corner';

function mats(): WallDecorMaterials {
  const make = (color: number) => new THREE.MeshStandardMaterial({ color });
  return {
    ashlar: make(0xb9b09b),
    wallDark: make(0x6f695f),
    red: make(0x8f3a2c),
    gold: make(0xc9a13a),
    roof: make(0x9c7426),
  };
}

describe('createWallDecor 角楼与马面', () => {
  it('四座角楼 + 八座马面，构件数量完整', () => {
    const group = createWallDecor(mats());
    let meshes = 0;
    group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) meshes += 1;
    });
    expect(meshes).toBeGreaterThanOrEqual(100);
  });

  it('几何顶点有限，且贴住外墙、不越过护城河内岸', () => {
    const group = createWallDecor(mats());
    const box = new THREE.Box3();
    group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const pos = m.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i += 1) {
        expect(Number.isFinite(pos.getX(i))).toBe(true);
        expect(Number.isFinite(pos.getY(i))).toBe(true);
        expect(Number.isFinite(pos.getZ(i))).toBe(true);
      }
      m.updateMatrixWorld();
      m.geometry.computeBoundingBox();
      if (m.geometry.boundingBox) {
        box.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld));
      }
    });
    const limit = CITY_GEOMETRY.outerWall + 7;
    expect(box.min.x).toBeGreaterThanOrEqual(-limit);
    expect(box.max.x).toBeLessThanOrEqual(limit);
    expect(box.min.z).toBeGreaterThanOrEqual(-limit);
    expect(box.max.z).toBeLessThanOrEqual(limit);
    expect(box.min.y).toBeGreaterThanOrEqual(-0.05);
    expect(box.max.y).toBeLessThanOrEqual(19.5);
  });
});
