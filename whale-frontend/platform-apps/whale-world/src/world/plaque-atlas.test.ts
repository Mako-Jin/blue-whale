/**
 * 殿匾图集合批（P5.3 第廿一片）单测。
 *
 * <p>钉四类契约：① 合批前提（所有匾必须指向同一个材质对象，否则
 * `batchStaticContainer` 按 uuid 分桶时并不到一起）；② UV 重映射的正确性
 * （分区坐标 + CanvasTexture 的 V 翻转，错一格就贴到邻居匾上）；③ 显存与懒建账
 * （旧的单张材质/贴图必须释放、占位图要从登记表取走，否则图集之外还留一份，
 * 且 plaque-lazy 会把它们记成 unmatched）；④ i18n（换语言整张重画，与单张匾同口径）。</p>
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { atlasizePlaques, atlasTileSize } from './plaque-atlas';
import {
  PLAQUE_CLASSIC_COLORS,
  PLAQUE_DESIGN,
  pendingPlaques,
  plaqueTexture,
  resetPlaques,
  reskinLivePlaques,
  setPlaqueLazy,
} from './textures';
import { setTextureQuality } from './texture-quality';

/** node 没有 2D 画布：记录 fillText 的题字与 transform，够验绘制路径 */
function stubCanvas() {
  const calls: string[] = [];
  const ctx = {
    save: () => undefined,
    restore: () => undefined,
    translate: () => undefined,
    scale: () => undefined,
    setTransform: () => undefined,
    fillRect: () => undefined,
    strokeRect: () => undefined,
    fillText: (t: string) => calls.push(t),
    font: '',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 0,
    textAlign: '',
    textBaseline: '',
  };
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ctx,
  };
  return { canvas, ctx, calls };
}

beforeEach(() => {
  setTextureQuality('mid');
  setPlaqueLazy(false);
  resetPlaques();
  vi.stubGlobal('document', { createElement: () => stubCanvas().canvas });
});

afterEach(() => {
  setTextureQuality('mid');
  setPlaqueLazy(false);
  resetPlaques();
  vi.unstubAllGlobals();
});

/** 建一块带题字的匾面片（题字存在 mesh 上，与 palace.ts 一致） */
function plaqueMesh(text: string): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 2.1), new THREE.MeshBasicMaterial());
  mesh.userData.plaque = mesh;
  mesh.userData.plaqueText = text;
  return mesh;
}

describe('atlasTileSize', () => {
  it('中档 = 设计尺寸 512×200（与单张匾同一档，图集不额外放大/缩小）', () => {
    expect(atlasTileSize()).toEqual({ w: PLAQUE_DESIGN.w, h: PLAQUE_DESIGN.h });
  });

  it('低档按贴图档位缩（图集跟着降，不与单张口径脱钩）', () => {
    setTextureQuality('low');
    const tile = atlasTileSize();
    expect(tile.w).toBeLessThan(PLAQUE_DESIGN.w);
    expect(tile.h).toBeLessThan(PLAQUE_DESIGN.h);
    expect(tile.w / PLAQUE_DESIGN.w).toBeCloseTo(tile.h / PLAQUE_DESIGN.h, 1);
  });
});

describe('atlasizePlaques', () => {
  it('无匾时不建图集：空句柄、纹理尺寸 0', () => {
    const handle = atlasizePlaques(new THREE.Group());
    expect(handle.stats()).toMatchObject({ tiles: 0, width: 0, height: 0 });
    expect((handle.texture.image as { width: number }).width).toBe(0);
  });

  it('图集尺寸 = 分区 × 列/行；统计如实报块数', () => {
    const group = new THREE.Group();
    for (const n of ['户部', '吏部', '礼部', '兵部', '刑部', '工部', '杏坛', '典籍', '学园']) {
      group.add(plaqueMesh(n));
    }
    const handle = atlasizePlaques(group, 4);
    const tile = atlasTileSize();
    expect(handle.stats()).toEqual({
      tiles: 9,
      width: tile.w * 4,
      height: tile.h * 3, // ceil(9/4) = 3 行
      materialName: 'bww-plaque-atlas',
    });
  });

  it('合批前提：所有匾指向同一个共享材质，旧材质被释放', () => {
    const group = new THREE.Group();
    const a = plaqueMesh('甲');
    const b = plaqueMesh('乙');
    const oldA = a.material as THREE.MeshBasicMaterial;
    const oldB = b.material as THREE.MeshBasicMaterial;
    const disposeA = vi.spyOn(oldA, 'dispose');
    const disposeB = vi.spyOn(oldB, 'dispose');
    group.add(a, b);

    const handle = atlasizePlaques(group, 2);
    expect(a.material).toBe(handle.material);
    expect(b.material).toBe(handle.material);
    expect(disposeA).toHaveBeenCalledOnce();
    expect(disposeB).toHaveBeenCalledOnce();
  });

  it('UV 重映射到各自分区，V 翻转（canvas 顶行 = UV v=1）', () => {
    const group = new THREE.Group();
    const a = plaqueMesh('左');
    const b = plaqueMesh('右');
    group.add(a, b);
    atlasizePlaques(group, 2);
    const tile = atlasTileSize();
    expect(tile.w).toBeGreaterThan(0); // 分区有效（图集尺寸 = tile.w×2 × tile.h×1）

    const uvA = a.geometry.attributes.uv as THREE.BufferAttribute;
    const uvB = b.geometry.attributes.uv as THREE.BufferAttribute;
    const usA = [uvA.getX(0), uvA.getX(1), uvA.getX(2), uvA.getX(3)];
    const usB = [uvB.getX(0), uvB.getX(1), uvB.getX(2), uvB.getX(3)];
    // 左匾在分区 0：u ∈ [0, 0.5]
    expect(Math.min(...usA)).toBeCloseTo(0, 5);
    expect(Math.max(...usA)).toBeCloseTo(0.5, 5);
    // 右匾在分区 1：u ∈ [0.5, 1]
    expect(Math.min(...usB)).toBeCloseTo(0.5, 5);
    expect(Math.max(...usB)).toBeCloseTo(1, 5);
    // 单行图集：v 仍覆盖整幅 0..1（PlaneGeometry 的 4 个顶点角落）
    const vs = [uvA.getY(0), uvA.getY(1), uvA.getY(2), uvA.getY(3)];
    expect(Math.min(...vs)).toBeCloseTo(0, 5);
    expect(Math.max(...vs)).toBeCloseTo(1, 5);
  });

  it('relabel 重画整张图集：贴图的 needsUpdate 被置位（换语言整张重出）', () => {
    const group = new THREE.Group();
    group.add(plaqueMesh('户部'), plaqueMesh('工部'));
    const handle = atlasizePlaques(group, 2);
    let updates = 0;
    Object.defineProperty(handle.texture, 'needsUpdate', {
      set: () => {
        updates += 1;
      },
      configurable: true,
    });
    handle.relabel();
    expect(updates).toBeGreaterThanOrEqual(1);
  });

  it('reskin 换两色重画图集；同色重复调用不白重画（换纪来回不抖）', () => {
    const group = new THREE.Group();
    group.add(plaqueMesh('户部'));
    const handle = atlasizePlaques(group, 1);
    let updates = 0;
    Object.defineProperty(handle.texture, 'needsUpdate', {
      set: () => {
        updates += 1;
      },
      configurable: true,
    });
    handle.reskin('#0b1424', '#22d3ee');
    expect(updates).toBe(1);
    handle.reskin('#0b1424', '#22d3ee');
    expect(updates).toBe(1);
    handle.reskin(PLAQUE_CLASSIC_COLORS.bg, PLAQUE_CLASSIC_COLORS.fg);
    expect(updates).toBe(2);
  });

  it('单张匾就地重绘：返回张数，且始终是同一张贴图（材质与 UV 不动）', () => {
    const tex = plaqueTexture('鼓楼');
    expect(reskinLivePlaques('#0b1424', '#22d3ee')).toBe(1);
    expect(reskinLivePlaques(PLAQUE_CLASSIC_COLORS.bg, PLAQUE_CLASSIC_COLORS.fg)).toBe(1);
    expect(tex).toBeInstanceOf(THREE.CanvasTexture);
  });

  it('只认带题字的面片：普通 mesh 与没有 plaqueText 的空壳都不进图集', () => {
    const group = new THREE.Group();
    group.add(plaqueMesh('匾'));
    const plain = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
    group.add(plain);
    // 换模前的殿组会在组上挂 userData.plaque，但网格本身没有题字 —— 不该被收
    const shell = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial());
    shell.userData.plaque = shell;
    group.add(shell);
    const handle = atlasizePlaques(group, 4);
    expect(handle.stats().tiles).toBe(1);
    expect(plain.material).not.toBe(handle.material);
    expect(shell.material).not.toBe(handle.material);
  });

  it('旧贴图随材质释放，并从懒建登记表取走（不给 plaque-lazy 留 unmatched 账）', () => {
    setPlaqueLazy(true);
    const group = new THREE.Group();
    const mesh = plaqueMesh('甲');
    const placeholder = plaqueTexture('甲');
    (mesh.material as THREE.MeshBasicMaterial).map = placeholder;
    const disposeMap = vi.spyOn(placeholder, 'dispose');
    expect(pendingPlaques().has(placeholder)).toBe(true);
    group.add(mesh);

    const handle = atlasizePlaques(group, 1);
    expect(mesh.material).toBe(handle.material);
    expect(pendingPlaques().has(placeholder)).toBe(false);
    expect(disposeMap).toHaveBeenCalledOnce();
  });
});
