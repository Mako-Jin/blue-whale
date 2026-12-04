import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CITY_GEOMETRY } from './layout';
import { MOAT, createMoat, inMoatBand, moatCarve, type MoatMaterials } from './moat';

function mats(): MoatMaterials {
  const make = (color: number) => new THREE.MeshStandardMaterial({ color });
  return {
    water: new THREE.MeshStandardMaterial({ color: 0x2f5a66, transparent: true, opacity: 0.74 }),
    ashlar: make(0xb9b09b),
    stone: make(0xd6cfbd),
    stoneDark: make(0x6f695f),
    gold: make(0xc9a13a),
    lamp: new THREE.MeshBasicMaterial({ color: 0xff5a3c }),
  };
}

describe('moat 护城河', () => {
  it('水带落在外墙外皮之外，城内与河外都不算', () => {
    const face = CITY_GEOMETRY.outerWall + CITY_GEOMETRY.wallThickness.outer;
    expect(MOAT.innerBank).toBeGreaterThan(face);
    expect(inMoatBand(0, 123)).toBe(true);
    expect(inMoatBand(123, 0)).toBe(true);
    expect(inMoatBand(80, 80)).toBe(false);
    expect(inMoatBand(0, 140)).toBe(false);
  });

  it('地形开槽：城内、河外为 0，河心切到设计深度', () => {
    expect(moatCarve(0, 100)).toBe(0);
    expect(moatCarve(0, 140)).toBe(0);
    expect(moatCarve(0, 123)).toBeCloseTo(MOAT.bedDepth, 3);
    // 岸坡是渐变的，不能一刀切出直角
    expect(moatCarve(0, 116.6)).toBeGreaterThan(0);
    expect(moatCarve(0, 116.6)).toBeLessThan(MOAT.bedDepth * 0.2);
  });

  it('水面、驳岸与四座桥几何有限，且不外扩到 132 米之外', () => {
    const { water, statics } = createMoat(mats());
    const waterPos = water.geometry.getAttribute('position');
    for (let i = 0; i < waterPos.count; i += 1) {
      expect(Number.isFinite(waterPos.getX(i))).toBe(true);
      expect(Math.abs(waterPos.getX(i))).toBeLessThanOrEqual(MOAT.outerBank + 1);
    }
    expect(water.position.y).toBeCloseTo(MOAT.waterY, 5);

    const box = new THREE.Box3();
    let meshes = 0;
    statics.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      meshes += 1;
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
    expect(meshes).toBeGreaterThan(60);
    expect(box.min.x).toBeGreaterThanOrEqual(-132);
    expect(box.max.x).toBeLessThanOrEqual(132);
    expect(box.max.z).toBeLessThanOrEqual(132);
    expect(box.min.y).toBeGreaterThanOrEqual(-3.2);
  });
});
