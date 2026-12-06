import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createPalace, faceCenter, type PalaceDeps } from './palace';

function deps(): PalaceDeps {
  return {
    box: (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat),
    material: (color, opts) =>
      new THREE.MeshStandardMaterial({ color, roughness: Number(opts.roughness ?? 1) }),
    plaqueTexture: () => new THREE.Texture(),
    stone: new THREE.MeshStandardMaterial({ color: 0x999999 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xc9a227 }),
  };
}

const boxParams = (m: THREE.Mesh) => (m.geometry as THREE.BoxGeometry).parameters;
const cylParams = (m: THREE.Mesh) => (m.geometry as THREE.CylinderGeometry).parameters;

describe('palace', () => {
  it('自下而上的层级与尺寸：台基/殿身/重檐/正脊', () => {
    const g = createPalace({ x: 0, z: 0, w: 27, d: 16, name: '太和殿' }, deps());
    const baseH = 2.6;
    const bodyH = 6.4;

    const meshes = g.children as THREE.Mesh[];
    const base = meshes.find(
      (m) => m.geometry.type === 'BoxGeometry' && m.position.y === baseH / 2,
    )!;
    expect(boxParams(base).width).toBeCloseTo(27 + 9, 6);
    expect(boxParams(base).depth).toBeCloseTo(16 + 9, 6);

    // 殿身坐在台基上
    const body = meshes.find((m) => m.position.y === baseH + bodyH / 2)!;
    expect(boxParams(body).height).toBeCloseTo(bodyH, 6);

    // 两重檐：两个四棱台（CylinderGeometry radialSegments=4）
    const roofs = meshes.filter(
      (m) => m.geometry.type === 'CylinderGeometry' && cylParams(m).radialSegments === 4,
    );
    expect(roofs).toHaveLength(2);
    expect(roofs[0].position.y).toBeLessThan(roofs[1].position.y);

    // 正脊 + 两只鸱吻都在金色材质上
    const gold = meshes.filter(
      (m) => (m.material as THREE.MeshStandardMaterial).color.getHex() === 0xc9a227,
    );
    expect(gold).toHaveLength(3);
  });

  it('S 级三层台基：逐层收进、总高不变、南向八级台阶', () => {
    const g = createPalace(
      { x: 0, z: 0, w: 27, d: 16, name: '数枢殿', baseTiers: 3 },
      deps(),
    );
    const meshes = g.children as THREE.Mesh[];
    const tiers = meshes.filter(
      (m) => m.geometry.type === 'BoxGeometry' && boxParams(m).width >= 27 + 7,
    );
    expect(tiers).toHaveLength(3);
    const sorted = [...tiers].sort((a, b) => a.position.y - b.position.y);
    expect(boxParams(sorted[0]).width).toBeCloseTo(27 + 9, 6);
    expect(boxParams(sorted[1]).width).toBeCloseTo(27 + 8, 6);
    expect(boxParams(sorted[2]).width).toBeCloseTo(27 + 7, 6);
    const top = Math.max(...tiers.map((t) => t.position.y + boxParams(t).height / 2));
    expect(top).toBeCloseTo(2.6, 6);

    const stairs = meshes.filter(
      (m) => m.geometry.type === 'BoxGeometry' && Math.abs(boxParams(m).width - 27 * 0.42) < 1e-6,
    );
    expect(stairs).toHaveLength(8);
  });

  it('廊柱数按面宽推出，前后两面成对', () => {
    const g = createPalace({ x: 0, z: 0, w: 27, d: 16, name: '太和殿' }, deps());
    const cols = (g.children as THREE.Mesh[]).filter(
      (m) => m.geometry.type === 'CylinderGeometry' && cylParams(m).radialSegments === 10,
    );
    // front = round(27/3) = 9 根 × 前后两面
    expect(cols).toHaveLength(18);
  });

  it('匾额挂 userData.plaque（换模时保留），并按 yaw 整体朝向', () => {
    const g = createPalace(
      { x: 12, z: -8, w: 27, d: 16, name: '太和殿', yaw: Math.PI / 2, scale: 0.5 },
      deps(),
    );
    expect(g.position.x).toBeCloseTo(12, 6);
    expect(g.position.z).toBeCloseTo(-8, 6);
    expect(g.rotation.y).toBeCloseTo(Math.PI / 2, 6);
    expect(g.userData.plaque).toBeInstanceOf(THREE.Mesh);
    // 匾额在殿身正面（局部 +z 一侧）
    expect((g.userData.plaque as THREE.Mesh).position.z).toBeGreaterThan(0);
  });

  it('朝向统一指向城池中心', () => {
    expect(faceCenter(0, -60)).toBeCloseTo(0, 6); // 南侧 → 朝北（yaw 0）
    expect(faceCenter(60, 0)).toBeCloseTo(-Math.PI / 2, 6);
    expect(faceCenter(-60, 0)).toBeCloseTo(Math.PI / 2, 6);
  });
});
