// 农庄场景单测：静态件必须合成 1 个 mesh（32 块菜畦不按块拆 draw call），
// 作物按形态参数生成几何——每种作物一个 InstancedMesh，空地不产生实例。

import * as THREE from 'three';
import { afterAll, describe, expect, it } from 'vitest';
import { createFarm } from './farm';
import { FARM_PLOT_COUNT, emptyPlots, plantPlot } from './farm-plots';

const farm = createFarm({ sign: () => new THREE.MeshBasicMaterial() });

afterAll(() => farm.dispose());

describe('createFarm', () => {
  it('静态件合成单 mesh，作物容器与共享果实实例就位', () => {
    expect(farm.group.getObjectByName('farm-statics')).toBeInstanceOf(THREE.Mesh);
    const crops = farm.group.getObjectByName('farm-crops');
    expect(crops).toBeInstanceOf(THREE.Group);
    const fruits = farm.group.getObjectByName('farm-fruits');
    expect(fruits).toBeInstanceOf(THREE.InstancedMesh);
    expect((fruits as THREE.InstancedMesh).count).toBe(0);
  });

  it('农舍、水井与围栏碰撞齐全', () => {
    expect(farm.blockers.length).toBeGreaterThanOrEqual(7);
    expect(farm.blockers.every((b) => Number.isFinite(b.x) && Number.isFinite(b.z))).toBe(true);
  });

  it('苗情刷新：空地不产生实例，种下后该作物实例缩放为正', () => {
    const plots = emptyPlots();
    plots[0] = plantPlot(plots[0], 'qingcai', 1_000_000);
    farm.update(plots, 1_000_000 + 1_000, 0);

    const crops = farm.group.getObjectByName('farm-crop-qingcai') as THREE.InstancedMesh;
    expect(crops).toBeInstanceOf(THREE.InstancedMesh);
    expect(crops.count).toBe(1);
    expect(farm.group.getObjectByName('farm-crop-luobo')).toBeUndefined();

    const matrix = new THREE.Matrix4();
    const scale = new THREE.Vector3();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    crops.getMatrixAt(0, matrix);
    matrix.decompose(position, quaternion, scale);
    expect(scale.x).toBeGreaterThan(0);
    expect(crops.instanceColor).not.toBeNull();
  });

  it('形态参数驱动几何：叶数不同的作物顶点数不同，成熟时挂果实', () => {
    const plots = emptyPlots();
    plots[0] = plantPlot(plots[0], 'qingcai', 1_000_000);
    plots[1] = plantPlot(plots[1], 'xigua', 1_000_000);
    farm.update(plots, 100_000_000, 1);

    const qingcai = farm.group.getObjectByName('farm-crop-qingcai') as THREE.InstancedMesh;
    const xigua = farm.group.getObjectByName('farm-crop-xigua') as THREE.InstancedMesh;
    expect(qingcai.count).toBe(1);
    expect(xigua.count).toBe(1);
    // 青菜 1 茎 + 4 叶；西瓜 1 茎 + 5 叶 —— 每片叶一个 BoxGeometry，顶点数不同
    expect(xigua.geometry.attributes.position.count).toBeGreaterThan(
      qingcai.geometry.attributes.position.count,
    );
    // 西瓜配置了果实直径，成熟后应产生一个果实实例
    const fruits = farm.group.getObjectByName('farm-fruits') as THREE.InstancedMesh;
    expect(fruits.count).toBe(1);
    const matrix = new THREE.Matrix4();
    const scale = new THREE.Vector3();
    fruits.getMatrixAt(0, matrix);
    matrix.decompose(new THREE.Vector3(), new THREE.Quaternion(), scale);
    expect(scale.x).toBeCloseTo(0.55, 2);
    expect(FARM_PLOT_COUNT).toBe(32);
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
