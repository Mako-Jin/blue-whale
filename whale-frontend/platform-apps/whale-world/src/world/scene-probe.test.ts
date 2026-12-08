import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { dumpSubtree, sceneStats } from './scene-probe';

function buildScene() {
  const scene = new THREE.Scene();
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial();
  mat.name = 'wall';

  const city = new THREE.Group();
  city.name = 'static-city';
  scene.add(city);
  for (let i = 0; i < 3; i++) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(i * 4, 0, -2);
    mesh.castShadow = i === 0;
    city.add(mesh);
  }

  const glb = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshBasicMaterial());
  glb.name = 'gate-tower.glb';
  scene.add(glb);

  const lanterns = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), mat, 4);
  lanterns.name = 'prop-lantern';
  scene.add(lanterns);

  // 无名大组：25 个 mesh，触发 rootDump 的「≥20 才列」阈值
  const anon = new THREE.Group();
  for (let i = 0; i < 25; i++) anon.add(new THREE.Mesh(geo, mat));
  scene.add(anon);

  return { scene, city, glb, lanterns, anon, geo, mat };
}

describe('dumpSubtree', () => {
  it('按名字命中顶层组，逐层列出直属子（含面数与材质名）', () => {
    const { scene } = buildScene();
    const rows = dumpSubtree(scene, 'static-city');
    expect(rows).toHaveLength(4); // 组本身 d=1 + 3 个直属子 d=0
    expect(rows[0]).toMatchObject({ d: 1, name: 'static-city', meshes: 3 });
    expect(rows[1]).toMatchObject({ d: 0, meshes: 1, tris: 12, mats: ['wall'] });
    expect(rows[1].pos).toBe('0,-2');
  });

  it("'anon' 只匹配无名顶层组", () => {
    const { scene } = buildScene();
    const rows = dumpSubtree(scene, 'anon');
    expect(rows).toHaveLength(26); // 组 + 25 个子
    expect(rows[0].name).toBe('(anon)');
    expect(rows[0].meshes).toBe(25);
  });

  it('名字不匹配时返回空数组（不误报整场景）', () => {
    const { scene } = buildScene();
    expect(dumpSubtree(scene, 'not-there')).toEqual([]);
  });
});

describe('sceneStats', () => {
  it('mesh / 实例 / 投影体 / 资产名统计', () => {
    const { scene } = buildScene();
    const stats = sceneStats(scene);
    expect(stats.meshes).toBe(30); // 3 + glb + 实例 + 匿名组 25
    expect(stats.instanced).toBe(1);
    expect(stats.instances).toBe(4);
    expect(stats.shadowCasters).toBe(1);
    expect(stats.assets).toEqual({ 'gate-tower.glb': 1, 'prop-lantern': 1 });
  });

  it('跨文件合批的网格按 userData.sources 展开计入 assets（名字已不等于文件名）', () => {
    const { scene } = buildScene();
    const merged = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
    merged.name = 'glb-stone';
    merged.userData.sources = ['hall-hubu.glb', 'main-hall.glb'];
    scene.add(merged);

    const stats = sceneStats(scene);
    // 不展开的话 world-perf-gate 的「每份资产都上屏」会把合并网格判成资产缺失
    expect(stats.assets['glb-stone']).toBeUndefined();
    expect(stats.assets['hall-hubu.glb']).toBe(1);
    expect(stats.assets['main-hall.glb']).toBe(1);
    expect(stats.assets['gate-tower.glb']).toBe(1);
  });

  it('几何/材质复用：墙几何被 28 个 mesh 共享，墙材质被 29 个用（含实例网格）', () => {
    const { scene } = buildScene();
    const stats = sceneStats(scene);
    expect(stats.geometryReuse.maxUsers).toBe(28);
    expect(stats.geometryReuse.shared).toBe(1);
    expect(stats.materialReuse.maxUsers).toBe(29);
    expect(stats.materialReuse.unique).toBe(2);
  });

  it('按根容器归组：无名组记成 Group，具名组用名字', () => {
    const { scene } = buildScene();
    const stats = sceneStats(scene);
    expect(stats.byRoot['static-city']).toBe(3);
    expect(stats.byRoot.Group).toBe(25);
    // InstancedMesh 的 type 仍是 'Mesh'，与直属 glb 归入同一类
    expect(stats.byRoot.Mesh).toBe(2);
    // 最多 20 类，且按数量降序
    const counts = Object.values(stats.byRoot);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
  });

  it('rootDump 只列无名/Group 且 mesh ≥20 的大组，子节点最多 10 条', () => {
    const { scene } = buildScene();
    const stats = sceneStats(scene);
    expect(stats.rootDump).toHaveLength(11); // 自己 + 前 10 个子
    expect(stats.rootDump[0]).toMatchObject({
      name: '(anon)',
      type: 'Group',
      meshes: 25,
      children: 25,
    });
  });
});
