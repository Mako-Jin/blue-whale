import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { OUTER_NODE_KEYS } from './outer-decor';
import {
  OUTER_ZONES,
  createOuterZone,
  outerZoneOf,
  type OuterZoneMaterials,
  type OuterZoneSpec,
} from './outer-zone';

/** 九处的真实尺寸（与 city-layout.json 一致） */
const SPECS: OuterZoneSpec[] = [
  { nodeKey: 'yuefang-stage', halfW: ((8 + 9) / 2) * 0.72, halfD: ((6 + 9) / 2) * 0.72 },
  { nodeKey: 'yingxi-stage', halfW: ((9 + 9) / 2) * 0.75, halfD: ((7 + 9) / 2) * 0.75 },
  { nodeKey: 'qingyi-stage', halfW: ((10 + 9) / 2) * 0.75, halfD: ((7.5 + 9) / 2) * 0.75 },
  { nodeKey: 'youyi-stage', halfW: ((9 + 9) / 2) * 0.75, halfD: ((7 + 9) / 2) * 0.75 },
  { nodeKey: 'chuanxin-stage', halfW: ((9 + 9) / 2) * 0.75, halfD: ((7 + 9) / 2) * 0.75 },
  { nodeKey: 'yutu-stage', halfW: ((9 + 9) / 2) * 0.75, halfD: ((7 + 9) / 2) * 0.75 },
  { nodeKey: 'guanxing-stage', halfW: ((9 + 9) / 2) * 0.75, halfD: ((7 + 9) / 2) * 0.75 },
  { nodeKey: 'zhinang-stage', halfW: ((9 + 9) / 2) * 0.75, halfD: ((7 + 9) / 2) * 0.75 },
  { nodeKey: 'wenku-stage', halfW: ((9 + 9) / 2) * 0.75, halfD: ((7 + 9) / 2) * 0.75 },
];

function mats(): OuterZoneMaterials {
  const make = (color: number) => new THREE.MeshStandardMaterial({ color });
  return {
    zone: {
      entertainment: make(0x7a4a3c),
      courier: make(0x4d5c66),
      observatory: make(0x3f4c63),
      academy: make(0x4f5d47),
    },
    edge: make(0x6b665c),
    wood: make(0x5d3a25),
    gold: make(0xc9a13a),
  };
}

describe('OUTER_ZONES 外城四区', () => {
  it('覆盖全部九处外城节点且互不重复', () => {
    const grouped = OUTER_ZONES.flatMap((zone) => [...zone.nodeKeys]);
    expect(grouped.sort()).toEqual([...OUTER_NODE_KEYS].sort());
    expect(new Set(grouped).size).toBe(grouped.length);
  });

  it('每处节点都能查到所属分区', () => {
    for (const key of OUTER_NODE_KEYS) {
      expect(outerZoneOf(key)).toBeDefined();
    }
    expect(outerZoneOf('hubu-hall')).toBeUndefined();
  });
});

describe('createOuterZone 地块与围栏', () => {
  it('九处都补齐地块、矮栏、界石与区旗', () => {
    for (const spec of SPECS) {
      const group = createOuterZone(mats(), spec);
      expect(group.name).toBe(`outer-zone-${spec.nodeKey}`);
      expect(group.children.length).toBeGreaterThanOrEqual(26);
    }
  });

  it('所有顶点有限并压在殿前地块范围内，矮栏不越出外城带', () => {
    for (const spec of SPECS) {
      const group = createOuterZone(mats(), spec);
      const box = new THREE.Box3();
      for (const child of group.children) {
        const mesh = child as THREE.Mesh;
        const pos = mesh.geometry.getAttribute('position');
        expect(pos.count).toBeGreaterThan(0);
        for (let i = 0; i < pos.count; i += 1) {
          expect(Number.isFinite(pos.getX(i))).toBe(true);
          expect(Number.isFinite(pos.getY(i))).toBe(true);
          expect(Number.isFinite(pos.getZ(i))).toBe(true);
        }
        mesh.updateMatrixWorld();
        mesh.geometry.computeBoundingBox();
        if (mesh.geometry.boundingBox) {
          box.union(mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld));
        }
      }
      expect(box.min.x).toBeGreaterThanOrEqual(-(spec.halfW + 3.6));
      expect(box.max.x).toBeLessThanOrEqual(spec.halfW + 3.6);
      expect(box.min.z).toBeGreaterThanOrEqual(-(spec.halfD + 2.2));
      expect(box.max.z).toBeLessThanOrEqual(spec.halfD + 4.6);
      expect(box.min.y).toBeGreaterThanOrEqual(-0.01);
    }
  });

  it('非外城节点返回空组，不误画地块', () => {
    const group = createOuterZone(mats(), { nodeKey: 'hubu-hall', halfW: 8, halfD: 7 });
    expect(group.children).toHaveLength(0);
  });
});
