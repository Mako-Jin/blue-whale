import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { collide } from './collision';
import { PALACES } from './layout';
import {
  TEA_HOUSE,
  TEA_HOUSE_LAYOUT,
  createTeaHouse,
  heightAt,
  teaSpot,
  type TeaHouseMaterials,
} from './tea-house';

function mats(): TeaHouseMaterials {
  const make = (color: number) => new THREE.MeshStandardMaterial({ color });
  return {
    stone: make(0xd6cfbd),
    stoneDark: make(0x6f695f),
    wood: make(0x5d3a25),
    woodDark: make(0x3f2a1c),
    red: make(0x8a3a2e),
    gold: make(0xc9a13a),
    roof: make(0x2f6b5f),
    lamp: make(0xffb45a),
  };
}

/** 茶楼局部坐标 → 世界坐标（与模块内同一公式） */
function toWorld(lx: number, lz: number): { x: number; z: number } {
  const cos = Math.cos(TEA_HOUSE.yaw);
  const sin = Math.sin(TEA_HOUSE.yaw);
  return {
    x: TEA_HOUSE.x + lx * cos + lz * sin,
    z: TEA_HOUSE.z - lx * sin + lz * cos,
  };
}

describe('tea-house 外城茶楼', () => {
  it('落在清议堂与邮驿之间的外城空档，避开正轴与两座殿', () => {
    const radius = Math.hypot(TEA_HOUSE.x, TEA_HOUSE.z);
    expect(radius).toBeGreaterThan(70);
    expect(radius).toBeLessThan(106);
    // 南门御道沿 x=0，茶楼不能压在主轴上（灯会段也在 x=±6.4）
    expect(Math.abs(TEA_HOUSE.x)).toBeGreaterThan(10);

    // 内城最近的一座在 r=76、方位相差 7.5°，中心距约 21 米；地块半宽 8.4 + 殿体 10 仍不重叠
    for (const palace of PALACES) {
      const dist = Math.hypot(TEA_HOUSE.x - palace.x, TEA_HOUSE.z - palace.z);
      expect(dist).toBeGreaterThan(18);
    }
  });

  it('外楼梯从地面单调升到露台高度', () => {
    const L = TEA_HOUSE_LAYOUT;
    const lx = (L.stairX0 + L.stairX1) / 2;
    let prev = -1;
    for (let i = 0; i <= 10; i += 1) {
      const lz = L.stairFrontZ - ((L.stairFrontZ - L.stairTopZ) * i) / 10;
      const p = toWorld(lx, lz);
      const h = heightAt(p.x, p.z, 0);
      expect(h).not.toBeNull();
      expect(h!).toBeGreaterThanOrEqual(prev);
      prev = h!;
    }
    expect(prev).toBeCloseTo(L.deckY, 3);
  });

  it('露台按当前脚高抬升：一层从楼下经过不会被弹到二层', () => {
    const spot = teaSpot();
    expect(spot.floorY).toBeCloseTo(TEA_HOUSE_LAYOUT.deckY, 6);
    expect(spot.radius).toBe(TEA_HOUSE_LAYOUT.teaRadius);
    // 同一个平面位置：地面层返回 0，已上楼的脚高返回露台高度
    expect(heightAt(spot.x, spot.z, 0)).toBe(0);
    expect(heightAt(spot.x, spot.z, TEA_HOUSE_LAYOUT.deckY)).toBeCloseTo(TEA_HOUSE_LAYOUT.deckY, 6);
    // 超出茶楼地块回退地形
    expect(heightAt(TEA_HOUSE.x + 40, TEA_HOUSE.z + 40, 0)).toBeNull();
  });

  it('楼身与栏杆带高度区间：地面挡人、露台放行', () => {
    const house = createTeaHouse(mats());
    expect(house.blockers.length).toBeGreaterThanOrEqual(8);
    for (const b of house.blockers) {
      expect(b.kind).toBe('tea');
      expect(b.yaw).toBeCloseTo(TEA_HOUSE.yaw, 6);
      expect(Number.isFinite(b.x)).toBe(true);
      expect(Number.isFinite(b.z)).toBe(true);
    }

    const center = toWorld(0, -2.3);
    const ground = { x: center.x, z: center.z };
    collide(house.blockers, ground, 0);
    // 地面层被楼身推出
    expect(Math.hypot(ground.x - center.x, ground.z - center.z)).toBeGreaterThan(0.5);

    const deck = { x: center.x, z: center.z };
    collide(house.blockers, deck, TEA_HOUSE_LAYOUT.deckY);
    expect(deck.x).toBeCloseTo(center.x, 6);
    expect(deck.z).toBeCloseTo(center.z, 6);
  });

  it('茶楼件全部落在台基内，顶点有限', () => {
    const house = createTeaHouse(mats());
    expect(house.statics.name).toBe('tea-house');
    expect(house.statics.children.length).toBeGreaterThan(50);

    for (const child of house.statics.children) {
      const mesh = child as THREE.Mesh;
      expect(Math.abs(mesh.position.x)).toBeLessThanOrEqual(TEA_HOUSE_LAYOUT.halfW + 0.2);
      expect(Math.abs(mesh.position.z)).toBeLessThanOrEqual(TEA_HOUSE_LAYOUT.halfD + 0.2);
      expect(mesh.position.y).toBeGreaterThanOrEqual(0);
      expect(mesh.position.y).toBeLessThan(7);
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
