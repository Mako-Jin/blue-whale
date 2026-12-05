import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  createGateLamps,
  gateLampIntensity,
  gateNightFactor,
  type GateLampMaterials,
} from './gate-lamps';

function mats(): GateLampMaterials {
  const make = (color: number) => new THREE.MeshStandardMaterial({ color });
  return {
    stone: make(0x6b665c),
    wood: make(0x5d3a25),
    gold: make(0xc9a13a),
    dimColor: 0x2a2118,
    litColor: 0xffb45a,
  };
}

describe('gate-lamps 外城门灯', () => {
  it('亮度按距离分段：6 米内满、16 米外灭', () => {
    expect(gateLampIntensity(0)).toBe(1);
    expect(gateLampIntensity(6)).toBe(1);
    expect(gateLampIntensity(11)).toBeCloseTo(0.5, 5);
    expect(gateLampIntensity(16)).toBe(0);
    expect(gateLampIntensity(30)).toBe(0);
  });

  it('日落系数：太阳高挂全灭，落到地平线下全亮', () => {
    expect(gateNightFactor(0.5)).toBe(0);
    expect(gateNightFactor(0.12)).toBe(0);
    expect(gateNightFactor(-0.03)).toBeCloseTo(0.5, 5);
    expect(gateNightFactor(-0.18)).toBe(1);
    expect(gateNightFactor(-0.6)).toBe(1);
  });

  it('白天站在灯下也不点灯', () => {
    const lamps = createGateLamps(mats());
    const near = lamps.statics.children[0].position;
    for (let i = 0; i < 60; i += 1) lamps.update(0.1, near.x, near.z, 0);
    expect(lamps.intensity()).toBeLessThan(0.02);
  });

  it('九处各一对灯，灯头合并成一张网格', () => {
    const lamps = createGateLamps(mats());
    // 每处：2 ×（石座 + 灯杆 + 2 描金）
    expect(lamps.statics.children.length).toBe(9 * 2 * 4);
    expect(lamps.glow.children).toHaveLength(1);
  });

  it('走近入口时灯头亮起，离开后回落', () => {
    const lamps = createGateLamps(mats());
    const mesh = lamps.glow.children[0] as THREE.Mesh;
    const mat = mesh.material as THREE.MeshBasicMaterial;

    // 灯头在入口石附近；用第一个静态件的位置当作测试点
    const near = lamps.statics.children[0].position;
    for (let i = 0; i < 60; i += 1) lamps.update(0.1, near.x, near.z);
    expect(lamps.intensity()).toBeGreaterThan(0.9);
    const lit = mat.color.getHex();
    expect(lit).not.toBe(0x2a2118);

    for (let i = 0; i < 120; i += 1) lamps.update(0.1, 0, 0);
    expect(lamps.intensity()).toBeLessThan(0.1);
    expect(mat.color.getHex()).toBe(0x2a2118);
  });

  it('所有灯杆落在外城带内，且顶点有限', () => {
    const lamps = createGateLamps(mats());
    for (const child of lamps.statics.children) {
      const mesh = child as THREE.Mesh;
      const r = Math.hypot(mesh.position.x, mesh.position.z);
      expect(r).toBeGreaterThan(78);
      expect(r).toBeLessThan(106);
      const pos = mesh.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i += 1) {
        expect(Number.isFinite(pos.getX(i))).toBe(true);
        expect(Number.isFinite(pos.getY(i))).toBe(true);
        expect(Number.isFinite(pos.getZ(i))).toBe(true);
      }
    }
  });
});
