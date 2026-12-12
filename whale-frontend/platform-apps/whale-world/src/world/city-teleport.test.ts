/**
 * 传送落地编排（P5.2 第二十四片）。
 *
 * <p>断言的是「落点公式 + 两拍节拍 + 连点只落一次」：这三件事任一错，表现都是
 * "传过去了但站在墙里 / 遮罩退了人还在原地 / 黑屏里连落两次"。门的数据与光环
 * 装配在 city-portals.test.ts 里覆盖。</p>
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { faceCenter } from './palace';
import { FADE_MS } from './hall-transition';
import {
  MAIN_TELEPORT_OUT,
  TELEPORT_CAM,
  TELEPORT_OUT,
  WHALE_DROP,
  createCityTeleport,
  teleportPose,
  type CityTeleportDeps,
  type TeleportPortal,
} from './city-teleport';

const MAIN_GATE: TeleportPortal = {
  x: 0,
  z: 40,
  nodeKey: 'shushu',
  name: '数枢殿',
  sub: '皇城中枢',
};

const PALACE_GATE: TeleportPortal = {
  x: 30,
  z: -20,
  nodeKey: 'hubu',
  name: '户部',
  sub: '钱粮',
  palace: { yaw: Math.PI / 2 },
};

function harness(overrides: Partial<CityTeleportDeps> = {}) {
  const fade = { style: { opacity: '0' } };
  const setPos: Array<[number, number, number]> = [];
  const setWhale: Array<[number, number, number]> = [];
  const player = {
    pos: { set: (x: number, y: number, z: number) => setPos.push([x, y, z]) },
    yaw: 0,
    speed: 3,
  };
  const cam = { yaw: 0, dist: 8, pitch: 0.3 };
  const whale = {
    position: { set: (x: number, y: number, z: number) => setWhale.push([x, y, z]) },
  };
  const toasts: Array<{ title: string; sub?: string }> = [];
  let closed = 0;
  let sounds = 0;
  const names: Array<[string, string]> = [];

  const teleport = createCityTeleport({
    fadeEl: fade,
    player,
    cam,
    whale,
    closePanel: () => {
      closed += 1;
    },
    portalSound: () => {
      sounds += 1;
    },
    toast: (title, sub) => toasts.push({ title, sub }),
    nameOf: (nodeKey, fallback) => {
      names.push([nodeKey, fallback]);
      return `名·${fallback}`;
    },
    subOf: (_nodeKey, fallback) => `副·${fallback}`,
    ...overrides,
  });

  return {
    teleport,
    fade,
    player,
    cam,
    setPos,
    setWhale,
    toasts,
    names,
    closed: () => closed,
    sounds: () => sounds,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('city-teleport 落点公式', () => {
  it('主门落在门南侧 7 米、面朝北；宫殿门沿宫殿正面退 6.5 米', () => {
    const main = teleportPose(MAIN_GATE);
    expect(main.x).toBe(0);
    expect(main.z).toBe(40 + MAIN_TELEPORT_OUT);
    expect(main.yaw).toBeCloseTo(Math.PI, 9);

    const palace = teleportPose(PALACE_GATE);
    /* yaw=π/2 把局部 +Z 转到 +X：落点在门东侧 6.5 米 */
    expect(palace.x).toBeCloseTo(30 + TELEPORT_OUT, 9);
    expect(palace.z).toBeCloseTo(-20, 9);
    expect(palace.yaw).toBeCloseTo(faceCenter(30, -20), 9);
  });
});

describe('city-teleport 两拍节拍', () => {
  it('先黑屏并收面板，FADE_MS 后才落位、弹回执、亮回遮罩', () => {
    const h = harness();
    h.teleport.teleport(MAIN_GATE);

    // 第一拍：只有遮罩与面板/音效，位置一个都没动
    expect(h.fade.style.opacity).toBe('1');
    expect(h.closed()).toBe(1);
    expect(h.sounds()).toBe(1);
    expect(h.setPos).toHaveLength(0);
    expect(h.teleport.active()).toBe(true);

    vi.advanceTimersByTime(FADE_MS);

    const pose = teleportPose(MAIN_GATE);
    expect(h.setPos).toEqual([[pose.x, 0, pose.z]]);
    expect(h.player.yaw).toBeCloseTo(pose.yaw, 9);
    expect(h.player.speed).toBe(0);
    // 镜头绕到玩家背后，换成传送专用的距离与俯角
    expect(h.cam.yaw).toBeCloseTo(pose.yaw + Math.PI, 9);
    expect(h.cam.dist).toBe(TELEPORT_CAM.dist);
    expect(h.cam.pitch).toBe(TELEPORT_CAM.pitch);
    expect(h.setWhale).toEqual([[pose.x + WHALE_DROP.x, WHALE_DROP.y, pose.z + WHALE_DROP.z]]);
    expect(h.toasts).toHaveLength(1);
    expect(h.toasts[0].title).toContain('名·数枢殿');
    expect(h.toasts[0].sub).toBe('副·皇城中枢');
    expect(h.names[0]).toEqual(['shushu', '数枢殿']);
    // 淡入中仍算"在传送"：这时按 Enter 会把两套遮罩叠在一起
    expect(h.fade.style.opacity).toBe('0');
    expect(h.teleport.active()).toBe(true);

    vi.advanceTimersByTime(FADE_MS);
    expect(h.teleport.active()).toBe(false);
  });

  it('遮罩期间连点只落一次位、只出一条回执', () => {
    const h = harness();
    h.teleport.teleport(MAIN_GATE);
    h.teleport.teleport(PALACE_GATE);
    vi.advanceTimersByTime(FADE_MS);
    vi.advanceTimersByTime(FADE_MS);

    expect(h.setPos).toHaveLength(1);
    expect(h.setPos[0]).toEqual([teleportPose(MAIN_GATE).x, 0, teleportPose(MAIN_GATE).z]);
    expect(h.toasts).toHaveLength(1);
    expect(h.closed()).toBe(1);
    expect(h.sounds()).toBe(1);
  });

  it('锁解除后可以再传一次', () => {
    const h = harness();
    h.teleport.teleport(MAIN_GATE);
    vi.advanceTimersByTime(FADE_MS * 2);
    h.teleport.teleport(PALACE_GATE);
    vi.advanceTimersByTime(FADE_MS);

    expect(h.setPos).toHaveLength(2);
    expect(h.setPos[1]).toEqual([teleportPose(PALACE_GATE).x, 0, teleportPose(PALACE_GATE).z]);
    expect(h.toasts).toHaveLength(2);
  });
});
