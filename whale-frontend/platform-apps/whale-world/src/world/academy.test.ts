import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { PALACES } from './layout';
import {
  ACADEMY_LAYOUT,
  academyPose,
  academyReadingSpot,
  createAcademy,
  type AcademyMaterials,
} from './academy';

function mats(): AcademyMaterials {
  const make = (color: number) => new THREE.MeshStandardMaterial({ color });
  return {
    stone: make(0xd6cfbd),
    stoneDark: make(0x6f695f),
    wood: make(0x5d3a25),
    woodDark: make(0x3f2a1c),
    gold: make(0xc9a13a),
  };
}

describe('academy 学园前庭', () => {
  it('落在智囊院与文库之间，不与两殿地块重叠', () => {
    const pose = academyPose();
    const r = Math.hypot(pose.x, pose.z);
    expect(r).toBeGreaterThan(90);
    expect(r).toBeLessThan(106);

    const zhinang = PALACES.find((item) => item.nodeKey === 'zhinang-stage');
    const wenku = PALACES.find((item) => item.nodeKey === 'wenku-stage');
    expect(zhinang).toBeDefined();
    expect(wenku).toBeDefined();
    for (const hall of [zhinang!, wenku!]) {
      const dist = Math.hypot(pose.x - hall.x, pose.z - hall.z);
      expect(dist).toBeGreaterThan(20);
      expect(dist).toBeLessThan(32);
    }
  });

  it('阅读案在学园前缘、朝向城心，落在阅读半径内', () => {
    const pose = academyPose();
    const spot = academyReadingSpot();
    const offset = Math.hypot(spot.x - pose.x, spot.z - pose.z);
    expect(offset).toBeCloseTo(ACADEMY_LAYOUT.readingZ, 5);
    expect(spot.radius).toBe(ACADEMY_LAYOUT.readingRadius);
    // 前缘 = 离城心更近
    expect(Math.hypot(spot.x, spot.z)).toBeLessThan(Math.hypot(pose.x, pose.z));
    expect(Math.hypot(spot.x, spot.z)).toBeGreaterThan(85);
  });

  it('讲席、书库、石碑、阅读案与蒲团都齐全', () => {
    const academy = createAcademy(mats());
    expect(academy.statics.name).toBe('academy');
    // 铺地 5 + 讲台与讲案 7 + 三块屏板 6 + 九只蒲团 9 + 书格 17 + 石碑 3 + 阅读案 8
    expect(academy.statics.children).toHaveLength(5 + 7 + 6 + 9 + 17 + 3 + 8);
  });

  it('所有件落在学园地块内，且顶点有限', () => {
    const academy = createAcademy(mats());
    for (const child of academy.statics.children) {
      const mesh = child as THREE.Mesh;
      expect(Math.abs(mesh.position.x)).toBeLessThanOrEqual(ACADEMY_LAYOUT.halfW + 0.2);
      expect(Math.abs(mesh.position.z)).toBeLessThanOrEqual(ACADEMY_LAYOUT.halfD + 0.2);
      expect(mesh.position.y).toBeGreaterThanOrEqual(0);
      expect(mesh.position.y).toBeLessThan(3);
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
