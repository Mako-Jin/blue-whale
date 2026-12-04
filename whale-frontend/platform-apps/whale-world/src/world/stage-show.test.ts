import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { YUEFANG_STAGE } from './yuefang-stage';
import { createStageShow, stageIntensity, type StageShowMaterials } from './stage-show';

function mats(): StageShowMaterials {
  const make = (color: number) => new THREE.MeshStandardMaterial({ color });
  return {
    wood: make(0x5d3a25),
    gold: make(0xc9a13a),
    dimColor: 0x5a3020,
    litColor: 0xffb060,
  };
}

describe('stage-show 乐坊开演', () => {
  it('距离映射：8 米内满亮，20 米外全灭', () => {
    expect(stageIntensity(0)).toBe(1);
    expect(stageIntensity(8)).toBe(1);
    expect(stageIntensity(20)).toBe(0);
    expect(stageIntensity(14)).toBeCloseTo(0.5, 5);
  });

  it('坐进看台灯亮，离开熄灭，再回来能再次触发开演', () => {
    const show = createStageShow(mats());
    const here = [YUEFANG_STAGE.x, YUEFANG_STAGE.z];
    let edges = 0;
    for (let i = 0; i < 180; i += 1) {
      if (show.update(1 / 60, here[0], here[1])) edges += 1;
    }
    expect(show.intensity()).toBeGreaterThan(0.9);
    expect(edges).toBe(1);

    for (let i = 0; i < 300; i += 1) show.update(1 / 60, 0, 0);
    expect(show.intensity()).toBeLessThan(0.1);

    let again = 0;
    for (let i = 0; i < 180; i += 1) {
      if (show.update(1 / 60, here[0], here[1])) again += 1;
    }
    expect(again).toBe(1);
  });

  it('四根灯柱几何有限，且落在看台四角', () => {
    const show = createStageShow(mats());
    show.group.updateMatrixWorld();
    const box = new THREE.Box3();
    let meshes = 0;
    show.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      meshes += 1;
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
    expect(meshes).toBe(16);
    expect(box.min.x).toBeGreaterThanOrEqual(-105);
    expect(box.max.x).toBeLessThanOrEqual(105);
    expect(box.min.y).toBeGreaterThanOrEqual(-0.05);
    expect(box.max.y).toBeLessThanOrEqual(3.2);
  });
});
