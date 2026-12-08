/**
 * 取景 / 相机调试探针（P5.2 第三十八片）。
 *
 * <p>这一批探针直接改镜头，所以用例钉的是**口径**而不是"能不能跑"：</p>
 * <ul>
 *   <li>名字与数量不能变（`e2e/tools/*.mjs` 与截图脚本按名调用）；</li>
 *   <li>`__bwwLook` 按当前视角模式夹俯仰，`__bwwLookAt` 用固定范围（要能平着看匾额）——
 *       两者上限接近、下限差 0.65 弧度，混用就会"设了机位但相机钻到地下"；</li>
 *   <li>`__bwwScreenOf` 用的是相机投影 + 画布矩形，不是 innerWidth/Height；</li>
 *   <li>射线只对 Mesh 求交：把 Sprite 放进场景不能让它出现在结果里。</li>
 * </ul>
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { installCameraProbes, type CameraProbeDeps, type CameraRig } from './city-debug-camera';
import type { CameraMode } from './orbit';

const PROBE_NAMES = [
  '__bwwCamera',
  '__bwwScreenOf',
  '__bwwLookAt',
  '__bwwFreeCam',
  '__bwwFreeCamOff',
  '__bwwRaycast',
  '__bwwLook',
  '__bwwView',
  '__bwwSetView',
  '__bwwDrawCalls',
];

/** 画布替身：只给矩形，探针只需要它把 NDC 换回像素 */
function fakeCanvas(): HTMLElement {
  return {
    getBoundingClientRect: () => ({ left: 10, top: 20, width: 1000, height: 500 }),
  } as unknown as HTMLElement;
}

function harness(overrides: Partial<CameraProbeDeps> = {}) {
  const camera = new THREE.PerspectiveCamera(52, 2, 0.4, 4000);
  camera.position.set(0, 0, 0);
  camera.updateMatrixWorld();
  const scene = new THREE.Scene();
  const cam: CameraRig = { yaw: 0.2, pitch: 0.44, dist: 16, rise: 0 };

  let mode: CameraMode = 'third';
  let avatarVisible = true;
  let freeCam = false;
  let playerY = 0;
  const calls: string[] = [];

  const target: Record<string, unknown> = { keepMe: true };
  const names = installCameraProbes(target, {
    camera,
    canvas: fakeCanvas(),
    scene,
    cam,
    playerY: () => playerY,
    terrainHeight: () => 0,
    viewMode: () => mode,
    toggleView: () => {
      mode = mode === 'third' ? 'first' : 'third';
      avatarVisible = mode === 'third';
      calls.push(`toggle:${mode}`);
    },
    avatarVisible: () => avatarVisible,
    setFreeCam: (on) => {
      freeCam = on;
      calls.push(`freeCam:${on}`);
    },
    ...overrides,
  });

  return {
    target: target as Record<string, (...args: unknown[]) => unknown>,
    names,
    camera,
    scene,
    cam,
    calls,
    get mode() {
      return mode;
    },
    get freeCam() {
      return freeCam;
    },
    setPlayerY: (value: number) => {
      playerY = value;
    },
  };
}

describe('相机探针安装', () => {
  it('挂齐十支探针，名字不变，且不动目标上已有的键', () => {
    const h = harness();
    expect(h.names).toEqual(PROBE_NAMES);
    for (const name of PROBE_NAMES) {
      expect(typeof h.target[name]).toBe('function');
    }
    expect(h.target.keepMe).toBe(true);
  });
});

describe('__bwwView / __bwwSetView', () => {
  it('读数取自此刻的相机与角色，不是安装时的快照', () => {
    const h = harness();
    h.camera.position.y = 3.5;
    h.setPlayerY(1.25);
    h.cam.yaw = 0.1234;
    h.cam.pitch = 0.5;
    h.cam.dist = 12.345;

    expect(h.target.__bwwView()).toEqual({
      mode: 'third',
      yaw: 0.123,
      pitch: 0.5,
      dist: 12.35,
      avatarVisible: true,
      cameraY: 3.5,
      playerY: 1.25,
    });
  });

  it('切到同一个模式不触发往返，切到不同模式只切一次', () => {
    const h = harness();
    expect(h.target.__bwwSetView('third')).toBe('third');
    expect(h.calls).toEqual([]);

    expect(h.target.__bwwSetView('first')).toBe('first');
    expect(h.calls).toEqual(['toggle:first']);
    // 第一人称角色必须藏起来（否则看到自己后脑勺内壁）
    expect((h.target.__bwwView() as { avatarVisible: boolean }).avatarVisible).toBe(false);
  });
});

describe('__bwwLook（按模式夹俯仰）', () => {
  it('第三人称：负俯仰被抬到平视下限，机距不小于 3 米，rise 归零', () => {
    const h = harness();
    h.cam.rise = 7;
    h.target.__bwwLook(0.5, -1, 1);
    expect(h.cam.yaw).toBe(0.5);
    expect(h.cam.pitch).toBe(0.05);
    expect(h.cam.dist).toBe(3);
    expect(h.cam.rise).toBe(0);
  });

  it('第一人称允许抬头（负俯仰），且 yaw 会夹回 ±π', () => {
    const h = harness();
    h.target.__bwwSetView('first');
    h.target.__bwwLook(Math.PI * 2 + 0.3, -1, 20);
    expect(h.cam.yaw).toBeCloseTo(0.3, 10);
    expect(h.cam.pitch).toBeCloseTo(-1, 10);
    expect(h.cam.dist).toBe(20);
  });

  it('传了非数字的角度时不动对应参数（脚本可以只改一个）', () => {
    const h = harness();
    h.target.__bwwLook(0.9, undefined as unknown as number, undefined as unknown as number);
    expect(h.cam.yaw).toBe(0.9);
    expect(h.cam.pitch).toBe(0.44);
    expect(h.cam.dist).toBe(16);
  });
});

describe('__bwwLookAt（取景抬升）', () => {
  it('允许平视/略微仰视，并能把环绕点抬到高处看匾额', () => {
    const h = harness();
    h.target.__bwwLookAt(0.7, -0.9, 40, 6);
    expect(h.cam.yaw).toBe(0.7);
    expect(h.cam.pitch).toBe(-0.6);
    expect(h.cam.dist).toBe(40);
    expect(h.cam.rise).toBe(6);
  });

  it('俯仰上限 1.15，机距下限 3 米', () => {
    const h = harness();
    h.target.__bwwLookAt(0, 2, 1);
    expect(h.cam.pitch).toBe(1.15);
    expect(h.cam.dist).toBe(3);
    expect(h.cam.rise).toBe(0);
  });
});

describe('__bwwCamera / __bwwFreeCam', () => {
  it('读的是相机实时世界坐标', () => {
    const h = harness();
    h.camera.position.set(3, 12, -8);
    expect(h.target.__bwwCamera()).toEqual({ x: 3, y: 12, z: -8 });
  });

  it('自由相机开时把机位摆到指定点并看向目标，关时交还跟随逻辑', () => {
    const h = harness();
    h.target.__bwwFreeCam(10, 20, 30, 0, 1, 0);
    expect(h.freeCam).toBe(true);
    expect(h.camera.position.toArray()).toEqual([10, 20, 30]);
    // lookAt 之后相机应朝 +Y 反向（从 (10,20,30) 看向 (0,1,0)）：视线方向点积为负
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(h.camera.quaternion);
    expect(forward.dot(new THREE.Vector3(-10, -19, -30).normalize())).toBeGreaterThan(0.99);

    h.target.__bwwFreeCamOff();
    expect(h.freeCam).toBe(false);
    expect(h.calls).toEqual(['freeCam:true', 'freeCam:false']);
  });
});

describe('__bwwScreenOf', () => {
  it('把世界点投到画布像素，并带上矩形偏移', () => {
    const h = harness();
    // 相机在原点看向 -Z：正前方的点落在画面正中
    const at = h.target.__bwwScreenOf(0, -10) as { x: number; y: number; front: boolean };
    expect(at.x).toBeCloseTo(10 + 500, 6);
    expect(at.y).toBeCloseTo(20 + 250, 6);
    expect(at.front).toBe(true);
  });

  it('相机背后的点 front 为 false（不能拿它当可点位置）', () => {
    const h = harness();
    const behind = h.target.__bwwScreenOf(0, 10) as { front: boolean };
    expect(behind.front).toBe(false);
  });
});

describe('__bwwRaycast', () => {
  it('按距离报出命中的 Mesh 名字，Sprite 不入候选（它的 raycast 会读未初始化的 matrixWorld）', () => {
    const h = harness();
    const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
    box.name = 'test-box';
    box.position.set(0, 0, -5);
    h.scene.add(box);
    h.scene.add(new THREE.Sprite(new THREE.SpriteMaterial()));
    h.scene.updateMatrixWorld(true);

    const hits = h.target.__bwwRaycast(0, 0, -5) as string[];
    /* 盒子是实心几何：射线穿进去一个面、出来一个面，探针照实报两条——「被谁挡着」
       需要的是最近的那条，所以只钉第一条与"候选里没有 Sprite"。 */
    expect(hits[0]).toBe('test-box@4.50');
    expect(hits.every((hit) => hit.startsWith('test-box@'))).toBe(true);
  });

  it('没命中就返回空数组（不是 null，脚本会直接 .length）', () => {
    const h = harness();
    expect(h.target.__bwwRaycast(0, 0, -50)).toEqual([]);
  });
});

describe('__bwwDrawCalls', () => {
  it('把绘制数归到顶层容器，并带出视锥外的 mesh 数（可和场景总量对账）', () => {
    const h = harness();
    const group = new THREE.Group();
    group.name = 'static-city';
    const near = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
    const far = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
    /* 相机在原点、near=0.4、far=4000：放在相机背后 50 米的一定在视锥外 */
    far.position.set(0, 0, 50);
    group.add(near, far);
    h.scene.add(group);

    const res = h.target.__bwwDrawCalls() as {
      total: number;
      culled: boolean;
      entries: { name: string; draws: number; meshes: number }[];
    };
    expect(res.culled).toBe(true);
    expect(res.total).toBe(1);
    expect(res.entries[0].name).toBe('static-city');
    expect(res.entries[0].draws).toBe(1);
    expect(res.entries[0].meshes).toBe(2);
  });
});
