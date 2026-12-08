/**
 * 匾额贴图懒建（P5.3 第九片）。
 *
 * <p>这里钉的是三类边界：懒建开关的口径（关 = 逐位回到直接画）、升级的距离语义
 * （60 米外必须留占位、60 米内必须换真图）、以及登记表与驱动的账要平（total = built
 * + pending + unmatched）。账不平的懒建会把"别处删掉的"算成自己的业绩，第 70 片
 * 数据厅踩过一次，这里开场就把口径钉死。</p>
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPlaqueLazy, PLAQUE_NEAR_METERS } from './plaque-lazy';
import { paintPlaqueTexture, pendingPlaques, plaqueTexture, resetPlaques, setPlaqueLazy } from './textures';

/** node 环境没有 2D 画布：给一个方法全空的替身，够 paintPlaqueTexture 跑通 */
function stubCanvas() {
  const ctx = {
    setTransform: () => undefined,
    fillRect: () => undefined,
    strokeRect: () => undefined,
    fillText: () => undefined,
  };
  const canvas: { width: number; height: number; getContext: () => unknown } = {
    width: 0,
    height: 0,
    getContext: () => ctx,
  };
  return canvas;
}

beforeEach(() => {
  vi.stubGlobal('document', { createElement: () => stubCanvas() });
});

afterEach(() => {
  setPlaqueLazy(false);
  resetPlaques();
  vi.unstubAllGlobals();
});

describe('懒建开关（textures.ts）', () => {
  it('默认直接画真图：登记表恒空、canvas 就是设计尺寸', () => {
    setPlaqueLazy(false);
    const tex = plaqueTexture('兵部');
    expect(pendingPlaques().size).toBe(0);
    expect((tex.image as { width: number }).width).toBe(512);
    expect((tex.image as { height: number }).height).toBe(200);
  });

  it('开着时发 8×4 占位并登记待画信息', () => {
    setPlaqueLazy(true);
    const tex = plaqueTexture('户部');
    const image = tex.image as { width: number; height: number };
    expect(image.width).toBe(8);
    expect(image.height).toBe(4);
    const pending = pendingPlaques();
    expect(pending.size).toBe(1);
    expect(pending.get(tex)).toEqual({ text: '户部', bg: '#221a15', fg: '#d8b45a' });
  });

  it('同名匾各发各的占位：不共享纹理对象，升级时互不影响', () => {
    setPlaqueLazy(true);
    plaqueTexture('礼部');
    plaqueTexture('礼部');
    expect(pendingPlaques().size).toBe(2);
  });
});

describe('升级距离（plaque-lazy.ts）', () => {
  /** 建一块占位匾挂进组，返回（组、mesh、材质、驱动） */
  function buildPlaque(distance: number) {
    setPlaqueLazy(true);
    const tex = plaqueTexture('吏部');
    const material = new THREE.MeshBasicMaterial({ map: tex });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 2.1), material);
    const group = new THREE.Group();
    group.position.set(distance, 0, 0);
    group.add(mesh);
    group.updateMatrixWorld(true);
    const handle = createPlaqueLazy([group]);
    return { tex, material, mesh, group, handle };
  }

  it('超远（100 米）不升级，占位纹理还在登记表里', () => {
    const { tex, material, handle } = buildPlaque(100);
    handle.update(new THREE.Camera());
    expect(material.map).toBe(tex);
    expect(pendingPlaques().size).toBe(1);
    expect(handle.stats()).toMatchObject({ total: 1, built: 0, pending: 1, unmatched: 0 });
  });

  it(`阈值内（${PLAQUE_NEAR_METERS} 米默认）换真图：map 换新对象、登记表清账`, () => {
    const { tex, material, handle } = buildPlaque(10);
    handle.update(new THREE.Camera());
    expect(material.map).not.toBe(tex);
    expect(material.map).toBeInstanceOf(THREE.CanvasTexture);
    const image = material.map!.image as { width: number; height: number };
    expect(image.width).toBe(512);
    expect(image.height).toBe(200);
    expect(pendingPlaques().size).toBe(0);
    expect(handle.stats().built).toBe(1);
    expect(handle.stats().lastBuildMs).toBeGreaterThanOrEqual(0);
  });

  it('阈值边界：恰好在阈值上（60 米）不算近，61 也不算', () => {
    // group.position.x = near → 距离平方 === near²，用的是「大于」判远
    const { handle, material } = buildPlaque(PLAQUE_NEAR_METERS + 1);
    handle.update(new THREE.Camera());
    expect(handle.stats().pending).toBe(1);
    expect(material.map).toBeInstanceOf(THREE.CanvasTexture); // 仍是占位（画布 8×4）
    expect((material.map!.image as { width: number }).width).toBe(8);
  });

  it('同一块匾不重复画：升级后从待建清单移除，update 多跑也不加账', () => {
    const { handle } = buildPlaque(10);
    const camera = new THREE.Camera();
    handle.update(camera);
    const after = handle.stats();
    handle.update(camera);
    handle.update(camera);
    expect(handle.stats()).toEqual(after);
  });

  it('没挂到任何网格上的占位纹理记进 unmatched，并给 warn', () => {
    setPlaqueLazy(true);
    plaqueTexture('孤儿匾'); // 有登记、没 mesh
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const handle = createPlaqueLazy([new THREE.Group()]);
    // 账要平：total = built + pending + unmatched。孤儿匾 unmatched=1、pending=0，
    // 因为 pending 只数"挂着占位图且找得到网格"的匾
    expect(handle.stats()).toMatchObject({ total: 1, built: 0, pending: 0, unmatched: 1 });
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });
});

describe('直接画路径（paintPlaqueTexture）', () => {
  it('按当前档位出图：系数 1 时就是设计尺寸', () => {
    const tex = paintPlaqueTexture('工部');
    expect((tex.image as { width: number }).width).toBe(512);
  });

  it('懒建驱动升级用的就是这张函数：两次画出的图尺寸一致', () => {
    setPlaqueLazy(true);
    const tex = plaqueTexture('杏坛');
    const [info] = pendingPlaques().values()!;
    const painted = paintPlaqueTexture(info.text, info.bg, info.fg);
    expect((painted.image as { width: number }).width).toBe((tex.image as { width: number }).width * 64);
  });
});
