import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { cameraEyeHeight, pullInCameraDistance, stepFollowCamera } from './camera-rig';

const BASE = {
  target: { x: 0, z: 0 },
  yaw: 0,
  pitch: 0.3,
  dist: 18,
  indoor: false,
  outer: 96,
  blocked: () => false,
};

describe('camera-rig', () => {
  it('一路畅通时保持期望距离', () => {
    expect(pullInCameraDistance(BASE)).toBeCloseTo(18, 6);
  });

  it('被墙挡住时逐步收近，收到墙前为止', () => {
    // 相机在 +z 侧：距注视点 10 米以外都算挡
    const blocked = (_x: number, z: number) => z > 10;
    const d = pullInCameraDistance({ ...BASE, blocked });
    expect(d).toBeLessThan(18);
    // 16 次 ×0.8 的上限内收到 10 米以内
    expect(d).toBeLessThanOrEqual(10);
    // 且不是一步收到 0（避免穿到角色身体里）
    expect(d).toBeGreaterThan(0);
  });

  it('相机不许越过外墙（哪怕墙盒没挡住）', () => {
    // 注视点在城内边缘，+z 方向 5 米就出墙
    const d = pullInCameraDistance({
      ...BASE,
      target: { x: 0, z: 92 },
      dist: 18,
      blocked: () => false,
    });
    const pz = 92 + Math.sin(0.3) * 0 + Math.cos(0.3) * d; // yaw=0 → 沿 +z
    expect(pz).toBeLessThan(96 - 2.5 + 1e-6);
  });

  it('殿内不套城墙边界（厅在 z=600）', () => {
    const d = pullInCameraDistance({
      ...BASE,
      target: { x: 0, z: 600 },
      indoor: true,
      blocked: () => false,
    });
    expect(d).toBeCloseTo(18, 6);
  });

  it('注视点在城外时不做收缩（自由取景不硬拉）', () => {
    const d = pullInCameraDistance({
      ...BASE,
      target: { x: 0, z: 300 },
      blocked: () => true,
    });
    expect(d).toBeCloseTo(18, 6);
  });

  it('视高：殿内压低到 1.95，城外 2.4，都叠加主观补偿', () => {
    expect(cameraEyeHeight(true, 0)).toBeCloseTo(1.95, 6);
    expect(cameraEyeHeight(false, 0)).toBeCloseTo(2.4, 6);
    expect(cameraEyeHeight(false, 0.6)).toBeCloseTo(3, 6);
  });
});

describe('stepFollowCamera', () => {
  const makeOpts = (over: Partial<Parameters<typeof stepFollowCamera>[0]> = {}) => ({
    camera: new THREE.PerspectiveCamera(52, 1.6, 0.4, 4000),
    player: { x: 4, y: 2, z: -6 },
    cam: { yaw: 0, pitch: 0.4, dist: 16, rise: 0 },
    indoor: false,
    outer: 96,
    blocked: () => false,
    terrainHeight: () => 0,
    dt: 10, // 足够大：阻尼逼近一帧到位，方便断言终态
    pos: new THREE.Vector3(),
    targetPos: new THREE.Vector3(),
    ...over,
  });

  it('注视点在玩家眼睛高度，机位在其正后方 dist 米并按俯角抬高', () => {
    const opts = makeOpts();
    stepFollowCamera(opts);
    expect(opts.targetPos.toArray()).toEqual([4, 4.4, -6]);
    expect(opts.pos.x).toBeCloseTo(4, 6);
    expect(opts.pos.z).toBeCloseTo(-6 + 16 * Math.cos(0.4), 6);
    expect(opts.pos.y).toBeCloseTo(4.4 + 16 * Math.sin(0.4), 6);
    expect(opts.camera.position.toArray().map((n) => Number(n.toFixed(4)))).toEqual(
      opts.pos.toArray().map((n) => Number(n.toFixed(4))),
    );
  });

  it('殿内注视点压低到 1.95 米（屏心 1.9 米要留在画面里）', () => {
    const opts = makeOpts({ indoor: true, outer: 0, blocked: () => false });
    stepFollowCamera(opts);
    expect(opts.targetPos.y).toBeCloseTo(2 + 1.95, 6);
  });

  it('机位低于地形时被抬到地面以上 1.6 米（不入地）', () => {
    const opts = makeOpts({
      cam: { yaw: 0, pitch: -0.9, dist: 16, rise: 0 },
      terrainHeight: () => 50,
    });
    stepFollowCamera(opts);
    expect(opts.pos.y).toBeGreaterThanOrEqual(51.6 - 1e-9);
    expect(opts.camera.position.y).toBeGreaterThanOrEqual(51.6 - 1e-6);
  });
});
