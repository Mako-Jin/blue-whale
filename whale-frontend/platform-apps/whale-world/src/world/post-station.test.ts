import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { PALACES } from './layout';
import {
  POST_STATION_LAYOUT,
  createPostStation,
  mailboxSpot,
  postStationPose,
  type PostStationMaterials,
} from './post-station';

function mats(): PostStationMaterials {
  const make = (color: number) => new THREE.MeshStandardMaterial({ color });
  return {
    stone: make(0xd6cfbd),
    stoneDark: make(0x6f695f),
    wood: make(0x5d3a25),
    woodDark: make(0x3f2a1c),
    gold: make(0xc9a13a),
    red: make(0x8a3a2e),
  };
}

describe('post-station 驿馆信匣', () => {
  it('落在邮驿侧翼的外城空地上，避开南门御道', () => {
    const pose = postStationPose();
    const radius = Math.hypot(pose.x, pose.z);
    expect(radius).toBeGreaterThan(90);
    expect(radius).toBeLessThan(106);
    // 南门御道沿 x=0，驿馆不能压在主轴上
    expect(Math.abs(pose.x)).toBeGreaterThan(10);

    const youyi = PALACES.find((item) => item.nodeKey === 'youyi-stage');
    expect(youyi).toBeDefined();
    const dist = Math.hypot(pose.x - youyi!.x, pose.z - youyi!.z);
    expect(dist).toBeGreaterThan(18);
    expect(dist).toBeLessThan(26);
  });

  it('信匣交互点在驿馆正面、朝城心一侧，仍在信匣半径内', () => {
    const pose = postStationPose();
    const spot = mailboxSpot();
    expect(spot.radius).toBe(POST_STATION_LAYOUT.mailRadius);
    // 正面 = 离城心更近
    expect(Math.hypot(spot.x, spot.z)).toBeLessThan(Math.hypot(pose.x, pose.z));
    expect(Math.hypot(spot.x, spot.z)).toBeGreaterThan(85);
    const offset = Math.hypot(spot.x - pose.x, spot.z - pose.z);
    expect(offset).toBeGreaterThan(4);
    expect(offset).toBeLessThan(7);
  });

  it('驿亭、信匣、驿马与拴马桩都齐全', () => {
    const station = createPostStation(mats());
    expect(station.statics.name).toBe('post-station');
    // 铺地 4 + 驿亭 10 + 信匣 5 + 驿马 9 + 拴马桩 3
    expect(station.statics.children).toHaveLength(4 + 10 + 5 + 9 + 3);
  });

  it('所有件落在驿馆地块内，且顶点有限', () => {
    const station = createPostStation(mats());
    for (const child of station.statics.children) {
      const mesh = child as THREE.Mesh;
      expect(Math.abs(mesh.position.x)).toBeLessThanOrEqual(POST_STATION_LAYOUT.halfW + 0.2);
      expect(Math.abs(mesh.position.z)).toBeLessThanOrEqual(POST_STATION_LAYOUT.halfD + 0.2);
      expect(mesh.position.y).toBeGreaterThanOrEqual(0);
      expect(mesh.position.y).toBeLessThan(3.6);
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
