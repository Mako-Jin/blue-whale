import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  cameraEyeHeight,
  FIRST_PERSON_EYE,
  firstPersonEyeHeight,
  pullInCameraDistance,
  stepFirstPersonCamera,
  stepFollowCamera,
} from './camera-rig';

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

  it('殿内视线穿墙、端点落在墙盒之间的空地时也必须收近', () => {
    // 耳房(z 596.75~603.25)朝北取景：墙在 |Δz|>3.25 处，再往北是殿后空地
    const blocked = (_x: number, z: number) => z < 596.75;
    const d = pullInCameraDistance({
      ...BASE,
      target: { x: 13, z: 600 },
      yaw: Math.PI, // 朝 -z
      pitch: 0.4,
      dist: 9,
      indoor: true,
      blocked,
    });
    const cp = Math.cos(0.4);
    // 不能停在墙外（z<596.75 是空地，端点判定会误判"通畅"）
    expect(600 - d * cp).toBeGreaterThan(596.75 - 1e-6);
    // 也不能一路收到贴脸
    expect(d).toBeGreaterThan(1);
  });

  it('殿内最近机位有下限（贴墙时不钻到角色身体里）', () => {
    const d = pullInCameraDistance({
      ...BASE,
      target: { x: 0, z: 600 },
      dist: 9,
      indoor: true,
      blocked: () => true,
    });
    expect(d).toBeGreaterThan(0.5);
    expect(d).toBeLessThan(1);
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

  it('殿内俯视时机位不许穿出平顶（墙面避让管不到头顶）', () => {
    const opts = makeOpts({
      indoor: true,
      outer: 0,
      blocked: () => false,
      player: { x: 0, y: 400, z: 600 },
      cam: { yaw: 0, pitch: 1.15, dist: 18, rise: 0 },
    });
    stepFollowCamera(opts);
    // 眼睛 1.95 + 抬升，机位必须留在厅净高 6.5 以下
    expect(opts.pos.y).toBeLessThanOrEqual(400 + 6.5 + 1e-6);
  });

  it('殿内平视时机距不被天花板那条限制误伤', () => {
    const opts = makeOpts({
      indoor: true,
      outer: 0,
      blocked: () => false,
      player: { x: 0, y: 400, z: 600 },
      cam: { yaw: 0, pitch: 0.3, dist: 9, rise: 0 },
    });
    stepFollowCamera(opts);
    expect(opts.pos.z).toBeCloseTo(600 + 9 * Math.cos(0.3), 6);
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

describe('stepFirstPersonCamera', () => {
  const makeOpts = (over: Partial<Parameters<typeof stepFirstPersonCamera>[0]> = {}) => ({
    camera: new THREE.PerspectiveCamera(52, 1.6, 0.4, 4000),
    player: { x: 4, y: 2, z: -6 },
    cam: { yaw: 0, pitch: 0, rise: 0 },
    pos: new THREE.Vector3(),
    targetPos: new THREE.Vector3(),
    ...over,
  });

  it('机位钉在眼睛高度，不做阻尼（dt 再大也不该滞后）', () => {
    const opts = makeOpts();
    stepFirstPersonCamera(opts);
    expect(opts.pos.toArray()).toEqual([4, 2 + FIRST_PERSON_EYE, -6]);
    expect(opts.camera.position.toArray()).toEqual([4, 2 + FIRST_PERSON_EYE, -6]);
  });

  it('yaw=0 时朝 -Z 看（与 movement 的 forwardOf 同一套口径）', () => {
    const opts = makeOpts();
    stepFirstPersonCamera(opts);
    expect(opts.targetPos.z).toBeLessThan(opts.pos.z);
    expect(opts.targetPos.x).toBeCloseTo(4, 6);
  });

  it('正俯仰是低头、负俯仰是抬头（第一人称要能看到檐角）', () => {
    const down = makeOpts({ cam: { yaw: 0, pitch: 0.5, rise: 0 } });
    stepFirstPersonCamera(down);
    expect(down.targetPos.y).toBeLessThan(down.pos.y);
    const up = makeOpts({ cam: { yaw: 0, pitch: -0.5, rise: 0 } });
    stepFirstPersonCamera(up);
    expect(up.targetPos.y).toBeGreaterThan(up.pos.y);
  });

  it('眼睛高度低于第三人称取景高度（2.4 是上移过的机位，不是眼高）', () => {
    expect(firstPersonEyeHeight(0)).toBeCloseTo(1.62, 6);
    expect(firstPersonEyeHeight(0.2)).toBeCloseTo(1.82, 6);
    expect(firstPersonEyeHeight(0)).toBeLessThan(cameraEyeHeight(false, 0));
  });

  it('殿内也不额外抬高：First-person 在屋里同样贴着眼高', () => {
    const opts = makeOpts({ player: { x: 0, y: 400, z: 600 } });
    stepFirstPersonCamera(opts);
    expect(opts.pos.y).toBeCloseTo(401.62, 6);
  });
});
