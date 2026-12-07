import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MAIN_HALL, SIDE_HALLS } from './layout';
import { lionMatrices } from './palace-lions';

/** 殿前石狮的台基高度（与 palace-lions.ts 口径一致） */
const BASE_H = 2.6;

function positionOf(m: THREE.Matrix4): THREE.Vector3 {
  return new THREE.Vector3().setFromMatrixPosition(m);
}

describe('殿前石狮（P5.2 第十七片）', () => {
  it('主殿 + 八中枢各一对，共 18 尊', () => {
    expect(lionMatrices()).toHaveLength((1 + SIDE_HALLS.length) * 2);
  });

  it('抬到台基面高度、落在殿门两侧、缩放随殿', () => {
    const [left, right] = lionMatrices([MAIN_HALL]);
    for (const m of [left, right]) {
      const p = positionOf(m);
      // 不抬到 2.6×scale 就会整尊埋进台基
      expect(p.y).toBeCloseTo(BASE_H * MAIN_HALL.scale, 6);
      expect(m.getMaxScaleOnAxis()).toBeCloseTo(MAIN_HALL.scale, 6);
    }

    // 局部口径：门前 = 进深一半 + 1.5；横向 = 面宽 ×0.28 + 0.6
    const front = { x: Math.sin(MAIN_HALL.yaw), z: Math.cos(MAIN_HALL.yaw) };
    const lateral = { x: Math.cos(MAIN_HALL.yaw), z: -Math.sin(MAIN_HALL.yaw) };
    const door = (MAIN_HALL.d / 2) * MAIN_HALL.scale + 1.5;
    const side = MAIN_HALL.w * 0.28 * MAIN_HALL.scale + 0.6;

    const dots = [left, right].map((m) => {
      const p = positionOf(m);
      const dx = p.x - MAIN_HALL.x;
      const dz = p.z - MAIN_HALL.z;
      expect(dx * front.x + dz * front.z).toBeCloseTo(door, 6);
      return dx * lateral.x + dz * lateral.z;
    });

    // 左右对称分列门洞两侧
    expect(dots[0]).toBeCloseTo(-side, 6);
    expect(dots[1]).toBeCloseTo(side, 6);
  });

  it('自定殿位姿时按 yaw 旋转到世界坐标，且全部矩阵有限', () => {
    const [left, right] = lionMatrices([
      { x: 10, z: -20, yaw: Math.PI / 2, scale: 1, d: 10, w: 10 },
    ]);
    const l = positionOf(left);
    const r = positionOf(right);
    // yaw=90°：局部 +x 指向世界 -z，局部 +z 指向世界 +x
    expect(l.x).toBeCloseTo(10 + 6.5, 6);
    expect(l.z).toBeCloseTo(-20 + 3.4, 6);
    expect(r.z).toBeCloseTo(-20 - 3.4, 6);

    for (const m of lionMatrices()) {
      for (const v of m.elements) expect(Number.isFinite(v)).toBe(true);
    }
  });
});
