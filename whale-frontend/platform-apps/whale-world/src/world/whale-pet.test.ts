import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createWhalePet, whaleIdlePose, type PetMatFactory } from './whale-pet';

const makeMat: PetMatFactory = (color, opts) =>
  new THREE.MeshStandardMaterial({ color, ...(opts ?? {}) });

describe('createWhalePet', () => {
  it('身体/腹部/头隆/双眼/双鳍/尾组/喷气孔/光壳齐全', () => {
    const pet = createWhalePet(makeMat);
    // 3 主体 + 2 眼 + 2 高光 + 2 胸鳍 + 尾组 + 喷气孔 + 光壳
    expect(pet.group.children).toHaveLength(12);
    expect(pet.tail.children).toHaveLength(2);
    expect(pet.flukes).toHaveLength(2);
    expect(pet.group.children).toContain(pet.tail);
  });

  it('尾鳍在身后（+Z），不在头前', () => {
    const pet = createWhalePet(makeMat);
    expect(pet.tail.position.z).toBeGreaterThan(1);
    for (const fluke of pet.flukes) {
      expect(fluke.position.z).toBeGreaterThan(0);
    }
  });

  it('整体体量控制在「宠物」尺度（不抢主角镜）', () => {
    const pet = createWhalePet(makeMat);
    pet.group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(pet.group);
    const size = box.getSize(new THREE.Vector3());
    expect(size.x).toBeLessThan(5);
    expect(size.y).toBeLessThan(4.5);
    expect(size.z).toBeLessThan(8);
    expect(size.z).toBeGreaterThan(size.x); // 鲸形是长条，不是球
  });

  it('只有身体投影，光壳与眼睛不投影（否则地面多出一圈阴影）', () => {
    const pet = createWhalePet(makeMat);
    const casters = pet.group.children.filter((c) => (c as THREE.Mesh).castShadow);
    expect(casters).toHaveLength(1);
  });
});

describe('whaleIdlePose', () => {
  it('t=0 时回到中位（无位移、无倾角）', () => {
    const pose = whaleIdlePose(0);
    expect(pose.bob).toBeCloseTo(0, 6);
    expect(pose.roll).toBeCloseTo(0, 6);
    expect(pose.pitch).toBeCloseTo(0, 6);
    expect(pose.tail).toBeCloseTo(0, 6);
  });

  it('四个分量都在各自幅值内（摆尾最大 0.42 rad，起伏最大 0.42 m）', () => {
    for (let t = 0; t < 20; t += 0.05) {
      const pose = whaleIdlePose(t);
      expect(Math.abs(pose.bob)).toBeLessThanOrEqual(0.42 + 1e-9);
      expect(Math.abs(pose.roll)).toBeLessThanOrEqual(0.09 + 1e-9);
      expect(Math.abs(pose.pitch)).toBeLessThanOrEqual(0.05 + 1e-9);
      expect(Math.abs(pose.tail)).toBeLessThanOrEqual(0.42 + 1e-9);
    }
  });

  it('摆尾与起伏相位不同（不是整体上下平移的硬壳）', () => {
    const a = whaleIdlePose(0.5);
    const b = whaleIdlePose(0.5 + Math.PI / 1.4);
    expect(Math.sign(a.bob)).not.toBe(Math.sign(b.bob));
  });
});
