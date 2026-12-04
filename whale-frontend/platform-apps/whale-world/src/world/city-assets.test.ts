import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  HALL_MODEL_FILES,
  MODEL_BASE,
  createSwapBatch,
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
    geo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3),
    );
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
