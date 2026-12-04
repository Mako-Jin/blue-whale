import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { batchStaticContainer } from './static-batch';

const sharedMat = () => new THREE.MeshStandardMaterial({ color: 0x8a7a63 });

function boxMesh(mat: THREE.Material, x = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
  mesh.position.set(x, 0, z);
  return mesh;
}

describe('batchStaticContainer', () => {
  it('同材质 3 个以上并成 1 个，省下 n-1 个 draw call', () => {
    const root = new THREE.Group();
    const mat = sharedMat();
    for (let i = 0; i < 3; i++) root.add(boxMesh(mat, i * 2, 0));
    const stats = batchStaticContainer(root, 'palace');
    expect(stats).toEqual({ merged: 1, saved: 2 });
    expect(root.children).toHaveLength(1);
    expect(root.children[0].name.startsWith('batch-palace-')).toBe(true);
  });

  it('只有 2 个时不并（拷贝开销不抵收益）', () => {
    const root = new THREE.Group();
    const mat = sharedMat();
    root.add(boxMesh(mat, 0, 0), boxMesh(mat, 2, 0));
    expect(batchStaticContainer(root, 'city')).toEqual({ merged: 0, saved: 0 });
    expect(root.children).toHaveLength(2);
  });

  it('不同材质各自成桶，互不误并', () => {
    const root = new THREE.Group();
    const a = sharedMat();
    const b = sharedMat();
    for (let i = 0; i < 3; i++) root.add(boxMesh(a, i, 0), boxMesh(b, i, 5));
    const stats = batchStaticContainer(root, 'district');
    expect(stats).toEqual({ merged: 2, saved: 4 });
    expect(root.children).toHaveLength(2);
  });

  it('投影/接收阴影标志不同则分桶（合批不能串味）', () => {
    const root = new THREE.Group();
    const mat = sharedMat();
    for (let i = 0; i < 3; i++) {
      const caster = boxMesh(mat, i, 0);
      caster.castShadow = true;
      const plain = boxMesh(mat, i, 4);
      plain.castShadow = false;
      root.add(caster, plain);
    }
    expect(batchStaticContainer(root, 'city').merged).toBe(2);
  });

  it('半透明材质跳过（排序会乱）', () => {
    const root = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.4 });
    for (let i = 0; i < 4; i++) root.add(boxMesh(mat, i, 0));
    expect(batchStaticContainer(root, 'city')).toEqual({ merged: 0, saved: 0 });
    expect(root.children).toHaveLength(4);
  });

  it('InstancedMesh 跳过（已实例化，再并会丢 count）', () => {
    const root = new THREE.Group();
    const mat = sharedMat();
    const geo = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < 3; i++) {
      root.add(new THREE.InstancedMesh(geo, mat, 5));
    }
    expect(batchStaticContainer(root, 'city')).toEqual({ merged: 0, saved: 0 });
  });

  it('合批后世界位置不变（子 Group 的偏移烘进几何）', () => {
    const root = new THREE.Group();
    const inner = new THREE.Group();
    inner.position.set(5, 0, -3);
    root.add(inner);
    const mat = sharedMat();
    for (let i = 0; i < 3; i++) inner.add(boxMesh(mat, i * 2, 0));
    root.updateMatrixWorld(true);
    const before = new THREE.Box3().setFromObject(root).getCenter(new THREE.Vector3());

    batchStaticContainer(root, 'palace');

    root.updateMatrixWorld(true);
    const after = new THREE.Box3().setFromObject(root).getCenter(new THREE.Vector3());
    expect(after.x).toBeCloseTo(before.x, 5);
    expect(after.z).toBeCloseTo(before.z, 5);
    // 批量出的 mesh 自带世界坐标，容器本身没被挪动
    expect(root.position.toArray()).toEqual([0, 0, 0]);
    expect(root.children).toHaveLength(2); // 空 inner + batch
  });
});
