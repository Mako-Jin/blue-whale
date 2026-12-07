import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createCityPortals } from './city-portals';
import type { PlacedPalace } from './city-palaces';
import { MAIN_PORTAL } from './layout';

function palace(x: number, z: number, color: number, yaw: number): PlacedPalace {
  return {
    nodeKey: `stub-${x}`,
    name: '配殿',
    sub: 'sub',
    route: '/stub',
    x,
    z,
    yaw,
    portal: { x, z, color },
    group: new THREE.Group(),
  } as unknown as PlacedPalace;
}

describe('传送门数据与装配（P5.2 第十九片）', () => {
  it('主门在前且不带宫殿，宫殿门带上自己的 palace', () => {
    const palaces = [palace(10, 20, 0x33ccff, 0.5), palace(-30, 40, 0xffaa00, -1.2)];
    const { portals } = createCityPortals({
      scene: new THREE.Scene(),
      palaces,
      stone: new THREE.MeshBasicMaterial(),
    });

    expect(portals).toHaveLength(palaces.length + 1);
    const [main, first, second] = portals;
    expect(main.main).toBe(true);
    expect(main.palace).toBeUndefined();
    expect(main.x).toBe(MAIN_PORTAL.x);
    expect(main.z).toBe(MAIN_PORTAL.z);
    expect(main.color).toBe(MAIN_PORTAL.color);

    expect(first.palace).toBe(palaces[0]);
    expect(first.x).toBe(10);
    expect(first.z).toBe(20);
    expect(first.color).toBe(0x33ccff);
    expect(first.yaw).toBe(0.5);

    expect(second.nodeKey).toBe(palaces[1].nodeKey);
  });

  it('实例数量与门数一致，光环基准矩阵抬到 3.2 米', () => {
    const palaces = [palace(10, 20, 0x33ccff, 0.5)];
    const { portals, ringMesh, ringBase, discUTime } = createCityPortals({
      scene: new THREE.Scene(),
      palaces,
      stone: new THREE.MeshBasicMaterial(),
    });

    expect(ringMesh.count).toBe(portals.length);
    expect(ringBase).toHaveLength(portals.length);

    const p = new THREE.Vector3().setFromMatrixPosition(ringBase[1]);
    expect(p.x).toBeCloseTo(10, 6);
    expect(p.y).toBeCloseTo(3.2, 6);
    expect(p.z).toBeCloseTo(20, 6);

    discUTime.value = 3;
    expect(discUTime.value).toBe(3);
  });

  it('四件合批 mesh 全部挂到场景（石台 / 地面辉光 / 光环 / 纹盘）', () => {
    const scene = new THREE.Scene();
    createCityPortals({
      scene,
      palaces: [palace(10, 20, 0x33ccff, 0.5)],
      stone: new THREE.MeshBasicMaterial(),
    });
    expect(scene.children).toHaveLength(4);
  });
});
