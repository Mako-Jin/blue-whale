import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DISTRICTS } from './layout';
import {
  createRingMarket,
  marketGapAngles,
  type MarketMaterials,
} from './ring-market';

function mats(): MarketMaterials {
  const make = (color: number) => new THREE.MeshStandardMaterial({ color });
  return {
    wood: make(0x5d3a25),
    red: make(0x8f2f24),
    gold: make(0xc9a13a),
    lamp: new THREE.MeshBasicMaterial({ color: 0xff5a3c }),
    stoneDark: make(0x6b665c),
  };
}

describe('createRingMarket 环城市集', () => {
  it('十二坊之间留下八个空档，四个正方位让给御道', () => {
    expect(DISTRICTS).toHaveLength(12);
    const gaps = marketGapAngles();
    expect(gaps).toHaveLength(8);
    for (const mid of gaps) {
      expect(Math.abs(Math.sin(2 * mid))).toBeGreaterThan(0.5);
    }
  });

  it('每个空档内外各一只摊位', () => {
    const group = createRingMarket(mats());
    expect(group.children).toHaveLength(16);
  });

  it('摊位顶点有限，且落在环路内外缘（不越出 88 米）', () => {
    const group = createRingMarket(mats());
    const box = new THREE.Box3();
    for (const stall of group.children) {
      let meshes = 0;
      stall.updateMatrixWorld();
      stall.traverse((o) => {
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
      expect(meshes).toBeGreaterThanOrEqual(12);
    }
    expect(box.min.x).toBeGreaterThanOrEqual(-88);
    expect(box.max.x).toBeLessThanOrEqual(88);
    expect(box.min.z).toBeGreaterThanOrEqual(-88);
    expect(box.max.z).toBeLessThanOrEqual(88);
    expect(box.min.y).toBeGreaterThanOrEqual(-0.05);
  });
});
