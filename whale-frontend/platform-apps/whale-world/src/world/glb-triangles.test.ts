import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  glbMaterialNames,
  glbTriangleCount,
  glbTrianglesOf,
  parseGlbJson,
} from './glb-triangles';

/** 手工拼一个最小 GLB：两个 primitive（一个带索引、一个不带），用来钉住数法 */
function tinyGlb(): Uint8Array {
  const json = {
    asset: { version: '2.0' },
    accessors: [{ count: 6 }, { count: 9 }, { count: 4, name: 'pos' }],
    materials: [{ name: 'trunk' }, { name: 'leaf' }],
    meshes: [
      {
        primitives: [
          { attributes: { POSITION: 2 }, indices: 0 },
          { attributes: { POSITION: 1 } },
          { attributes: { POSITION: 2 }, indices: 1 },
        ],
      },
    ],
  };
  const body = new TextEncoder().encode(JSON.stringify(json));
  const padded = new Uint8Array(Math.ceil(body.length / 4) * 4).fill(0x20);
  padded.set(body);
  const out = new Uint8Array(12 + 8 + padded.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, out.length, true);
  view.setUint32(12, padded.length, true);
  view.setUint32(16, 0x4e4f534a, true);
  out.set(padded, 20);
  return out;
}

describe('glb-triangles', () => {
  it('按索引访问器数面；没有索引就按 POSITION 数', () => {
    // 6/3 + 9/3 + 9/3 = 2 + 3 + 3
    expect(glbTriangleCount(tinyGlb())).toBe(8);
  });

  it('读出材质名（换装按材质名分组，名字丢了就静默不换）', () => {
    expect(glbMaterialNames(tinyGlb())).toEqual(['trunk', 'leaf']);
  });

  it('没有 meshes 时是 0，而不是 undefined', () => {
    expect(glbTrianglesOf({})).toBe(0);
  });

  it('不是 GLB 就直接抛错，不静默返回 0', () => {
    expect(() => parseGlbJson(new Uint8Array(24))).toThrow(/GLB/);
  });

  it('真资产可读（tree.glb 能被解析出正数面数）', () => {
    const bytes = readFileSync(
      fileURLToPath(new URL('../../public/assets/models/tree.glb', import.meta.url)),
    );
    expect(glbTriangleCount(bytes)).toBeGreaterThan(0);
  });
});
