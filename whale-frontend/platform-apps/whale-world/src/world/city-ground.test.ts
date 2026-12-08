import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  GROUND_SEGMENTS,
  GROUND_SIZE,
  createCityGround,
  groundColorAt,
} from './city-ground';
import { estimateGeometryBytes } from './scene-budget';
import { NORTH_RIVER, terrainHeight } from './terrain';

describe('地面顶点色（P5.2 第十一片）', () => {
  it('城内地面是草地 / 田块，绿色通道主导', () => {
    const c = groundColorAt(0, 0);
    expect(c.g).toBeGreaterThan(c.r);
    expect(c.g).toBeGreaterThan(c.b);
  });

  it('河床中心被河泥覆盖（最后一层权重为 1）', () => {
    const z = NORTH_RIVER(0);
    expect(terrainHeight(0, z)).toBeLessThan(-2);
    const c = groundColorAt(0, z);
    const mud = new THREE.Color(0x6d6247);
    expect(c.getHex()).toBe(mud.getHex());
  });

  it('坡地按高度叠岩屑：蓝通道明显高于平地', () => {
    const plain = groundColorAt(0, 0);
    const hill = groundColorAt(300, 100);
    expect(terrainHeight(300, 100)).toBeGreaterThan(8);
    expect(hill.b).toBeGreaterThan(plain.b);
  });

  it('同一坐标重复求值稳定，且不产生 NaN / 越界分量', () => {
    for (let x = -360; x <= 360; x += 60) {
      for (let z = -360; z <= 360; z += 60) {
        const a = groundColorAt(x, z);
        const b = groundColorAt(x, z);
        for (const c of [a.r, a.g, a.b]) {
          expect(Number.isFinite(c)).toBe(true);
          expect(c).toBeGreaterThanOrEqual(0);
          expect(c).toBeLessThanOrEqual(1);
        }
        expect(a.getHex()).toBe(b.getHex());
      }
    }
  });

  it('传入 out 时复用同一实例', () => {
    const out = new THREE.Color();
    expect(groundColorAt(10, 10, out)).toBe(out);
  });
});

function fakeScene() {
  const meshes: THREE.Mesh[] = [];
  const scene = { add: (m: THREE.Mesh) => meshes.push(m) } as unknown as THREE.Scene;
  return { scene, meshes };
}

describe('地面装配（P5.2 第十一片）', () => {
  it('一张平面网格：顶点抬到地形高度，顶点色与材质开关就位', () => {
    const { scene, meshes } = fakeScene();
    const ground = createCityGround({ scene });

    expect(meshes).toHaveLength(1);
    expect(meshes[0]).toBe(ground.mesh);
    expect(ground.mesh.receiveShadow).toBe(true);

    const geo = ground.mesh.geometry;
    const pos = geo.getAttribute('position');
    // GROUND_SEGMENTS 段 → (n+1)² 顶点
    expect(pos.count).toBe((GROUND_SEGMENTS + 1) * (GROUND_SEGMENTS + 1));
    expect(geo.getAttribute('color').count).toBe(pos.count);
    expect(ground.material.vertexColors).toBe(true);

    geo.computeBoundingBox();
    const box = geo.boundingBox!;
    expect(box.max.x - box.min.x).toBeCloseTo(GROUND_SIZE, 4);
    expect(box.max.z - box.min.z).toBeCloseTo(GROUND_SIZE, 4);

    // 抽三个顶点核对：高度取自地形，颜色取自 groundColorAt
    for (const i of [0, Math.floor(pos.count / 3), pos.count - 1]) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      expect(pos.getY(i)).toBeCloseTo(terrainHeight(x, z), 5);
      const expected = groundColorAt(x, z);
      const colors = geo.getAttribute('color');
      expect(colors.getX(i)).toBeCloseTo(expected.r, 5);
      expect(colors.getY(i)).toBeCloseTo(expected.g, 5);
      expect(colors.getZ(i)).toBeCloseTo(expected.b, 5);
    }
  });

  it('几何不带 uv：材质没有 map，这份 316KB 的 uv 从头到尾没人读', () => {
    const { scene } = fakeScene();
    const geo = createCityGround({ scene }).mesh.geometry;
    expect(geo.getAttribute('uv')).toBeUndefined();
    // 地面唯一用得到的属性是 position / normal / color 三份
    expect(Object.keys(geo.attributes).sort()).toEqual(['color', 'normal', 'position']);
  });

  it('几何有名有姓：体量报表里能认出这是地面网格', () => {
    const { scene } = fakeScene();
    expect(createCityGround({ scene }).mesh.geometry.name).toBe('city-ground-grid');
  });

  it('体量账钉死：顶点 3×311KB + 索引 307KB = 1.18MB、三角 5.12 万（P5.3 第四片）', () => {
    const { scene } = fakeScene();
    const geo = createCityGround({ scene }).mesh.geometry;
    const verts = (GROUND_SEGMENTS + 1) ** 2;
    /* 属性：position / normal / color 各 3 float；索引：段² × 2 三角 × 3 顶点，Uint16 */
    expect(verts).toBe(161 * 161);
    expect(estimateGeometryBytes(geo)).toBe(verts * 3 * 4 * 3 + GROUND_SEGMENTS ** 2 * 6 * 2);
    expect(estimateGeometryBytes(geo)).toBe(1_240_356);
    expect(geo.index!.count / 3).toBe(51_200);
  });
});
