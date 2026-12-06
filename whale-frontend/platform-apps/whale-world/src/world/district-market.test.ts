import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createDistrictMarket, type DistrictMarketMaterials } from './district-market';

const SPEC = { halfW: 13, halfD: 11, gateHalf: 4.5 };

function mats(): DistrictMarketMaterials {
  const make = (color: number) => new THREE.MeshStandardMaterial({ color });
  return {
    stone: make(0xd6cfbd),
    stoneDark: make(0x6b665c),
    wood: make(0x5d3a25),
    woodDark: make(0x3f2a1c),
    red: make(0x8f2f24),
    gold: make(0xc9a13a),
    lamp: new THREE.MeshBasicMaterial({ color: 0xff5a3c }),
  };
}

function parts(group: THREE.Group): THREE.Mesh[] {
  return group.children.filter((child): child is THREE.Mesh => (child as THREE.Mesh).isMesh);
}

/** 把每个 mesh 的几何烘到世界坐标后逐顶点回调 */
function forEachWorldVertex(group: THREE.Group, visit: (x: number, y: number, z: number) => void) {
  group.updateMatrixWorld(true);
  for (const mesh of parts(group)) {
    const pos = mesh.geometry.getAttribute('position');
    expect(pos.count).toBeGreaterThan(0);
    for (let i = 0; i < pos.count; i += 1) {
      const v = new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(
        mesh.matrixWorld,
      );
      visit(v.x, v.y, v.z);
    }
  }
}

describe('createDistrictMarket 坊市氛围件', () => {
  it('每坊补齐牌坊、摊棚、幌子、灯笼与拴马桩', () => {
    const group = createDistrictMarket(mats(), SPEC);
    expect(group.name).toBe('district-market');
    expect(parts(group).length).toBeGreaterThanOrEqual(45);
  });

  it('全部几何有限并压在坊域内，且不占用主甬路与支巷', () => {
    const group = createDistrictMarket(mats(), SPEC);
    const box = new THREE.Box3();
    forEachWorldVertex(group, (x, y, z) => {
      expect(Number.isFinite(x)).toBe(true);
      expect(Number.isFinite(y)).toBe(true);
      expect(Number.isFinite(z)).toBe(true);
      expect(Math.abs(x)).toBeLessThanOrEqual(SPEC.halfW);
      expect(Math.abs(z)).toBeLessThanOrEqual(SPEC.halfD);
      // 主甬路半宽 3.7：2.6 米以下的实体必须退到甬路之外
      if (y > 0.3 && y < 2.6 && Math.abs(x) < 3.7) {
        throw new Error(`主甬路被体块占用: x=${x}, y=${y}, z=${z}`);
      }
      // 支巷带（正房台基外缘 8.55 → 厢房内缘 10.4）留给 P2.3/P2.7
      if (y > 0.4 && Math.abs(x) > 8.56 && Math.abs(x) < 10.29) {
        throw new Error(`支巷被体块占用: x=${x}, y=${y}, z=${z}`);
      }
      box.expandByPoint(new THREE.Vector3(x, y, z));
    });
    expect(box.min.x).toBeCloseTo(-box.max.x, 6);
    expect(box.max.y).toBeLessThanOrEqual(5.5);
    expect(box.min.y).toBeGreaterThanOrEqual(-0.05);
  });

  it('十二坊 variant 只错开摊货与幌子，不改变件数', () => {
    const counts = new Set<number>();
    for (let i = 0; i < 12; i += 1) {
      counts.add(parts(createDistrictMarket(mats(), { ...SPEC, variant: i })).length);
    }
    expect(counts.size).toBe(1);
  });
});
