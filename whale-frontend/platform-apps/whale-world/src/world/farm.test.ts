// 农庄场景单测：静态件必须合成 1 个 mesh（32 块菜畦不按块拆 draw call），
// 作物用一个 InstancedMesh 表示 32 株苗情；空地缩放为 0。

import * as THREE from 'three';
import { afterAll, describe, expect, it } from 'vitest';
import { createFarm } from './farm';
import { FARM_PLOT_COUNT, emptyPlots, plantPlot } from './farm-plots';

const farm = createFarm({ sign: () => new THREE.MeshBasicMaterial() });

afterAll(() => farm.dispose());

describe('createFarm', () => {
  it('静态件合成单 mesh，作物是 32 实例', () => {
    expect(farm.group.getObjectByName('farm-statics')).toBeInstanceOf(THREE.Mesh);
    const crops = farm.group.getObjectByName('farm-crops');
    expect(crops).toBeInstanceOf(THREE.InstancedMesh);
    expect((crops as THREE.InstancedMesh).count).toBe(FARM_PLOT_COUNT);
  });

  it('农舍、水井与围栏碰撞齐全', () => {
    expect(farm.blockers.length).toBeGreaterThanOrEqual(7);
    expect(farm.blockers.every((b) => Number.isFinite(b.x) && Number.isFinite(b.z))).toBe(true);
  });

  it('苗情刷新：空地零缩放，种下后缩放为正', () => {
    const crops = farm.group.getObjectByName('farm-crops') as THREE.InstancedMesh;
    const plots = emptyPlots();
    plots[0] = plantPlot(plots[0], 'qingcai', 1_000_000);
    farm.update(plots, 1_000_000 + 1_000, 0);

    const matrix = new THREE.Matrix4();
    const scale = new THREE.Vector3();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();

    crops.getMatrixAt(0, matrix);
    matrix.decompose(position, quaternion, scale);
    expect(scale.x).toBeGreaterThan(0);

    crops.getMatrixAt(1, matrix);
    matrix.decompose(position, quaternion, scale);
    expect(scale.x).toBe(0);
    expect(crops.instanceColor).not.toBeNull();
  });

  it('静态几何顶点有限，且落在农庄台地范围内', () => {
    const statics = farm.group.getObjectByName('farm-statics') as THREE.Mesh;
    const pos = statics.geometry.attributes.position;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      expect(Number.isFinite(x) && Number.isFinite(z)).toBe(true);
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
    expect(minX).toBeGreaterThanOrEqual(-31);
    expect(maxX).toBeLessThanOrEqual(31);
    expect(minZ).toBeGreaterThanOrEqual(130);
    expect(maxZ).toBeLessThanOrEqual(168);
  });
});
