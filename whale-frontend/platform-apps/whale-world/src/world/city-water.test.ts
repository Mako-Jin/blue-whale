import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createCityWater, riverRibbonGeometry } from './city-water';
import { TRIBS } from './terrain';

describe('河道条带几何（P5.2 第十片）', () => {
  it('顶点与索引数量按步长展开，索引不越界', () => {
    const geo = riverRibbonGeometry((t) => ({ x: t, z: 0 }), -10, 10, 3, -4.4, 8);
    const pos = geo.getAttribute('position');
    const index = geo.getIndex()!;
    expect(pos.count).toBe((8 + 1) * 2);
    expect(index.count).toBe(8 * 6);
    expect(index.array[0]).toBe(0);
    expect(index.array[1]).toBe(1);
    expect(index.array[2]).toBe(2);
    expect(Math.max(...Array.from(index.array as ArrayLike<number>))).toBe(pos.count - 1);
  });

  it('沿法线左右各展开半个河宽，高度恒定', () => {
    const halfWidth = 5;
    const geo = riverRibbonGeometry((t) => ({ x: t, z: 0 }), 0, 4, halfWidth, -4.4, 4);
    const pos = geo.getAttribute('position');
    for (let i = 0; i < pos.count; i += 2) {
      const left = { x: pos.getX(i), y: pos.getY(i), z: pos.getZ(i) };
      const right = { x: pos.getX(i + 1), y: pos.getY(i + 1), z: pos.getZ(i + 1) };
      // 中线沿 x 轴：左右点同 x、z 相差一个河宽
      expect(left.x).toBeCloseTo(right.x, 6);
      expect(left.z).toBeCloseTo(-halfWidth, 6);
      expect(right.z).toBeCloseTo(halfWidth, 6);
      expect(left.y).toBeCloseTo(-4.4, 4);
      expect(right.y).toBeCloseTo(-4.4, 4);
    }
  });

  it('中线退化为一点时不会产生 NaN', () => {
    const geo = riverRibbonGeometry(() => ({ x: 0, z: 0 }), 0, 10, 2, -4.4, 3);
    const pos = geo.getAttribute('position');
    for (let i = 0; i < pos.count * 3; i += 1) {
      expect(Number.isFinite((pos.array as ArrayLike<number>)[i])).toBe(true);
    }
  });
});

function fakeScene() {
  const meshes: THREE.Mesh[] = [];
  const scene = { add: (m: THREE.Mesh) => meshes.push(m) } as unknown as THREE.Scene;
  return { scene, meshes };
}

describe('水系装配（P5.2 第十片）', () => {
  it('主河一条 + 每条支流一条，全部半透明且后渲染', () => {
    const { scene, meshes } = fakeScene();
    createCityWater({ scene, quality: 'mid' });

    expect(meshes).toHaveLength(1 + TRIBS.length);
    for (const mesh of meshes) {
      expect(mesh.renderOrder).toBe(1);
      const mat = mesh.material as THREE.ShaderMaterial;
      expect(mat.transparent).toBe(true);
      expect(mat.side).toBe(THREE.DoubleSide);
    }
  });

  it('low 档用简化片元，mid 档用值噪声片元', () => {
    const low = fakeScene();
    createCityWater({ scene: low.scene, quality: 'low' });
    const lowMat = low.meshes[0].material as THREE.ShaderMaterial;
    expect(lowMat.fragmentShader).toContain('ripple');
    expect(lowMat.fragmentShader).not.toContain('vnoise');

    const mid = fakeScene();
    const midHandle = createCityWater({ scene: mid.scene, quality: 'mid' });
    const midMat = mid.meshes[0].material as THREE.ShaderMaterial;
    expect(midMat.fragmentShader).toContain('vnoise');
    // 材质与句柄共用同一批 uniform 对象，改值立刻生效
    expect(midMat.uniforms.uTime).toBe(midHandle.uniforms.uTime);
  });

  it('相位 / 天光 / 日照同步写进共享 uniform', () => {
    const { scene, meshes } = fakeScene();
    const water = createCityWater({ scene, quality: 'high' });

    water.tick(12.5);
    const horizon = new THREE.Color(0x336699);
    water.setHorizon(horizon);
    const dir = new THREE.Vector3(0.2, 0.9, 0.3);
    const sun = new THREE.Color(0xffe0b0);
    water.setSun(dir, sun, 0.4);

    const uniforms = (meshes[0].material as THREE.ShaderMaterial).uniforms;
    expect(uniforms.uTime.value).toBe(12.5);
    expect((uniforms.uSky.value as THREE.Color).getHex()).toBe(horizon.getHex());
    expect((uniforms.uSunDir.value as THREE.Vector3).toArray()).toEqual(dir.toArray());
    expect((uniforms.uSunColor.value as THREE.Color).getHex()).toBe(sun.getHex());
    expect(uniforms.uSunIntensity.value).toBe(0.4);
    expect(water.uniforms.uTime.value).toBe(12.5);
  });
});
