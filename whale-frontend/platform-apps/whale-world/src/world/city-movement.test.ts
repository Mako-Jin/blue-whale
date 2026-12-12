import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createCityMovement, type CityMovementOptions } from './city-movement';
import type { Blocker } from './collision';
import type { SeatController } from './seat';

/** 一堵南北向的墙：x=0，半厚 0.2 米（殿内墙的真实口径） */
const WALL: Blocker = { x: 0, z: 0, hx: 0.2, hz: 50, kind: 'wall' };

function fakeSeat(spec = { x: 0, z: 0, radius: 3 }) {
  let seated = false;
  let sitOnNext = false;
  const seat: SeatController & {
    setSeated: (v: boolean) => void;
    sitNext: () => void;
  } = {
    spec,
    isSeated: () => seated,
    update: () => {
      if (sitOnNext && !seated) {
        seated = true;
        sitOnNext = false;
        return 'sit';
      }
      return null;
    },
    stand: () => {
      seated = false;
    },
    setSeated: (v: boolean) => {
      seated = v;
    },
    sitNext: () => {
      sitOnNext = true;
    },
  };
  return seat;
}

function harness(overrides: Partial<CityMovementOptions> = {}) {
  const player = { pos: new THREE.Vector3(0, 0, 0), yaw: 0, speed: 0 };
  const cam = { yaw: 0, pitch: 0.44, dist: 16, rise: 0 };
  const camera = new THREE.PerspectiveCamera();
  const avatar = new THREE.Object3D();
  const rig: {
    calls: Array<{ dt: number; speed: number }>;
    update: (dt: number, speed: number) => void;
  } = {
    calls: [],
    update(dt, speed) {
      rig.calls.push({ dt, speed });
    },
  };
  const reported: Array<{ x: number; z: number; yaw: number; speed: number }> = [];
  const calls = { exit: 0, sit: 0, cancel: [] as string[], guard: 0 };
  const indoorBlockers: Blocker[] = [];
  const cityBlockers: Blocker[] = [];
  let indoorActive = false;
  const seat = fakeSeat();
  const followPos = new THREE.Vector3();
  const followTarget = new THREE.Vector3();
  let keys = new Set<string>();

  const options: CityMovementOptions = {
    keys: { has: (code: string) => keys.has(code) },
    camera,
    player,
    cam,
    avatar,
    rig,
    seat,
    seatFace: { x: -1, z: 0 },
    seatY: 0.66,
    indoor: {
      active: () => indoorActive,
      blockers: () => indoorBlockers,
      doorSpot: () => ({ x: 0, z: 9 }),
    },
    interiorOriginY: 400,
    outer: 50,
    freeRoam: () => false,
    viewMode: () => 'third',
    freeCam: () => false,
    groundHeight: () => 0,
    blockers: () => cityBlockers,
    report: (x, z, yaw, speed) => reported.push({ x, z, yaw, speed }),
    steerAutoWalk: () => false,
    cancelAutoWalk: (reason) => calls.cancel.push(reason),
    updateAutoWalkGuard: () => {
      calls.guard += 1;
    },
    exitHall: () => {
      calls.exit += 1;
    },
    onSit: () => {
      calls.sit += 1;
    },
    followPos,
    followTarget,
    ...overrides,
  };

  const handle = createCityMovement(options);
  return {
    handle,
    options,
    player,
    cam,
    camera,
    avatar,
    rig,
    seat,
    calls,
    reported,
    followPos,
    followTarget,
    indoorBlockers,
    cityBlockers,
    setIndoor: (v: boolean) => {
      indoorActive = v;
    },
    setKeys: (next: string[]) => {
      keys = new Set(next);
    },
  };
}

describe('玩家移动（P5.2 第九片）', () => {
  it('高帧位移拆成子步，不会一步跨过殿内墙的中心线', () => {
    const h = harness();
    h.setIndoor(true);
    h.indoorBlockers.push(WALL);
    h.player.pos.set(-1, 400, 0);
    h.player.yaw = Math.PI / 2; // 朝 +x
    h.player.speed = 16;

    h.handle.updatePlayer(0.1);

    // 单帧位移约 1.2 米；不拆子步会跨到墙另一侧（x>0.5），拆了必须留在墙这一侧
    expect(h.player.pos.x).toBeLessThan(-0.5);
    expect(h.player.pos.z).toBeCloseTo(0, 5);
  });

  it('殿内不套城池钳位，地板高度取厅的驻地', () => {
    const h = harness();
    h.setIndoor(true);
    h.player.pos.set(0, 0, 0);
    h.player.speed = 7.5;

    h.handle.updatePlayer(0.1);

    expect(h.player.pos.y).toBe(400);
    expect(h.player.pos.z).toBeGreaterThan(0); // yaw=0 朝 +z
  });

  it('城里按外墙钳位，并回退到地面高度', () => {
    const h = harness({ groundHeight: () => 2.5 });
    h.player.pos.set(45.9, 0, 0);
    h.player.yaw = Math.PI / 2;
    h.player.speed = 7.5;

    h.handle.updatePlayer(0.1);

    expect(h.player.pos.x).toBeCloseTo(46, 5); // outer - 4
    expect(h.player.pos.y).toBe(2.5);
  });

  it('一按方向键就收回自动寻路控制权', () => {
    const h = harness();
    h.setKeys(['KeyW']);

    h.handle.updatePlayer(0.016);

    expect(h.calls.cancel).toContain('已切回手动');
  });

  it('每帧上报位置并推进角色动画', () => {
    const h = harness();
    h.player.speed = 7.5;

    h.handle.updatePlayer(0.05);

    expect(h.reported).toHaveLength(1);
    expect(h.rig.calls).toHaveLength(1);
    expect(h.avatar.position.x).toBe(h.player.pos.x);
    expect(h.avatar.rotation.y).toBe(h.player.yaw);
  });

  it('越过殿门线走出殿流程', () => {
    const h = harness();
    h.setIndoor(true);
    h.player.pos.set(0, 400, 8.5);
    h.player.yaw = 0; // 朝 +z（门线在 z=9）
    h.player.speed = 7.5;

    h.handle.updatePlayer(0.1);

    expect(h.calls.exit).toBe(1);
  });
});

describe('入座锁步（P5.2 第九片）', () => {
  it('入座后锁步、往座位移、转身朝台口并把脚抬到台面', () => {
    const h = harness();
    h.seat.spec.x = 6;
    h.seat.spec.z = 0;
    h.player.pos.set(0.5, 0, 0);
    h.player.yaw = 0;
    h.player.speed = 7.5;
    h.seat.sitNext();

    h.handle.updatePlayer(0.1);

    expect(h.calls.sit).toBe(1);
    expect(h.seat.isSeated()).toBe(true);
    expect(h.player.speed).toBe(0);
    expect(h.player.pos.x).toBeGreaterThan(0.5);
    expect(h.player.pos.x).toBeLessThanOrEqual(6);
    expect(h.player.yaw).toBeLessThan(0); // 朝 (-1, 0) → yaw 逼近 -π/2
    expect(h.player.pos.y).toBeGreaterThan(0);
    expect(h.player.pos.y).toBeLessThanOrEqual(0.66);
    expect(h.rig.calls.at(-1)?.speed).toBe(0);
  });

  it('进殿时立刻起身，入座状态不跨场景残留', () => {
    const h = harness();
    h.seat.setSeated(true);
    h.setIndoor(true);

    h.handle.updatePlayer(0.016);

    expect(h.seat.isSeated()).toBe(false);
  });
});

describe('相机跟随（P5.2 第九片）', () => {
  it('第一人称机位钉在眼睛高度', () => {
    const h = harness({ viewMode: () => 'first' });
    h.player.pos.set(3, 1, 4);
    h.cam.yaw = 0.5;
    h.cam.pitch = 0.2;

    h.handle.updateCamera(0.016);

    expect(h.camera.position.x).toBeCloseTo(3, 5);
    expect(h.camera.position.y).toBeCloseTo(1 + 1.62, 5);
    expect(h.camera.position.z).toBeCloseTo(4, 5);
  });

  it('第三人称朝目标机位阻尼逼近，并记下跟随位姿', () => {
    const h = harness();
    h.player.pos.set(0, 0, 0);
    h.cam.yaw = 0;
    h.cam.pitch = 0.4;
    h.cam.dist = 8;

    for (let i = 0; i < 60; i += 1) h.handle.updateCamera(0.016);

    // 目标机位在玩家身后 +z（yaw=0 → sin0/cos0）
    expect(h.camera.position.z).toBeGreaterThan(5);
    expect(h.followPos.x).toBeCloseTo(h.camera.position.x, 6);
    expect(h.followPos.z).toBeCloseTo(h.camera.position.z, 6);
    expect(h.followTarget.y).toBeGreaterThan(h.player.pos.y);
  });

  it('自由机位接管时不跑跟随', () => {
    const h = harness({ freeCam: () => true });
    h.camera.position.set(1, 2, 3);
    h.player.pos.set(0, 0, 0);

    h.handle.updateCamera(0.016);

    expect(h.camera.position.toArray()).toEqual([1, 2, 3]);
  });

  it('snapCamera 按当前 cam 参数直接摆位，不插值', () => {
    const h = harness();
    h.player.pos.set(10, 0, 20);
    h.cam.yaw = Math.PI / 2;
    h.cam.pitch = 0.3;
    h.cam.dist = 6;

    h.handle.snapCamera();

    expect(h.camera.position.distanceTo(h.player.pos)).toBeGreaterThan(5.5);
    expect(h.camera.position.x).toBeGreaterThan(10); // yaw=π/2 → 机位在 +x 侧
  });
});
