import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildPortals, type PortalSpec } from './portals';

function makePortals(): PortalSpec[] {
  return [
    { x: 0, z: 60, color: 0x8fd3ff },
    { x: 30, z: 0, color: 0xffb37a, yaw: Math.PI / 2 },
    { x: 0, z: -30, color: 0xa0ffc0, yaw: Math.PI },
  ];
}

describe('portals', () => {
  it('每座门一份实例：光环与纹盘按门数建，基准矩阵抬到 3.2m', () => {
    const scene = new THREE.Scene();
    const stoneMat = new THREE.MeshStandardMaterial();
    const portals = makePortals();

    const { ringMesh, ringBase, discUTime } = buildPortals(scene, portals, stoneMat);

    expect(ringMesh.count).toBe(3);
    expect(ringBase).toHaveLength(3);
    expect(discUTime.value).toBe(0);
    /* 四件（石台 / 地面辉光 / 光环 / 纹盘）挂进**一个有名容器**：归因表按顶层容器
       分行，散着挂就是四行 `(anon)`（石台 26k 面那个也认不出来是谁） */
    expect(scene.children).toHaveLength(1);
    const group = scene.children[0] as THREE.Group;
    expect(group.name).toBe('bww-portals');
    expect(group.children).toHaveLength(4);

    expect(ringBase[0].elements[12]).toBeCloseTo(0, 6);
    expect(ringBase[0].elements[13]).toBeCloseTo(3.2, 6);
    expect(ringBase[0].elements[14]).toBeCloseTo(60, 6);
    expect(ringBase[2].elements[14]).toBeCloseTo(-30, 6);
  });

  it('石台与地面辉光烘成单 mesh，辉光带逐门顶点色', () => {
    const scene = new THREE.Scene();
    const { ringMesh } = buildPortals(scene, makePortals(), new THREE.MeshStandardMaterial());

    const group = scene.children[0] as THREE.Group;
    const stone = group.children[0] as THREE.Mesh;
    const glow = group.children[1] as THREE.Mesh;
    expect(stone).toBeInstanceOf(THREE.Mesh);
    // 三门合并：每门一个 24 段圆柱（约 24×2 三角面的顶点量级），位置数远大于单门
    expect(stone.geometry.getAttribute('position').count).toBeGreaterThan(100);
    const colors = glow.geometry.getAttribute('color');
    expect(colors).toBeDefined();
    expect(colors.count).toBe(glow.geometry.getAttribute('position').count);
    expect((glow.material as THREE.MeshBasicMaterial).vertexColors).toBe(true);

    // 光环实例色与门色对应（setColorAt 会自动建实例色属性）
    const ringColor = new THREE.Color();
    ringMesh.getColorAt(1, ringColor);
    expect(ringColor.getHex()).toBe(0xffb37a);
  });

  it('单座门也能合批（主传送门与殿门共用同一条装配路径）', () => {
    const scene = new THREE.Scene();
    const { ringMesh, ringBase } = buildPortals(
      scene,
      [{ x: 0, z: 0, color: 0xffffff }],
      new THREE.MeshStandardMaterial(),
    );
    expect(ringMesh.count).toBe(1);
    expect(ringBase).toHaveLength(1);
    expect(scene.children).toHaveLength(1);
    expect((scene.children[0] as THREE.Group).children).toHaveLength(4);
  });
});
