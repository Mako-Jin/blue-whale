import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createInteriorCourt, type InteriorCourtMaterials } from './interior-court';

function mats(): InteriorCourtMaterials {
  const make = (color: number) => new THREE.MeshStandardMaterial({ color });
  return {
    stone: make(0xb9b09b),
    wall: make(0x8f3a2c),
    roof: make(0x9c7426),
    wood: make(0x76291f),
  };
}

function parts(group: THREE.Group): THREE.Mesh[] {
  return group.children.filter((c): c is THREE.Mesh => (c as THREE.Mesh).isMesh);
}

describe('createInteriorCourt 殿外庭院', () => {
  it('按材质合批：铺地 / 院墙 / 檐口 / 木作四组', () => {
    const group = createInteriorCourt(mats(), { doorZ: 7 });
    expect(group.name).toBe('bww-interior-court');
    expect(parts(group)).toHaveLength(4);
  });

  it('门槛到对面廊庑之间有连续铺地，顶点有限且不悬空', () => {
    const group = createInteriorCourt(mats(), { doorZ: 7 });
    const box = new THREE.Box3();
    for (const mesh of parts(group)) {
      const pos = mesh.geometry.getAttribute('position');
      expect(pos.count).toBeGreaterThan(0);
      for (let i = 0; i < pos.count; i += 1) {
        expect(Number.isFinite(pos.getX(i))).toBe(true);
        expect(Number.isFinite(pos.getY(i))).toBe(true);
        expect(Number.isFinite(pos.getZ(i))).toBe(true);
      }
      mesh.geometry.computeBoundingBox();
      if (mesh.geometry.boundingBox) box.union(mesh.geometry.boundingBox);
    }
    // 铺地从门槛（z=7）开始，对面廊庑收在幕布之前
    expect(box.min.z).toBeGreaterThanOrEqual(6.5);
    expect(box.max.z).toBeLessThanOrEqual(27);
    expect(box.min.x).toBeGreaterThanOrEqual(-20);
    expect(box.max.x).toBeLessThanOrEqual(20);
    expect(box.min.y).toBeGreaterThanOrEqual(-0.25);
    expect(box.max.y).toBeLessThanOrEqual(5);
  });

  it('低画质档跳过廊柱与门板，只留院墙 / 檐口 / 铺地', () => {
    const full = parts(createInteriorCourt(mats(), { doorZ: 7, detail: true }));
    const low = parts(createInteriorCourt(mats(), { doorZ: 7, detail: false }));
    expect(low.length).toBeLessThan(full.length);
    expect(low.length).toBe(3);
  });
});
