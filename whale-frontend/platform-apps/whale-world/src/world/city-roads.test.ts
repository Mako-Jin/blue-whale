import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CITY_GEOMETRY } from './layout';
import { createCityRoads } from './city-roads';

function build(quality: 'low' | 'mid' = 'low') {
  const scene = new THREE.Scene();
  const road = new THREE.MeshStandardMaterial();
  const roads = createCityRoads({ scene, quality, road });
  return { scene, road, roads };
}

function ringParams(mesh: THREE.Mesh): { inner: number; outer: number } {
  const geo = mesh.geometry as THREE.RingGeometry;
  const p = geo.parameters as { innerRadius: number; outerRadius: number };
  return { inner: p.innerRadius, outer: p.outerRadius };
}

function planeParams(mesh: THREE.Mesh): { w: number; h: number } {
  const geo = mesh.geometry as THREE.PlaneGeometry;
  const p = geo.parameters as { width: number; height: number };
  return { w: p.width, h: p.height };
}

describe('城内道路（P5.2 第十八片）', () => {
  it('环城路与前广场环路贴地、投影接收、共用共享路面材质', () => {
    const { scene, road, roads } = build();

    expect(roads.ring.parent).toBe(scene);
    expect(roads.ring.material).toBe(road);
    expect(roads.ring.position.y).toBeCloseTo(0.06, 6);
    expect(roads.ring.rotation.x).toBeCloseTo(-Math.PI / 2, 6);
    expect(roads.ring.receiveShadow).toBe(true);

    const ring = ringParams(roads.ring);
    expect(ring.inner).toBeCloseTo(CITY_GEOMETRY.ringRoadRadius - 11, 6);
    expect(ring.outer).toBeCloseTo(CITY_GEOMETRY.ringRoadRadius + 11, 6);

    const plaza = ringParams(roads.plazaRing);
    expect(plaza.inner).toBeCloseTo(CITY_GEOMETRY.royalWall + 8, 6);
    expect(plaza.outer).toBeCloseTo(CITY_GEOMETRY.royalWall + 16, 6);
  });

  it('御道长度随外城墙数据化，UV 按 4 米平铺', () => {
    const { roads } = build();
    const roadLength = (CITY_GEOMETRY.outerWall - 4) * 2;

    const { w, h } = planeParams(roads.axis);
    expect(w).toBeCloseTo(13, 6);
    expect(h).toBeCloseTo(roadLength, 6);
    expect(roads.axis.position.y).toBeCloseTo(0.07, 6);
    expect(roads.axis.position.z).toBeCloseTo(4, 6);

    const uv = (roads.axis.geometry as THREE.PlaneGeometry).attributes.uv;
    let maxU = 0;
    let maxV = 0;
    for (let i = 0; i < uv.count; i += 1) {
      maxU = Math.max(maxU, uv.getX(i));
      maxV = Math.max(maxV, uv.getY(i));
    }
    expect(maxU).toBeCloseTo(13 / 4, 6);
    expect(maxV).toBeCloseTo(roadLength / 4, 6);
  });

  it('横街转到东西向并错开高度，两街共用一份 clone 材质', () => {
    const { road, roads } = build();
    expect(roads.cross.rotation.z).toBeCloseTo(Math.PI / 2, 6);
    expect(roads.cross.position.z).toBeCloseTo(0, 6);
    expect(roads.cross.position.y).toBeCloseTo(0.065, 6);
    expect(roads.cross.material).toBe(roads.axis.material);
    // clone 过：给御道挂石纹不能顺带把环路也挂上
    expect(roads.axis.material).not.toBe(road);
  });

  it('low 档不给御道挂石纹（软渲染 e2e 零贴图开销）', () => {
    const { roads } = build('low');
    const mat = roads.axis.material as THREE.MeshStandardMaterial;
    expect(mat.map).toBeNull();
  });

  it('四片路面全部挂到场景上', () => {
    const { scene, roads } = build();
    const meshes: THREE.Mesh[] = [roads.ring, roads.plazaRing, roads.axis, roads.cross];
    for (const m of meshes) expect(m.parent).toBe(scene);
    expect(scene.children.filter((c) => (c as THREE.Mesh).name.startsWith('road-'))).toHaveLength(
      4,
    );
  });
});
