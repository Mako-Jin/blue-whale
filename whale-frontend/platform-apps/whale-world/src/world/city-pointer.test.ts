import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { installPointerControls, ndcFromClient, POINTER_CLICK_SLOP } from './city-pointer';
import type { PointerDeps, PointerRect } from './city-pointer';

/**
 * 假画布：只实现 {@link PointerHost} 声明的五件事。
 *
 * <p>用普通对象而不是 jsdom——这一层的契约就是"注册了哪几个事件、被调时怎么反应"，
 * 造真 canvas 反而要依赖 jsdom 的 PointerEvent 支持（jsdom 至今没有指针捕获）。</p>
 */
function fakeHost(rect: PointerRect = { left: 0, top: 0, width: 800, height: 600 }) {
  const handlers = new Map<string, (e: Event) => void>();
  const options = new Map<string, { passive: boolean } | undefined>();
  const captured: number[] = [];
  const released: number[] = [];
  const host = {
    addEventListener: (type: string, handler: (e: Event) => void, opts?: { passive: boolean }) => {
      handlers.set(type, handler);
      options.set(type, opts);
    },
    removeEventListener: (type: string) => {
      handlers.delete(type);
      options.delete(type);
    },
    getBoundingClientRect: () => rect,
    setPointerCapture: (id: number) => captured.push(id),
    hasPointerCapture: () => true,
    releasePointerCapture: (id: number) => released.push(id),
  };
  return {
    host,
    captured,
    released,
    /** 有没有注册这个事件 */
    has: (type: string) => handlers.has(type),
    /** 注册时带的 options（滚轮要靠它验 passive:false） */
    optionsOf: (type: string) => options.get(type),
    /** 派发一个事件（对象按最小切片造，不走 DOM 构造器） */
    fire: (type: string, event: object) => handlers.get(type)?.(event as Event),
  };
}

/** 从正上方俯视原点的相机：屏幕中心打下去落在 (0,0) */
function topDownCamera(): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(60, 800 / 600, 0.1, 1000);
  camera.position.set(0, 40, 0);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);
  return camera;
}

/** 装配一套默认依赖，只覆盖测试关心的那几项 */
function setup(overrides: Partial<PointerDeps> = {}) {
  const fake = fakeHost();
  const cam = { yaw: 0, pitch: 0.44, dist: 16 };
  const deps: PointerDeps = {
    host: fake.host,
    camera: topDownCamera(),
    cam,
    viewMode: () => 'third',
    toggleView: vi.fn(),
    screenControlling: () => false,
    indoorActive: () => false,
    setWalkTarget: vi.fn(),
    onGesture: vi.fn(),
    ...overrides,
  };
  const controls = installPointerControls(deps);
  return { fake, cam, deps, controls };
}

describe('ndcFromClient', () => {
  const rect: PointerRect = { left: 100, top: 50, width: 800, height: 600 };

  it('画布中心是 (0,0)', () => {
    expect(ndcFromClient(rect, 500, 350)).toEqual({ x: 0, y: 0 });
  });

  it('左上角是 (-1,1)，右下角是 (1,-1)（y 轴向上）', () => {
    const tl = ndcFromClient(rect, 100, 50);
    const br = ndcFromClient(rect, 900, 650);
    expect(tl?.x).toBeCloseTo(-1, 6);
    expect(tl?.y).toBeCloseTo(1, 6);
    expect(br?.x).toBeCloseTo(1, 6);
    expect(br?.y).toBeCloseTo(-1, 6);
  });

  it('尺寸为 0 时返回 null（没布局完就别算落点）', () => {
    expect(ndcFromClient({ left: 0, top: 0, width: 0, height: 600 }, 10, 10)).toBeNull();
    expect(ndcFromClient({ left: 0, top: 0, width: 800, height: 0 }, 10, 10)).toBeNull();
  });
});

describe('installPointerControls：点地寻路', () => {
  it('右键点击（没拖）在正上方俯视时落到原点', () => {
    const { fake, deps } = setup();
    fake.fire('pointerdown', { button: 2, clientX: 400, clientY: 300, pointerId: 1 });
    fake.fire('pointerup', { button: 2, clientX: 400, clientY: 300, pointerId: 1 });
    expect(deps.setWalkTarget).toHaveBeenCalledTimes(1);
    const [x, z] = (deps.setWalkTarget as unknown as { mock: { calls: number[][] } }).mock
      .calls[0]!;
    // 俯视原点的相机在屏幕中心打下去应落在原点附近（透视矩阵有浮点误差，厘米级）
    expect(x).toBeCloseTo(0, 2);
    expect(z).toBeCloseTo(0, 2);
  });

  it('右键拖着松手不派目的地（那是在转视角）', () => {
    const { fake, deps } = setup();
    fake.fire('pointerdown', { button: 2, clientX: 400, clientY: 300, pointerId: 1 });
    fake.fire('pointermove', { button: 2, clientX: 420, clientY: 300, pointerId: 1 });
    fake.fire('pointerup', { button: 2, clientX: 420, clientY: 300, pointerId: 1 });
    expect(deps.setWalkTarget).not.toHaveBeenCalled();
  });

  it('位移累计超过容差才取消派路（单次小、多次累加也要算拖拽）', () => {
    const { fake, deps } = setup();
    fake.fire('pointerdown', { button: 2, clientX: 400, clientY: 300, pointerId: 1 });
    const half = POINTER_CLICK_SLOP / 2 + 1;
    fake.fire('pointermove', { button: 2, clientX: 400 + half, clientY: 300, pointerId: 1 });
    fake.fire('pointermove', { button: 2, clientX: 400 + half * 2, clientY: 300, pointerId: 1 });
    fake.fire('pointerup', { button: 2, clientX: 400 + half * 2, clientY: 300, pointerId: 1 });
    expect(deps.setWalkTarget).not.toHaveBeenCalled();
  });

  it('位移刚好在容差内仍按点击算（手抖一下不该废掉这次派路）', () => {
    const { fake, deps } = setup();
    fake.fire('pointerdown', { button: 2, clientX: 400, clientY: 300, pointerId: 1 });
    fake.fire('pointermove', {
      button: 2,
      clientX: 400 + (POINTER_CLICK_SLOP - 1),
      clientY: 300,
      pointerId: 1,
    });
    fake.fire('pointerup', {
      button: 2,
      clientX: 400 + (POINTER_CLICK_SLOP - 1),
      clientY: 300,
      pointerId: 1,
    });
    expect(deps.setWalkTarget).toHaveBeenCalledTimes(1);
  });

  it('左键点击不派目的地（左键只转视角）', () => {
    const { fake, deps } = setup();
    fake.fire('pointerdown', { button: 0, clientX: 400, clientY: 300, pointerId: 1 });
    fake.fire('pointerup', { button: 0, clientX: 400, clientY: 300, pointerId: 1 });
    expect(deps.setWalkTarget).not.toHaveBeenCalled();
  });

  it('殿内点地不派（城外地面不是室内地面）', () => {
    const { fake, deps } = setup({ indoorActive: () => true });
    fake.fire('pointerdown', { button: 2, clientX: 400, clientY: 300, pointerId: 1 });
    fake.fire('pointerup', { button: 2, clientX: 400, clientY: 300, pointerId: 1 });
    expect(deps.setWalkTarget).not.toHaveBeenCalled();
  });

  it('屏风接管时点地不派', () => {
    const { fake, deps } = setup({ screenControlling: () => true });
    fake.fire('pointerdown', { button: 2, clientX: 400, clientY: 300, pointerId: 1 });
    fake.fire('pointerup', { button: 2, clientX: 400, clientY: 300, pointerId: 1 });
    expect(deps.setWalkTarget).not.toHaveBeenCalled();
  });

  it('画布零尺寸时点地不派（还没布局完）', () => {
    const fake = fakeHost({ left: 0, top: 0, width: 0, height: 0 });
    const setWalkTarget = vi.fn();
    installPointerControls({
      host: fake.host,
      camera: topDownCamera(),
      cam: { yaw: 0, pitch: 0.44, dist: 16 },
      viewMode: () => 'third',
      toggleView: vi.fn(),
      screenControlling: () => false,
      indoorActive: () => false,
      setWalkTarget,
      onGesture: vi.fn(),
    });
    fake.fire('pointerdown', { button: 2, clientX: 0, clientY: 0, pointerId: 1 });
    fake.fire('pointerup', { button: 2, clientX: 0, clientY: 0, pointerId: 1 });
    expect(setWalkTarget).not.toHaveBeenCalled();
  });

  it('视线打不到地面时不派（相机接近平视、点在上半屏）', () => {
    const lookingUp = new THREE.PerspectiveCamera(60, 800 / 600, 0.1, 1000);
    lookingUp.position.set(0, 10, 0);
    lookingUp.lookAt(0, 40, 0); // 朝上看：射线越走越高，永远碰不到 y=0
    lookingUp.updateMatrixWorld(true);
    const setWalkTarget = vi.fn();
    const fake = fakeHost();
    installPointerControls({
      host: fake.host,
      camera: lookingUp,
      cam: { yaw: 0, pitch: 0.44, dist: 16 },
      viewMode: () => 'third',
      toggleView: vi.fn(),
      screenControlling: () => false,
      indoorActive: () => false,
      setWalkTarget,
      onGesture: vi.fn(),
    });
    fake.fire('pointerdown', { button: 2, clientX: 400, clientY: 300, pointerId: 1 });
    fake.fire('pointerup', { button: 2, clientX: 400, clientY: 300, pointerId: 1 });
    expect(setWalkTarget).not.toHaveBeenCalled();
  });

  it('可单独调 pick()（右键松手走的也是它）', () => {
    const { deps, controls } = setup();
    controls.pick(400, 300);
    expect(deps.setWalkTarget).toHaveBeenCalledTimes(1);
  });
});

describe('installPointerControls：转视角与变焦', () => {
  it('没按下时移动指针不动镜头', () => {
    const { fake, cam } = setup();
    fake.fire('pointermove', { button: 0, clientX: 100, clientY: 100, pointerId: 1 });
    expect(cam.yaw).toBe(0);
  });

  it('按下后横向拖改变 yaw（拖拽方向与相机转向相反）', () => {
    const { fake, cam } = setup();
    fake.fire('pointerdown', { button: 0, clientX: 400, clientY: 300, pointerId: 1 });
    fake.fire('pointermove', { button: 0, clientX: 500, clientY: 300, pointerId: 1 });
    expect(cam.yaw).toBeLessThan(0);
    expect(cam.dist).toBe(16);
  });

  it('按下后纵向拖改变 pitch 并夹在第三人称范围内', () => {
    const { fake, cam } = setup();
    fake.fire('pointerdown', { button: 0, clientX: 400, clientY: 300, pointerId: 1 });
    fake.fire('pointermove', { button: 0, clientX: 400, clientY: -100000, pointerId: 1 });
    expect(cam.pitch).toBeGreaterThanOrEqual(0.05);
  });

  it('第一人称也能拖（pitch 允许负值：抬头看屋檐）', () => {
    const cam = { yaw: 0, pitch: 0, dist: 16 };
    const fake = fakeHost();
    installPointerControls({
      host: fake.host,
      camera: topDownCamera(),
      cam,
      viewMode: () => 'first',
      toggleView: vi.fn(),
      screenControlling: () => false,
      indoorActive: () => false,
      setWalkTarget: vi.fn(),
      onGesture: vi.fn(),
    });
    fake.fire('pointerdown', { button: 0, clientX: 400, clientY: 300, pointerId: 1 });
    fake.fire('pointermove', { button: 0, clientX: 400, clientY: 200, pointerId: 1 });
    expect(cam.pitch).toBeLessThan(0);
  });

  it('滚轮变焦并自己 preventDefault（否则整页跟着滚）', () => {
    const { fake, cam } = setup();
    const preventDefault = vi.fn();
    fake.fire('wheel', { deltaY: 120, preventDefault });
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(cam.dist).toBeGreaterThan(16);
  });

  it('滚轮注册成 passive:false（passive 下 preventDefault 无效）', () => {
    const { fake } = setup();
    expect(fake.optionsOf('wheel')).toEqual({ passive: false });
    // 其余四件不需要 options：带上反而会被当成"要拦默认行为"的暗示
    for (const type of ['pointerdown', 'pointerup', 'pointermove', 'contextmenu']) {
      expect(fake.optionsOf(type)).toBeUndefined();
    }
  });

  it('屏风接管时滚轮不变焦，但仍然 preventDefault', () => {
    const { fake, cam } = setup({ screenControlling: () => true });
    const preventDefault = vi.fn();
    fake.fire('wheel', { deltaY: 120, preventDefault });
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(cam.dist).toBe(16);
  });

  it('第一人称朝里滚无操作（不是坏了）', () => {
    const { fake, cam, deps } = setup({ viewMode: () => 'first' });
    fake.fire('wheel', { deltaY: -120, preventDefault: vi.fn() });
    expect(cam.dist).toBe(16);
    expect(deps.toggleView).not.toHaveBeenCalled();
  });

  it('第一人称朝外滚退回第三人称（玩家想拉远看看自己）', () => {
    const { fake, deps } = setup({ viewMode: () => 'first' });
    fake.fire('wheel', { deltaY: 120, preventDefault: vi.fn() });
    expect(deps.toggleView).toHaveBeenCalledTimes(1);
  });
});

describe('installPointerControls：手势识别与清理', () => {
  it('任何一次按下都算用户手势（浏览器要求手势后才能出声）', () => {
    const { fake, deps } = setup();
    fake.fire('pointerdown', { button: 0, clientX: 10, clientY: 10, pointerId: 1 });
    fake.fire('pointerdown', { button: 2, clientX: 10, clientY: 10, pointerId: 1 });
    fake.fire('pointerdown', { button: 1, clientX: 10, clientY: 10, pointerId: 1 });
    expect(deps.onGesture).toHaveBeenCalledTimes(3);
  });

  it('中键不进入拖拽（只有左右键转视角）', () => {
    const { fake, controls } = setup();
    fake.fire('pointerdown', { button: 1, clientX: 10, clientY: 10, pointerId: 7 });
    expect(controls.state().dragging).toBe(false);
  });

  it('按下时捕获指针、松手时释放（拖出画布也不丢事件）', () => {
    const { fake } = setup();
    fake.fire('pointerdown', { button: 0, clientX: 10, clientY: 10, pointerId: 42 });
    expect(fake.captured).toEqual([42]);
    fake.fire('pointerup', { button: 0, clientX: 10, clientY: 10, pointerId: 42 });
    expect(fake.released).toEqual([42]);
  });

  it('state() 如实反映拖拽进度，松手后归零', () => {
    const { fake, controls } = setup();
    fake.fire('pointerdown', { button: 2, clientX: 100, clientY: 100, pointerId: 1 });
    fake.fire('pointermove', { button: 2, clientX: 130, clientY: 140, pointerId: 1 });
    const mid = controls.state();
    expect(mid.dragging).toBe(true);
    expect(mid.dragButton).toBe(2);
    expect(mid.dragTravel).toBeCloseTo(50, 6); // 30-40-50
    fake.fire('pointerup', { button: 2, clientX: 130, clientY: 140, pointerId: 1 });
    expect(controls.state()).toEqual({ dragging: false, dragButton: -1, dragTravel: 0 });
  });

  it('右键菜单被拦下并回调（否则右键变成"另存为图片"）', () => {
    const onContextMenu = vi.fn();
    const { fake } = setup({ onContextMenu });
    const preventDefault = vi.fn();
    fake.fire('contextmenu', { preventDefault });
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(onContextMenu).toHaveBeenCalledTimes(1);
  });

  it('注册五个事件；dispose 后全部摘掉、不再响应', () => {
    const { fake, cam, deps, controls } = setup();
    for (const type of ['pointerdown', 'pointerup', 'pointermove', 'wheel', 'contextmenu']) {
      expect(fake.has(type)).toBe(true);
    }
    controls.dispose();
    for (const type of ['pointerdown', 'pointerup', 'pointermove', 'wheel', 'contextmenu']) {
      expect(fake.has(type)).toBe(false);
    }
    fake.fire('pointerdown', { button: 2, clientX: 400, clientY: 300, pointerId: 1 });
    fake.fire('pointerup', { button: 2, clientX: 400, clientY: 300, pointerId: 1 });
    expect(deps.setWalkTarget).not.toHaveBeenCalled();
    expect(cam.yaw).toBe(0);
  });
});
