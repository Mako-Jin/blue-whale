import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SIDE_HALLS } from './layout';
import {
  createRoyalHallRanks,
  royalHallRank,
  type RoyalHallRankMaterials,
} from './royal-hall-rank';

function mats(): RoyalHallRankMaterials {
  const make = (color: number) => new THREE.MeshStandardMaterial({ color });
  return {
    stone: make(0xd6cfbd),
    red: make(0x8f3a2c),
    redDark: make(0x6b2a20),
    gold: make(0xc9a13a),
    roof: make(0x3c6b5a),
  };
}

function parts(group: THREE.Group): THREE.Mesh[] {
  return group.children.filter((c): c is THREE.Mesh => (c as THREE.Mesh).isMesh);
}

describe('createRoyalHallRanks 八中枢殿分级', () => {
  it('八中枢殿北四为上位、南四为下位（两角小阁不参与分级）', () => {
    const central = SIDE_HALLS.filter((hall) => !hall.nodeKey.endsWith('-pavilion'));
    expect(central).toHaveLength(8);
    const ranks = central.map((hall) => royalHallRank(hall));
    expect(ranks.filter((rank) => rank === 'upper')).toHaveLength(4);
    expect(ranks.filter((rank) => rank === 'lower')).toHaveLength(4);
    for (const hall of central) {
      expect(royalHallRank(hall)).toBe(hall.z < 0 ? 'upper' : 'lower');
    }
  });

  it('按材质合批，只在皇城墙内补等级件', () => {
    const group = createRoyalHallRanks(SIDE_HALLS, mats());
    const meshes = parts(group);
    expect(group.name).toBe('royal-hall-ranks');
    expect(meshes.length).toBeGreaterThanOrEqual(3);
    expect(meshes.length).toBeLessThanOrEqual(6);

    const box = new THREE.Box3();
    for (const mesh of meshes) {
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
    expect(box.min.x).toBeGreaterThanOrEqual(-30.5);
    expect(box.max.x).toBeLessThanOrEqual(30.5);
    expect(box.min.z).toBeGreaterThanOrEqual(-30.5);
    expect(box.max.z).toBeLessThanOrEqual(30.5);
    expect(box.min.y).toBeGreaterThanOrEqual(-0.2);
  });

  it('低画质档只保留月台与腰檐大形', () => {
    const full = parts(createRoyalHallRanks(SIDE_HALLS, mats(), { detail: true }));
    const low = parts(createRoyalHallRanks(SIDE_HALLS, mats(), { detail: false }));
    expect(low.length).toBeLessThan(full.length);
    expect(low.length).toBeGreaterThanOrEqual(2);
  });

  it('下位殿不补等级件：只传南四殿时组为空', () => {
    const lower = SIDE_HALLS.filter((hall) => royalHallRank(hall) === 'lower');
    const group = createRoyalHallRanks(lower, mats());
    expect(parts(group)).toHaveLength(0);
  });
});
