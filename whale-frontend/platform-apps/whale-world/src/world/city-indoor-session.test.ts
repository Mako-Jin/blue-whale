import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createIndoorSession,
  crossedHallDoor,
  findIndoorFocus,
  stepDoorOpen,
  type IndoorSessionOptions,
} from './city-indoor-session';
import { FADE_MS } from './hall-transition';
import type { ScreenHandle } from './screen';

const SPOTS = {
  lamp: { x: 0, z: 0, radius: 2 },
  incense: { x: 5, z: 0, radius: 2 },
  desk: { x: 10, z: 0, radius: 2 },
};

describe('殿门自动开合（P5.2）', () => {
  it('5 米内目标全开、9 米外目标全关', () => {
    expect(stepDoorOpen(0, 4, 1)).toBe(1);
    expect(stepDoorOpen(1, 10, 1)).toBe(0);
  });

  it('中间距离按 dt 逼近，小步长不会过冲', () => {
    expect(stepDoorOpen(0, 7, 1 / 6)).toBeCloseTo(0.5);
    const small = stepDoorOpen(0, 7, 0.01);
    expect(small).toBeGreaterThan(0);
    expect(small).toBeLessThan(0.5);
  });
});

describe('出殿门线（P5.2）', () => {
  const door = { x: 0, z: 10 };

  it('越过门线且在门洞宽度内才算出殿', () => {
    expect(crossedHallDoor({ x: 0.5, z: 9.8 }, door)).toBe(true);
  });

  it('横向超出半宽或尚未越线都不触发出殿', () => {
    expect(crossedHallDoor({ x: 2, z: 9.8 }, door)).toBe(false);
    expect(crossedHallDoor({ x: 0, z: 9.6 }, door)).toBe(false);
  });
});

describe('殿内家具接近判定（P5.2）', () => {
  it('只命中半径内的那一件', () => {
    expect(findIndoorFocus({ x: 1, z: 0 }, SPOTS)).toEqual({
      lamp: true,
      incense: false,
      desk: false,
    });
  });

  it('半径边界算命中，超出则全部落空', () => {
    expect(findIndoorFocus({ x: 2, z: 0 }, SPOTS).lamp).toBe(true);
    expect(findIndoorFocus({ x: 2.5, z: 0 }, SPOTS)).toEqual({
      lamp: false,
      incense: false,
      desk: false,
    });
  });
});

const ORIGIN = { x: 0, y: 400, z: 600 };
const ANCHOR = { x: 0, y: 1.9, z: -5.2 };
const ENTRY = { nodeKey: 'shushu-hall', name: '数枢殿', sub: 'Main Hall', accent: 0x8b2b20 };

const FADE_HALF = FADE_MS;
const FADE_ALL = FADE_MS * 2;

/** 进出殿编排的替身场景：所有副作用都记在 spy 上，状态只走模块自身 */
function harness(overrides: Partial<IndoorSessionOptions> = {}) {
  const moved: Array<{ pos: [number, number, number]; facing?: number }> = [];
  const screen = {
    id: 'shushu',
    center: () => ({ x: 12, y: 3, z: 34 }),
    facing: () => 1.25,
    move: (pos: [number, number, number], facing?: number) => {
      moved.push({ pos, facing });
    },
  } as unknown as ScreenHandle;

  const pos = {
    x: 3,
    y: 0.5,
    z: 4,
    set: (x: number, y: number, z: number) => {
      pos.x = x;
      pos.y = y;
      pos.z = z;
    },
  };
  const player = { pos, yaw: 0.4, speed: 2 };
  const cam = { yaw: 1, pitch: 0.5, dist: 13, rise: 0 };
  const interior = {
    present: vi.fn(),
    group: { visible: false },
    spawn: () => ({ x: 0, y: ORIGIN.y, z: 606, yaw: Math.PI }),
  };
  const fade = { style: { opacity: '0' } };
  const docks = {
    screenFor: vi.fn(() => screen),
    dismissOverlays: vi.fn(),
    snapCamera: vi.fn(),
    setWhaleVisible: vi.fn(),
    setIndoorClass: vi.fn(),
    groundHeight: vi.fn(() => 1.5),
    teleporting: vi.fn(() => false),
    portal: vi.fn(),
    isControlling: vi.fn(() => false),
    exitScreen: vi.fn(),
  };
  const onEntered = vi.fn();

  const session = createIndoorSession({
    interior,
    player,
    cam,
    fadeEl: fade,
    audio: { portal: docks.portal },
    screens: { isControlling: docks.isControlling, exit: docks.exitScreen },
    screenFor: docks.screenFor,
    dismissOverlays: docks.dismissOverlays,
    snapCamera: docks.snapCamera,
    setWhaleVisible: docks.setWhaleVisible,
    setIndoorClass: docks.setIndoorClass,
    groundHeight: docks.groundHeight,
    teleporting: docks.teleporting,
    screenAnchor: ANCHOR,
    origin: ORIGIN,
    onEntered,
    ...overrides,
  });

  return { session, screen, moved, player, pos, cam, interior, fade, docks, onEntered };
}

describe('进出殿编排（P5.2）', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('入殿：遮罩拉起后换厅、搬屏风、藏小鲸宝，过场结束才解除 busy', () => {
    vi.useFakeTimers();
    const h = harness();

    h.session.enter(ENTRY);
    expect(h.session.busy()).toBe(true);
    expect(h.session.active()).toBe(false);
    expect(h.docks.dismissOverlays).toHaveBeenCalledOnce();
    expect(h.docks.portal).toHaveBeenCalledOnce();
    expect(h.fade.style.opacity).toBe('1');

    vi.advanceTimersByTime(FADE_HALF);
    expect(h.session.active()).toBe(true);
    expect(h.session.nodeKey()).toBe('shushu-hall');
    expect(h.interior.present).toHaveBeenCalledWith(ENTRY);
    expect(h.interior.group.visible).toBe(true);
    expect(h.pos).toMatchObject({ x: 0, y: ORIGIN.y, z: 606 });
    expect(h.player.speed).toBe(0);
    // 屏风搬到厅内锚点，原位（含朝向）留给出殿搬回
    expect(h.moved[0]).toEqual({
      pos: [ORIGIN.x + ANCHOR.x, ORIGIN.y + ANCHOR.y, ORIGIN.z + ANCHOR.z],
      facing: 0,
    });
    expect(h.session.screen()).toBe(h.screen);
    expect(h.docks.setWhaleVisible).toHaveBeenCalledWith(false);
    expect(h.docks.setIndoorClass).toHaveBeenCalledWith(true);
    expect(h.docks.snapCamera).toHaveBeenCalledOnce();
    expect(h.onEntered).toHaveBeenCalledWith(ENTRY, true);
    expect(h.fade.style.opacity).toBe('0');

    vi.advanceTimersByTime(FADE_ALL);
    expect(h.session.busy()).toBe(false);
  });

  it('出殿：回到进殿前的落脚点与镜头，屏风搬回原位', () => {
    vi.useFakeTimers();
    const h = harness();
    h.session.enter(ENTRY);
    vi.advanceTimersByTime(FADE_ALL);

    h.session.exit();
    expect(h.session.busy()).toBe(true);
    vi.advanceTimersByTime(FADE_HALF);

    expect(h.session.active()).toBe(false);
    expect(h.session.nodeKey()).toBeNull();
    expect(h.player.pos).toMatchObject({ x: 3, y: 1.5, z: 4 });
    expect(h.player.yaw).toBeCloseTo(0.4);
    expect(h.cam).toMatchObject({ yaw: 1, pitch: 0.5, dist: 13 });
    expect(h.moved[1]).toEqual({ pos: [12, 3, 34], facing: 1.25 });
    expect(h.session.screen()).toBeNull();
    expect(h.docks.setWhaleVisible).toHaveBeenLastCalledWith(true);
    expect(h.docks.setIndoorClass).toHaveBeenLastCalledWith(false);

    vi.advanceTimersByTime(FADE_ALL);
    expect(h.session.busy()).toBe(false);
  });

  it('无内页入口：进殿不搬屏风，回执标记为无屏风', () => {
    vi.useFakeTimers();
    const h = harness({ screenFor: () => null });
    h.session.enter(ENTRY);
    vi.advanceTimersByTime(FADE_HALF);

    expect(h.moved).toHaveLength(0);
    expect(h.session.screen()).toBeNull();
    expect(h.onEntered).toHaveBeenCalledWith(ENTRY, false);
  });

  it('传送中 / 屏风接管相机 / 过场中都不接 Enter', () => {
    vi.useFakeTimers();
    const busyEntry = harness();
    busyEntry.session.enter(ENTRY);
    busyEntry.session.enter(ENTRY);
    expect(busyEntry.docks.dismissOverlays).toHaveBeenCalledOnce();

    const teleporting = harness();
    teleporting.docks.teleporting.mockReturnValue(true);
    teleporting.session.enter(ENTRY);
    expect(teleporting.docks.dismissOverlays).not.toHaveBeenCalled();

    const controlling = harness();
    controlling.docks.isControlling.mockReturnValue(true);
    controlling.session.enter(ENTRY);
    expect(controlling.docks.dismissOverlays).not.toHaveBeenCalled();
  });

  it('未进殿时出殿是无操作；看屏风时先退出屏风再拉遮罩', () => {
    vi.useFakeTimers();
    const idle = harness();
    idle.session.exit();
    expect(idle.fade.style.opacity).toBe('0');

    const engaged = harness();
    engaged.session.enter(ENTRY);
    vi.advanceTimersByTime(FADE_ALL);
    engaged.docks.isControlling.mockReturnValue(true);
    engaged.session.exit();
    expect(engaged.docks.exitScreen).toHaveBeenCalledOnce();
  });

  it('灯架 / 香炉只翻状态，渲染与提示留在调用方', () => {
    const h = harness();
    // 进殿默认灯亮、香未点
    expect(h.session.lightsOn()).toBe(true);
    expect(h.session.incenseOn()).toBe(false);

    expect(h.session.toggleLights()).toBe(false);
    expect(h.session.lightsOn()).toBe(false);
    expect(h.session.toggleIncense()).toBe(true);
    expect(h.session.incenseOn()).toBe(true);
  });
});
