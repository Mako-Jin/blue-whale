import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DISTRICTS, PALACES } from './layout';
import { createOuterPaths, type OuterPathMaterials } from './outer-paths';

function mats(): OuterPathMaterials {
  const make = (color: number) => new THREE.MeshStandardMaterial({ color });
  return {
    stone: make(0xd6cfbd),
    stoneDark: make(0x6b665c),
    wood: make(0x5d3a25),
    gold: make(0xc9a13a),
  };
}

describe('createOuterPaths 外城接驳路', () => {
  it('九处外城各有一条路与一块指路牌', () => {
    const group = createOuterPaths(mats());
    const inner = new Set(DISTRICTS.map((d) => d.nodeKey));
    const outer = PALACES.filter((p) => !inner.has(p.nodeKey));
    expect(outer).toHaveLength(9);
    // 每处至少 3 块石板 + 2 条牙石 + 4 件指路牌
    expect(group.children.length).toBeGreaterThanOrEqual(outer.length * 9);
  });

  it('注入牌面后每处多一块可读牌', () => {
    const plain = createOuterPaths(mats());
    const sign = new THREE.MeshBasicMaterial({ color: 0x221a15 });
    const withPlaque = createOuterPaths(mats(), { plaque: () => sign });
    expect(withPlaque.children.length).toBe(plain.children.length + 9);
    const plaques = withPlaque.children.filter((c) => (c as THREE.Mesh).material === sign);
    expect(plaques).toHaveLength(9);
  });

  it('所有构件落在环路外缘与外墙之间，且顶点有限', () => {
    const group = createOuterPaths(mats());
    for (const child of group.children) {
      const mesh = child as THREE.Mesh;
      const r = Math.hypot(mesh.position.x, mesh.position.z);
      expect(r).toBeGreaterThan(78);
      expect(r).toBeLessThan(106);

      const pos = mesh.geometry.getAttribute('position');
      expect(pos.count).toBeGreaterThan(0);
      for (let i = 0; i < pos.count; i += 1) {
        expect(Number.isFinite(pos.getX(i))).toBe(true);
        expect(Number.isFinite(pos.getY(i))).toBe(true);
        expect(Number.isFinite(pos.getZ(i))).toBe(true);
      }
    }
  });
});
