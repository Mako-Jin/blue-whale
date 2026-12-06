import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  LANTERN_FAIR_LAYOUT,
  createLanternFair,
  lanternFairSpots,
  lanternGlow,
  type LanternFairMaterials,
} from './lantern-fair';

function mats(): LanternFairMaterials {
  return {
    stoneDark: new THREE.MeshStandardMaterial({ color: 0x6f695f }),
    wood: new THREE.MeshStandardMaterial({ color: 0x3f2a1c }),
  };
}

describe('lantern-fair 南御道灯会', () => {
  it('戌时起灯、亥时末收灯，其余时辰不亮', () => {
    expect(lanternGlow(12)).toBe(0);
    expect(lanternGlow(17.99)).toBe(0);
    expect(lanternGlow(LANTERN_FAIR_LAYOUT.from)).toBe(1);
    expect(lanternGlow(20.5)).toBe(1);
    expect(lanternGlow(22.99)).toBe(1);
    expect(lanternGlow(23)).toBe(0);
    expect(lanternGlow(3)).toBe(0);
  });

  it('两排十根灯杆沿南御道排开，落在外城且不压中线', () => {
    const spots = lanternFairSpots();
    expect(spots).toHaveLength(10);
    const zs = [...new Set(spots.map((spot) => spot.z))].sort((a, b) => a - b);
    expect(zs).toEqual([-100, -90.5, -81, -71.5, -62]);
    for (const spot of spots) {
      expect(Math.abs(spot.x)).toBeCloseTo(LANTERN_FAIR_LAYOUT.x, 5);
      expect(Math.abs(spot.x)).toBeGreaterThan(5.8);
      const radius = Math.hypot(spot.x, spot.z);
      // 内城墙 58 米之外，外城墙 110 米之内
      expect(radius).toBeGreaterThan(60);
      expect(radius).toBeLessThan(106);
    }
  });

  it('静态件与灯罩分组，顶点有限且高过人头', () => {
    const fair = createLanternFair(mats());
    // 10 根杆 ×（灯杆 + 石座 + 横臂）
    expect(fair.statics.children).toHaveLength(30);
    // 灯罩 + 金顶 + 两盏路灯
    expect(fair.glow.children).toHaveLength(4);

    for (const child of fair.statics.children) {
      const mesh = child as THREE.Mesh;
      expect(Math.abs(mesh.position.x)).toBeGreaterThan(5.8);
      expect(mesh.position.z).toBeLessThanOrEqual(-62);
      expect(mesh.position.z).toBeGreaterThanOrEqual(-100);
      expect(mesh.position.y).toBeGreaterThan(0);
      expect(mesh.position.y).toBeLessThan(LANTERN_FAIR_LAYOUT.poleHeight + 0.1);
      const pos = mesh.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i += 1) {
        expect(Number.isFinite(pos.getX(i))).toBe(true);
        expect(Number.isFinite(pos.getY(i))).toBe(true);
        expect(Number.isFinite(pos.getZ(i))).toBe(true);
      }
    }
  });

  it('setTime 返回灯会开关状态，白天不亮、夜里亮', () => {
    const fair = createLanternFair(mats());
    try {
      expect(fair.setTime(12 / 24)).toBe(false);
      expect(fair.setTime(20 / 24)).toBe(true);
      expect(fair.setTime(23 / 24)).toBe(false);
    } finally {
      fair.dispose();
    }
  });
});
