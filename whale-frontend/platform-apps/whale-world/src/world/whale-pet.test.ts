import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  createWhalePet,
  whaleChatDelay,
  whaleFacingYaw,
  whaleFollowTarget,
  whaleIdlePose,
  whaleStepToward,
  type PetMatFactory,
} from './whale-pet';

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

describe('whaleFollowTarget', () => {
  const player = { x: 10, y: 0, z: 20 };

  it('跟随时落在玩家右后上方，且随玩家朝向旋转', () => {
    const north = whaleFollowTarget(player, 0, null, 0);
    // yaw=0 面朝 -Z：鲸鱼在右侧（+X 3.0）与身后（+Z 2.6）
    expect(north.x).toBeCloseTo(10 + 3.0, 6);
    expect(north.z).toBeCloseTo(20 + 2.6, 6);
    expect(north.y).toBeCloseTo(3.1, 6);

    // 转 90°（面朝 -X 西）后，同样的偏移要跟着绕过去：身后是 +X，右手边是 -Z
    const west = whaleFollowTarget(player, Math.PI / 2, null, 0);
    expect(west.x).toBeCloseTo(10 + 2.6, 6);
    expect(west.z).toBeCloseTo(20 - 3.0, 6);
  });

  it('起伏只加在高度上，不影响水平位置', () => {
    const a = whaleFollowTarget(player, 0.7, null, 0);
    const b = whaleFollowTarget(player, 0.7, null, 0.42);
    expect(b.x).toBeCloseTo(a.x, 6);
    expect(b.z).toBeCloseTo(a.z, 6);
    expect(b.y - a.y).toBeCloseTo(0.42, 6);
  });

  it('导览领路时直接飞向该站（y 已含离地高度）', () => {
    const t = whaleFollowTarget(player, 0, { x: -50, y: 6, z: 80 }, 0.1);
    expect(t.x).toBe(-50);
    expect(t.z).toBe(80);
    expect(t.y).toBeCloseTo(6.1, 6);
  });
});

describe('whaleStepToward / whaleFacingYaw / whaleChatDelay', () => {
  it('缓动与帧率无关：两小步 ≈ 一大步', () => {
    const from = { x: 0, y: 0, z: 0 };
    const to = { x: 10, y: 0, z: 0 };
    const once = whaleStepToward(from, to, 1 / 30);
    const twice = whaleStepToward(whaleStepToward(from, to, 1 / 60), to, 1 / 60);
    expect(twice.x).toBeCloseTo(once.x, 3);
    // 不会一步跳到位
    expect(once.x).toBeGreaterThan(0);
    expect(once.x).toBeLessThan(10);
  });

  it('转身按最短弧，一帧拉满时正好对齐目标', () => {
    const pos = { x: 0, y: 0, z: 0 };
    const look = { x: 0, y: 0, z: 5 };
    expect(whaleFacingYaw(0, pos, look, 10)).toBeCloseTo(0, 6);
    expect(whaleFacingYaw(Math.PI, pos, look, 10)).toBeCloseTo(0, 6);
    // 目标在 +X 侧 → yaw 收向 +π/2
    expect(whaleFacingYaw(0, pos, { x: 5, y: 0, z: 0 }, 10)).toBeCloseTo(Math.PI / 2, 6);
  });

  it('闲聊间隔落在 16~28 秒', () => {
    expect(whaleChatDelay(0)).toBe(16);
    expect(whaleChatDelay(0.5)).toBe(22);
    expect(whaleChatDelay(1)).toBe(28);
  });
});
