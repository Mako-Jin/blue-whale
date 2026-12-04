import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  OUTER_NODE_KEYS,
  createOuterDecor,
  type OuterDecorMaterials,
  type OuterDecorSpec,
} from './outer-decor';

function mats(): OuterDecorMaterials {
  const make = (color: number) => new THREE.MeshStandardMaterial({ color });
  return {
    stone: make(0xd6cfbd),
    stoneDark: make(0x6b665c),
    wood: make(0x5d3a25),
    red: make(0x8f2f24),
    gold: make(0xc9a13a),
    lamp: new THREE.MeshBasicMaterial({ color: 0xff5a3c }),
  };
}

/** 九处的真实尺寸（与 city-layout.json 一致） */
const SPECS: OuterDecorSpec[] = [
  { nodeKey: 'yuefang-stage', w: 8, d: 6, scale: 0.72 },
  { nodeKey: 'yingxi-stage', w: 9, d: 7, scale: 0.75 },
  { nodeKey: 'qingyi-stage', w: 10, d: 7.5, scale: 0.75 },
  { nodeKey: 'youyi-stage', w: 9, d: 7, scale: 0.75 },
  { nodeKey: 'chuanxin-stage', w: 9, d: 7, scale: 0.75 },
  { nodeKey: 'yutu-stage', w: 9, d: 7, scale: 0.75 },
  { nodeKey: 'guanxing-stage', w: 9, d: 7, scale: 0.75 },
  { nodeKey: 'zhinang-stage', w: 9, d: 7, scale: 0.75 },
  { nodeKey: 'wenku-stage', w: 9, d: 7, scale: 0.75 },
];

describe('createOuterDecor 外城入口氛围件', () => {
  it('九处节点与布局表一一对应', () => {
    expect(SPECS.map((s) => s.nodeKey)).toEqual([...OUTER_NODE_KEYS]);
  });

  it('每处都补齐灯笼、招幌、石栏与主题小件', () => {
    for (const spec of SPECS) {
      const group = createOuterDecor(mats(), spec);
      expect(group.children.length).toBeGreaterThanOrEqual(24);
    }
  });

  it('所有顶点有限，且落在殿前庭的合理范围内', () => {
    for (const spec of SPECS) {
      const group = createOuterDecor(mats(), spec);
      const halfW = ((spec.w + 9) / 2) * spec.scale;
      const halfD = ((spec.d + 9) / 2) * spec.scale;
      const box = new THREE.Box3();
      for (const child of group.children) {
        const m = child as THREE.Mesh;
        const pos = m.geometry.getAttribute('position');
        expect(pos.count).toBeGreaterThan(0);
        for (let i = 0; i < pos.count; i += 1) {
          expect(Number.isFinite(pos.getX(i))).toBe(true);
          expect(Number.isFinite(pos.getY(i))).toBe(true);
          expect(Number.isFinite(pos.getZ(i))).toBe(true);
        }
        m.updateMatrixWorld();
        m.geometry.computeBoundingBox();
        if (m.geometry.boundingBox) {
          box.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld));
        }
      }
      expect(box.min.x).toBeGreaterThanOrEqual(-(halfW + 3));
      expect(box.max.x).toBeLessThanOrEqual(halfW + 3);
      expect(box.max.z).toBeLessThanOrEqual(halfD + 3);
      expect(box.min.y).toBeGreaterThanOrEqual(-0.05);
    }
  });
});
