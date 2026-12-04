import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  YUEFANG_STAGE,
  createYuefangStage,
  type StageMaterials,
} from './yuefang-stage';

function mats(): StageMaterials {
  const make = (color: number) => new THREE.MeshStandardMaterial({ color });
  return {
    stone: make(0xd6cfbd),
    stoneDark: make(0x6b665c),
    wood: make(0x5d3a25),
    red: make(0x8f2f24),
    gold: make(0xc9a13a),
    roof: make(0x9c7426),
    lamp: new THREE.MeshBasicMaterial({ color: 0xff5a3c }),
  };
}

describe('createYuefangStage 乐坊戏台', () => {
  it('落位避开乐坊殿身与南向御道', () => {
    const radius = Math.hypot(YUEFANG_STAGE.x, YUEFANG_STAGE.z);
    expect(radius).toBeCloseTo(92, 1);
    // 乐坊殿身在 (47, 81.41)，戏台中心至少离开 20 米
    expect(Math.hypot(YUEFANG_STAGE.x - 47, YUEFANG_STAGE.z - 81.41)).toBeGreaterThan(20);
    // 南向御道沿 x=0，宽 13 米
    expect(Math.abs(YUEFANG_STAGE.x)).toBeGreaterThan(12);
  });

  it('台基、屋顶、灯笼、幡旗与看台齐全', () => {
    const root = createYuefangStage(mats());
    let meshes = 0;
    root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) meshes += 1;
    });
    expect(meshes).toBeGreaterThanOrEqual(30);
  });

  it('顶点有限，且不越出外城带与护城河之间的空地', () => {
    const root = createYuefangStage(mats());
    root.updateMatrixWorld();
    const box = new THREE.Box3();
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const pos = m.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i += 1) {
        expect(Number.isFinite(pos.getX(i))).toBe(true);
        expect(Number.isFinite(pos.getY(i))).toBe(true);
        expect(Number.isFinite(pos.getZ(i))).toBe(true);
      }
      m.geometry.computeBoundingBox();
      if (m.geometry.boundingBox) {
        box.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld));
      }
    });
    expect(box.min.x).toBeGreaterThanOrEqual(-100);
    expect(box.max.x).toBeLessThanOrEqual(100);
    expect(box.min.z).toBeGreaterThanOrEqual(-100);
    expect(box.max.z).toBeLessThanOrEqual(100);
    expect(box.min.y).toBeGreaterThanOrEqual(-0.05);
    expect(box.max.y).toBeLessThanOrEqual(10);
  });
});
