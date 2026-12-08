import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  HALL_MODEL_FILES,
  MODEL_BASE,
  createMergePool,
  createSwapBatch,
  flushMergePool,
  geometrySignature,
  materialSignature,
  pushMergeGeometry,
  regSwap,
  reprojectBoxUV,
} from './city-assets';
import { MAIN_HALL, PALACES, SIDE_HALLS } from './layout';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODELS_DIR = path.resolve(HERE, '../../public/assets/models');

function uvRange(geo: THREE.BufferGeometry): { u: [number, number]; v: [number, number] } {
  const uv = geo.attributes.uv;
  let uMin = Infinity;
  let uMax = -Infinity;
  let vMin = Infinity;
  let vMax = -Infinity;
  for (let i = 0; i < uv.count; i++) {
    uMin = Math.min(uMin, uv.getX(i));
    uMax = Math.max(uMax, uv.getX(i));
    vMin = Math.min(vMin, uv.getY(i));
    vMax = Math.max(vMax, uv.getY(i));
  }
  return { u: [uMin, uMax], v: [vMin, vMax] };
}

describe('reprojectBoxUV', () => {
  it('把盒面 UV 重铺成「世界米 / meters」，不再被拉成 0..1', () => {
    const geo = new THREE.BoxGeometry(8, 4, 6);
    const before = uvRange(geo);
    // 原生 BoxGeometry 每个面都是 0..1
    expect(before.u).toEqual([0, 1]);

    reprojectBoxUV(geo, 4);
    const after = uvRange(geo);
    // 8 米宽 / 4 米一循环 = 2 个循环；6 米深 = 1.5 个循环
    expect(after.u[1] - after.u[0]).toBeCloseTo(2, 5);
    expect(after.v[1] - after.v[0]).toBeCloseTo(1.5, 5);
  });

  it('密度与 meters 成反比（4 米一循环 vs 2 米一循环）', () => {
    const a = new THREE.BoxGeometry(8, 1, 8);
    const b = new THREE.BoxGeometry(8, 1, 8);
    reprojectBoxUV(a, 4);
    reprojectBoxUV(b, 2);
    const ra = uvRange(a);
    const rb = uvRange(b);
    expect((rb.u[1] - rb.u[0]) / (ra.u[1] - ra.u[0])).toBeCloseTo(2, 5);
  });

  it('非正数 meters 不动物理，避免出现 NaN UV', () => {
    const geo = new THREE.BoxGeometry(2, 2, 2);
    reprojectBoxUV(geo, 0);
    expect(uvRange(geo).u).toEqual([0, 1]);
  });

  it('缺少 normal/uv 属性时静默返回，不抛异常', () => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
    expect(() => reprojectBoxUV(geo, 4)).not.toThrow();
  });
});

describe('HALL_MODEL_FILES 注册表', () => {
  it('布局里每一座殿 / 坊 / 台都有模型（新增建筑不得漏登记）', () => {
    const layoutKeys = [MAIN_HALL, ...SIDE_HALLS, ...PALACES].map((h) => h.nodeKey);
    const missing = layoutKeys.filter((key) => !HALL_MODEL_FILES[key]);
    expect(missing).toEqual([]);
  });

  it('注册表里的 GLB 在 public/assets/models 下真实存在', () => {
    const files = new Set(fs.readdirSync(MODELS_DIR));
    const missing = [...new Set(Object.values(HALL_MODEL_FILES))].filter((f) => !files.has(f));
    expect(missing).toEqual([]);
  });

  it('MODEL_BASE 以 /assets/models 结尾（BASE_URL 无尾斜杠时不得拼出 /worldassets）', () => {
    expect(MODEL_BASE.endsWith('/assets/models')).toBe(true);
    expect(MODEL_BASE).not.toContain('//');
  });
});

describe('regSwap', () => {
  it('未注册的 nodeKey 返回 false 且不入批（避免加载 404 资产）', () => {
    const batch = createSwapBatch();
    const strip = new THREE.Group();
    expect(regSwap(batch, 'no-such-hall', 0, 1, 2, strip)).toBe(false);
    expect(batch.size).toBe(0);
  });

  it('同一资产的多个实例合并到一条，且矩阵带朝向与位置', () => {
    const batch = createSwapBatch();
    const a = new THREE.Group();
    const b = new THREE.Group();
    expect(regSwap(batch, 'shumi-hall', 0, 10, 20, a)).toBe(true);
    expect(regSwap(batch, 'duzhi-hall', Math.PI / 2, -10, 20, b)).toBe(true);

    const list = batch.get('side-hall.glb');
    expect(list).toHaveLength(2);
    const p = new THREE.Vector3();
    list![0].matrix.decompose(p, new THREE.Quaternion(), new THREE.Vector3());
    expect(p.x).toBeCloseTo(10, 6);
    expect(p.z).toBeCloseTo(20, 6);
  });

  it('匾额作为 keep 保留（换模不得把 i18n 匾额一起剥掉）', () => {
    const batch = createSwapBatch();
    const strip = new THREE.Group();
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1, 1));
    strip.userData.plaque = plaque;
    regSwap(batch, 'hubu-hall', 0, 0, 0, strip);
    expect(batch.get('hall-hubu.glb')![0].keep).toBe(plaque);
  });
});

/* ---------------------------------------------------------------------------
 * 跨文件合批池（P5.3 第十五片）：皇城 134 次绘制里约 120 次来自
 * 「20 个 GLB × 6 材质，每个文件各自 new 一套材质、按材质对象永远合不到一起」。
 * 池子按「外观签名 + 几何形态签名」跨文件分桶。
 * ------------------------------------------------------------------------- */

/** 造材质：同参数不同对象——GLTFLoader 每次 load 就是这个样子 */
const mat = (name: string, color: number) =>
  new THREE.MeshBasicMaterial({ name, color, side: THREE.DoubleSide });

const box = () => new THREE.BoxGeometry(1, 1, 1);

describe('materialSignature', () => {
  it('同参数不同对象签名相同（这才是能跨文件并的前提）', () => {
    expect(materialSignature(mat('stone', 0xffffff))).toBe(
      materialSignature(mat('stone', 0xffffff)),
    );
  });

  it('同名不同色必须拆开（body_red / roof 每殿各染一色，按名字并会全城一个色）', () => {
    const a = materialSignature(mat('body_red', 0x8a2a2a));
    const b = materialSignature(mat('body_red', 0x6a3a30));
    expect(a).not.toBe(b);
  });

  it('贴图不同必须拆开（否则两套贴图会互相顶掉）', () => {
    const a = mat('wall', 0xffffff);
    const b = mat('wall', 0xffffff);
    a.map = new THREE.Texture();
    expect(materialSignature(a)).not.toBe(materialSignature(b));
  });
});

describe('geometrySignature', () => {
  it('属性集合不同即不同桶（mergeGeometries 要求属性一致）', () => {
    const withUv = box();
    const noUv = box();
    noUv.deleteAttribute('uv');
    expect(geometrySignature(withUv)).not.toBe(geometrySignature(noUv));
  });

  it('有索引与无索引不同桶', () => {
    const indexed = box();
    const plain = box().toNonIndexed();
    expect(geometrySignature(indexed)).not.toBe(geometrySignature(plain));
  });
});

describe('MergePool 跨文件合批', () => {
  it('同材质同形态跨文件并成 1 个 mesh，来源全部记在 userData.sources', () => {
    const root = new THREE.Group();
    const pool = createMergePool(root);
    pushMergeGeometry(pool, mat('stone', 0xffffff), box(), 'hall-hubu.glb');
    pushMergeGeometry(pool, mat('stone', 0xffffff), box(), 'main-hall.glb');
    pushMergeGeometry(pool, mat('stone', 0xffffff), box(), 'side-hall.glb');
    const stats = flushMergePool(pool);

    expect(root.children).toHaveLength(1);
    expect(stats.meshes).toBe(1);
    expect(stats.before).toBe(3);
    expect(stats.saved).toBe(2);
    const mesh = root.children[0] as THREE.Mesh;
    expect(mesh.userData.sources).toEqual(
      expect.arrayContaining(['hall-hubu.glb', 'main-hall.glb', 'side-hall.glb']),
    );
    // 合并后顶点数应当是三份之和
    expect(mesh.geometry.attributes.position.count).toBe(3 * box().attributes.position.count);
  });

  it('不同色拆桶（每个殿的墙色 / 瓦色各自保留）', () => {
    const root = new THREE.Group();
    const pool = createMergePool(root);
    pushMergeGeometry(pool, mat('body_red', 0x8a2a2a), box(), 'hall-libu.glb');
    pushMergeGeometry(pool, mat('body_red', 0x6a3a30), box(), 'hall-hubu.glb');
    pushMergeGeometry(pool, mat('body_red', 0x9a4a40), box(), 'hall-xingtan.glb');
    const stats = flushMergePool(pool);
    expect(stats.meshes).toBe(3);
    expect(stats.saved).toBe(0);
  });

  it('同材质下几何形态不同：二次分组后各自合并，不硬并（硬并会返回 null 丢可见性）', () => {
    const root = new THREE.Group();
    const pool = createMergePool(root);
    const noUvA = box();
    noUvA.deleteAttribute('uv');
    const noUvB = box();
    noUvB.deleteAttribute('uv');
    pushMergeGeometry(pool, mat('stone', 0xffffff), box(), 'a.glb');
    pushMergeGeometry(pool, mat('stone', 0xffffff), noUvA, 'b.glb');
    pushMergeGeometry(pool, mat('stone', 0xffffff), noUvB, 'c.glb');
    const stats = flushMergePool(pool);
    expect(stats.meshes).toBe(2); // 带 uv 的 1 个 + 不带 uv 的 2 个并成 1 个
    expect(root.children).toHaveLength(2);
  });

  it('单元素桶不合并（省下的那次拷贝比一次 draw call 贵）', () => {
    const root = new THREE.Group();
    const pool = createMergePool(root);
    pushMergeGeometry(pool, mat('gold', 0xffcc33), box(), 'pavilion.glb');
    const stats = flushMergePool(pool);
    expect(root.children).toHaveLength(1);
    expect(stats.meshes).toBe(1);
    expect(stats.saved).toBe(0);
  });

  it('flush 幂等：重复调用不再挂第二遍', () => {
    const root = new THREE.Group();
    const pool = createMergePool(root);
    pushMergeGeometry(pool, mat('stone', 0xffffff), box(), 'a.glb');
    pushMergeGeometry(pool, mat('stone', 0xffffff), box(), 'b.glb');
    flushMergePool(pool);
    const before = root.children.length;
    expect(flushMergePool(pool)).toEqual({ meshes: 0, before: 0, saved: 0 });
    expect(root.children).toHaveLength(before);
  });

  it('flush 之后才到的几何独立挂上（兜底超时后的殿必须可见）', () => {
    const root = new THREE.Group();
    const pool = createMergePool(root);
    pushMergeGeometry(pool, mat('stone', 0xffffff), box(), 'a.glb');
    pushMergeGeometry(pool, mat('stone', 0xffffff), box(), 'b.glb');
    flushMergePool(pool);
    pushMergeGeometry(pool, mat('stone', 0xffffff), box(), 'late.glb');
    expect(root.children).toHaveLength(2);
    const late = root.children[1] as THREE.Mesh;
    expect(late.userData.sources).toEqual(['late.glb']);
  });

  it('合并网格带上投影与接收阴影（与逐文件合批口径一致）', () => {
    const root = new THREE.Group();
    const pool = createMergePool(root);
    pushMergeGeometry(pool, mat('stone', 0xffffff), box(), 'a.glb');
    pushMergeGeometry(pool, mat('stone', 0xffffff), box(), 'b.glb');
    flushMergePool(pool);
    const mesh = root.children[0] as THREE.Mesh;
    expect(mesh.castShadow).toBe(true);
    expect(mesh.receiveShadow).toBe(true);
  });
});
