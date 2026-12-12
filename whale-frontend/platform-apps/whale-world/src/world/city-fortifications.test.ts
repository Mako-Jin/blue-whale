import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createCityFortifications, type FortificationMaterials } from './city-fortifications';
import { CITY_GEOMETRY } from './layout';

function materials(): FortificationMaterials {
  const mk = () => new THREE.MeshBasicMaterial();
  return {
    wall: mk(),
    ashlar: mk(),
    wallDark: mk(),
    stone: mk(),
    red: mk(),
    redDark: mk(),
    wood: mk(),
    gold: mk(),
    royalRoof: mk(),
    water: mk(),
    lantern: mk(),
    lanternGlow: mk(),
  };
}

function fakeScene() {
  const added: THREE.Object3D[] = [];
  const scene = {
    add: (...objs: THREE.Object3D[]) => {
      added.push(...objs);
    },
  } as unknown as THREE.Scene;
  return { scene, added };
}

/** e2e 软渲染档：不换门楼 GLB（也就不会在 node 里发起网络请求），结构照建 */
function build() {
  const { scene, added } = fakeScene();
  const mats = materials();
  const created: number[] = [];
  const fort = createCityFortifications({
    scene,
    quality: 'low',
    modelBase: '',
    materials: mats,
    material: (color, spec) => {
      created.push(color);
      return new THREE.MeshStandardMaterial({ color, ...spec });
    },
  });
  return { fort, mats, added, created };
}

describe('城防装配（P5.2 第十二片）', () => {
  it('外城 / 内城全套构件都挂在 cityGroup 上，护城河水面单独挂场景', () => {
    const { fort, added } = build();

    expect(fort.cityGroup.name).toBe('static-city');
    expect(added).toContain(fort.cityGroup);

    const names = fort.cityGroup.children.map((c) => c.name);
    for (const name of [
      'wall-wall',
      'wall-ashlar',
      'wall-merlons',
      'wall-decor',
      'moat-statics',
      'gate-wall',
      'gate-ashlar',
      'gate-red',
      'gate-roofOuter',
      'gate-roofInner',
      'gate-lanterns',
      'gate-lantern-glows',
    ]) {
      expect(names).toContain(name);
    }

    // 半透明水面不能进静态合批（排序会乱），必须单独挂场景
    expect(names).not.toContain('moat-water');
    expect(added.some((o) => o.name === 'moat-water')).toBe(true);

    // 最近门楼那盏点光常驻场景，初始不亮
    expect(added).toContain(fort.gateLight);
    expect(fort.gateLight.intensity).toBe(0);
  });

  it('四座外城门锚点与门位一致，内城门不产生锚点', () => {
    const { fort } = build();
    const OUTER = CITY_GEOMETRY.outerWall;

    expect(fort.gateAnchors).toEqual([
      { x: 0, z: OUTER, yaw: 0 },
      { x: 0, z: -OUTER, yaw: Math.PI },
      { x: OUTER, z: 0, yaw: Math.PI / 2 },
      { x: -OUTER, z: 0, yaw: -Math.PI / 2 },
    ]);
  });

  it('门楼构件按材质合批：每桶 1 个 mesh，共用城里材质、投影开关一致', () => {
    const { fort, mats } = build();
    const bucketMeshes = fort.cityGroup.children.filter(
      (c) => c.name.startsWith('gate-') && !(c instanceof THREE.InstancedMesh),
    );
    expect(bucketMeshes.length).toBeGreaterThan(5);
    for (const mesh of bucketMeshes as THREE.Mesh[]) {
      expect(mesh.castShadow).toBe(true);
      expect(mesh.receiveShadow).toBe(true);
      mesh.geometry.computeBoundingBox();
      const box = mesh.geometry.boundingBox!;
      expect(Number.isFinite(box.max.x) && Number.isFinite(box.min.y)).toBe(true);
    }
    const wallMesh = fort.cityGroup.getObjectByName('gate-wall') as THREE.Mesh;
    expect(wallMesh.material).toBe(mats.wall);
  });

  it('檐灯实例化 32 盏（四塔 × 内外各 4），垛口合批非空', () => {
    const { fort } = build();
    const lanterns = fort.cityGroup.getObjectByName('gate-lanterns') as THREE.InstancedMesh;
    expect(lanterns.count).toBe(32);
    const merlons = fort.cityGroup.getObjectByName('wall-merlons') as THREE.InstancedMesh;
    expect(merlons.count).toBeGreaterThan(0);
    expect(fort.wallMats.wall).toBe(
      (fort.cityGroup.getObjectByName('wall-wall') as THREE.Mesh).material,
    );
  });

  it('门楼板 / 两层瓦顶各建一次，其余材质复用传入实例', () => {
    const { created } = build();
    // board(0x2b1f19) + roofOuter(0x2f6b5f) + roofInner(0x3f5f78)；low 档不换 GLB 故无第四次
    expect(created).toEqual([0x2b1f19, 0x2f6b5f, 0x3f5f78]);
  });
});
