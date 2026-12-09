/**
 * draw call 归因的单测（P5.3 第十四片）。
 *
 * <p>这个模块的用途是"先量再下刀"：数错了不会让画面出问题，只会让优化挑错对象，
 * 或者报出一个漂亮的降幅而实际没少画。所以每条断言都对着 three 的
 * `projectObject` 的判定依据写：可见链、layers、视锥、多重材质分组。</p>
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import { attributeDrawCalls } from './dc-attribution';

const box = () => new THREE.BoxGeometry(1, 1, 1);
const mat = () => new THREE.MeshBasicMaterial();
const mesh = (name?: string) => {
  const m = new THREE.Mesh(box(), mat());
  if (name) m.name = name;
  return m;
};

/** 相机放在 z 正向，看向原点：z=0 附近在视锥内，z=-500 远在背后 */
function camera() {
  const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
  cam.position.set(0, 0, 10);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  return cam;
}

describe('attributeDrawCalls', () => {
  it('按顶层容器归组：每个 mesh 一次绘制', () => {
    const scene = new THREE.Scene();
    const group = new THREE.Group();
    group.name = 'static-city';
    group.add(mesh('a'), mesh('b'));
    const solo = mesh('c');
    solo.name = 'solo';
    scene.add(group, solo);

    const res = attributeDrawCalls(scene);
    expect(res.total).toBe(3);
    expect(res.culled).toBe(false);
    const byName = Object.fromEntries(res.entries.map((e) => [e.name, e.draws]));
    expect(byName['static-city']).toBe(2);
    expect(byName['solo']).toBe(1);
  });

  it('嵌套子树归到顶层容器，不按层拆散', () => {
    const scene = new THREE.Scene();
    const root = new THREE.Group();
    root.name = 'bww-npcs';
    for (let i = 0; i < 4; i += 1) {
      const npc = new THREE.Group();
      npc.add(mesh(), mesh());
      root.add(npc);
    }
    scene.add(root);

    const res = attributeDrawCalls(scene);
    expect(res.entries).toHaveLength(1);
    expect(res.entries[0].name).toBe('bww-npcs');
    expect(res.entries[0].draws).toBe(8);
    expect(res.entries[0].meshes).toBe(8);
  });

  it('`visible=false` 的组整棵不画，但 mesh 数照数（可和场景总 mesh 对账）', () => {
    const scene = new THREE.Scene();
    const hidden = new THREE.Group();
    hidden.name = 'hidden';
    hidden.add(mesh(), mesh());
    hidden.visible = false;
    scene.add(hidden, mesh('shown'));

    const res = attributeDrawCalls(scene);
    expect(res.total).toBe(1);
    const h = res.entries.find((e) => e.name === 'hidden')!;
    expect(h.draws).toBe(0);
    expect(h.meshes).toBe(2);
  });

  it('单个 mesh 自己 visible=false：不算绘制', () => {
    const scene = new THREE.Scene();
    const m = mesh('off');
    m.visible = false;
    scene.add(m);
    expect(attributeDrawCalls(scene).total).toBe(0);
  });

  it('多重材质按 geometry group 数分次；没有 group 时只画一次', () => {
    const scene = new THREE.Scene();
    const geo = new THREE.BoxGeometry(1, 1, 1);
    /* BoxGeometry 自带 6 个 group */
    const multi = new THREE.Mesh(geo, [mat(), mat(), mat()]);
    const noGroup = new THREE.Mesh(box(), [mat(), mat()]);
    noGroup.geometry.clearGroups();
    scene.add(multi, noGroup);

    const res = attributeDrawCalls(scene);
    expect(res.total).toBe(6 + 1);
  });

  it('实例化对象算 1 次绘制，三角形按实例数乘', () => {
    const scene = new THREE.Scene();
    const inst = new THREE.InstancedMesh(box(), mat(), 100);
    scene.add(inst);

    const res = attributeDrawCalls(scene);
    expect(res.total).toBe(1);
    const e = res.entries[0];
    expect(e.instanced).toBe(1);
    expect(e.instances).toBe(100);
    /* BoxGeometry 12 个三角形 × 100 */
    expect(e.tris).toBe(1200);
  });

  it('视锥外的对象不画，但仍计入 meshes', () => {
    const scene = new THREE.Scene();
    const cam = camera();
    const near = mesh('near');
    const far = mesh('far');
    far.position.set(0, 0, -500);
    scene.add(near, far);

    const res = attributeDrawCalls(scene, cam);
    expect(res.culled).toBe(true);
    expect(res.total).toBe(1);
    /* 两个 mesh 都是场景直系子节点，各自成条目：视锥外的 draws 为 0、meshes 仍计 1 */
    const byName = Object.fromEntries(res.entries.map((e) => [e.name, e]));
    expect(byName.near.draws).toBe(1);
    expect(byName.far.draws).toBe(0);
    expect(byName.far.meshes).toBe(1);
    expect(res.entries.reduce((s, e) => s + e.meshes, 0)).toBe(2);
  });

  it('没有可绘对象的容器不进表（灯光与空组不占行）', () => {
    const scene = new THREE.Scene();
    const hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 1);
    const sun = new THREE.DirectionalLight(0xffffff, 1);
    const empty = new THREE.Group();
    const real = new THREE.Group();
    real.name = 'bww-lamps';
    real.add(mesh());
    scene.add(hemi, sun, sun.target, empty, real);

    const res = attributeDrawCalls(scene);
    /* 只留真正会产生 draw call 的那一行；灯光/空组各自 draws=0，只会稀释「谁出的」 */
    expect(res.entries.map((e) => e.name)).toEqual(['bww-lamps']);
    expect(res.total).toBe(1);
    expect(res.entries.reduce((s, e) => s + e.draws, 0)).toBe(1);
  });

  it('容器级 visible=false 时，视锥内的也不画', () => {
    const scene = new THREE.Scene();
    const cam = camera();
    const g = new THREE.Group();
    g.add(mesh(), mesh());
    g.visible = false;
    scene.add(g);

    expect(attributeDrawCalls(scene, cam).total).toBe(0);
  });

  it('条目按绘制数降序，便于直接读「大头是谁」', () => {
    const scene = new THREE.Scene();
    const small = new THREE.Group();
    small.name = 'small';
    small.add(mesh());
    const big = new THREE.Group();
    big.name = 'big';
    big.add(mesh(), mesh(), mesh());
    scene.add(small, big);

    expect(attributeDrawCalls(scene).entries.map((e) => e.name)).toEqual(['big', 'small']);
  });

  it('三角形与绘制的总量等于各条目之和（内部自洽）', () => {
    const scene = new THREE.Scene();
    const a = new THREE.Group();
    a.add(mesh(), new THREE.InstancedMesh(box(), mat(), 3));
    const b = new THREE.Group();
    b.add(mesh());
    scene.add(a, b);

    const res = attributeDrawCalls(scene);
    expect(res.total).toBe(res.entries.reduce((s, e) => s + e.draws, 0));
    expect(res.tris).toBe(res.entries.reduce((s, e) => s + e.tris, 0));
  });
});
