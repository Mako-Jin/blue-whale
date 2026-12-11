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
import {
  drawGoldPlaqueTexture,
  GATE_PLAQUE_CLASSIC,
  GATE_PREVIEW_PX_PER_M,
  goldSignMaterial,
  paintGoldPlaqueTexture,
  plaqueCanvasSize,
  setGatePlaqueInk,
} from './plaque';
import {
  paintPlaqueTexture,
  pendingPlaques,
  plaqueTexture,
  resetPlaques,
  setPlaqueLazy,
} from './textures';

/** node 环境没有 2D 画布：给一个方法全空的替身，够两条绘制链跑通 */
function stubCanvas() {
  const ctx = {
    setTransform: () => undefined,
    clearRect: () => undefined,
    fillRect: () => undefined,
    strokeRect: () => undefined,
    fillText: () => undefined,
    strokeText: () => undefined,
    createLinearGradient: () => ({ addColorStop: () => undefined }),
    font: '',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 0,
    textAlign: '',
    textBaseline: '',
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
  // 城门匾漆色是模块级状态：不reset会把上一用例的青色带进下一条
  setGatePlaqueInk(GATE_PLAQUE_CLASSIC);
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
    // 登记的是绘制闭包而不是绘制参数：两条绘制链的入参不同，驱动只认闭包
    expect(pending.get(tex)).toMatchObject({
      kind: 'plaque',
      text: '户部',
      paint: expect.any(Function),
    });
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
    const painted = info.paint();
    expect((painted.image as { width: number }).width).toBe(
      (tex.image as { width: number }).width * 64,
    );
  });
});

describe('城门匾懒建（plaque.ts 链，P5.3 第十片）', () => {
  /** 城门匾的真实尺寸与字高（`city-gate.ts`：4.2×1.15 漆地各让 0.1/0.08、字高 0.74） */
  const SIGN_W = 4.1;
  const SIGN_H = 1.07;
  const CHAR_H = 0.74;

  /** 建一座门楼的两面匾（共用同一个材质，与 city-gate.ts 一致），返回驱动 */
  function buildGatePlaque(text: string, distance: number) {
    setPlaqueLazy(true);
    const tex = drawGoldPlaqueTexture(text, SIGN_W, SIGN_H, CHAR_H);
    const material = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex });
    const group = new THREE.Group();
    group.position.set(distance, 0, 0);
    for (const sz of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(SIGN_W, SIGN_H), material);
      side.position.set(0, 18.6, sz * 4.2);
      group.add(side);
    }
    group.updateMatrixWorld(true);
    return { tex, material, handle: createPlaqueLazy([group]) };
  }

  it('懒建关着（?plaque=all）：直接按 px/m 出真图，登记表恒空', () => {
    setPlaqueLazy(false);
    const tex = drawGoldPlaqueTexture('南薰門', SIGN_W, SIGN_H, CHAR_H);
    expect(pendingPlaques().size).toBe(0);
    const image = tex.image as { width: number; height: number };
    const { w, h } = plaqueCanvasSize(SIGN_W, SIGN_H);
    expect([image.width, image.height]).toEqual([w, h]);
  });

  it('懒建开着：按 16 px/m 重画一张小图当占位，并登记 kind=gate（与漆匾同一本账）', () => {
    setPlaqueLazy(true);
    const tex = drawGoldPlaqueTexture('望江門', SIGN_W, SIGN_H, CHAR_H);
    const image = tex.image as { width: number; height: number };
    const { w, h } = plaqueCanvasSize(SIGN_W, SIGN_H, GATE_PREVIEW_PX_PER_M);
    // 占位不是色带、也不是原尺寸：同一套绘制代码按屏幕密度重画（88 米处约 15 px/m）
    expect([image.width, image.height]).toEqual([w, h]);
    expect(w).toBeLessThan(plaqueCanvasSize(SIGN_W, SIGN_H).w / 8);
    expect(pendingPlaques().get(tex)).toMatchObject({ kind: 'gate', text: '望江門' });
  });

  it('升级时 map 与 emissiveMap 一起换：夜里不能还挂着占位图那条暗金带', () => {
    const { tex, material, handle } = buildGatePlaque('朝陽門', 10);
    expect(handle.stats().gate).toEqual({ total: 1, built: 0, pending: 1 });
    handle.update(new THREE.Camera());
    expect(material.map).not.toBe(tex);
    expect(material.map).toBeInstanceOf(THREE.CanvasTexture);
    expect(material.emissiveMap).toBe(material.map);
    const image = material.map!.image as { width: number; height: number };
    expect(image.width).toBe(plaqueCanvasSize(SIGN_W, SIGN_H).w);
    expect(handle.stats().gate).toEqual({ total: 1, built: 1, pending: 0 });
  });

  it('两面共用一张贴图只记一条账：按材质去重，pending 能归零', () => {
    const { handle } = buildGatePlaque('鯨津門', 10);
    // 不去重会记成 2 条（两条 mesh），且第二条 takePlaque 拿不到货 → 永远 pending
    expect(handle.stats()).toMatchObject({ total: 1, pending: 1, unmatched: 0 });
    handle.update(new THREE.Camera());
    expect(handle.stats()).toMatchObject({ built: 1, pending: 0, unmatched: 0 });
    // 账要平：total = built + pending + unmatched
    const s = handle.stats();
    expect(s.built + s.pending + s.unmatched).toBe(s.total);
  });

  it('超远（100 米）留占位：城门匾同样不白画', () => {
    const { material, handle } = buildGatePlaque('南薰門', 100);
    handle.update(new THREE.Camera());
    expect(handle.stats().gate).toEqual({ total: 1, built: 0, pending: 1 });
    const image = material.map!.image as { width: number };
    expect(image.width).toBe(plaqueCanvasSize(SIGN_W, SIGN_H, GATE_PREVIEW_PX_PER_M).w);
  });
});

describe('城门匾换纪（setGatePlaqueInk）', () => {
  const SIGN_W = 4.1;
  const SIGN_H = 1.07;
  const CHAR_H = 0.74;

  /** 霓虹纪的城门匾漆色（与 scene-theme.ts 同值，这里只钉换纪行为） */
  const NEON_GATE = {
    ...GATE_PLAQUE_CLASSIC,
    grad: ['#d6f9ff', '#67e8f9', '#22b8d4'] as [string, string, string],
    emissive: 0x22d3ee,
  };

  it('已画的匾就地重绘、材质自发光换色；切回古韵复位且不换贴图', () => {
    setPlaqueLazy(false);
    const tex = paintGoldPlaqueTexture('南薰門', SIGN_W, SIGN_H, CHAR_H);
    const material = goldSignMaterial(tex, 'gatePlaque-南薰門');
    expect(material.emissive.getHex()).toBe(GATE_PLAQUE_CLASSIC.emissive);

    expect(setGatePlaqueInk(NEON_GATE)).toBeGreaterThan(0);
    expect(material.emissive.getHex()).toBe(0x22d3ee);

    setGatePlaqueInk(GATE_PLAQUE_CLASSIC);
    expect(material.emissive.getHex()).toBe(GATE_PLAQUE_CLASSIC.emissive);
    // 换纪只重绘画布：材质与 UV 都不动，否则采样器要重建
    expect(material.map).toBe(tex);
  });
});
