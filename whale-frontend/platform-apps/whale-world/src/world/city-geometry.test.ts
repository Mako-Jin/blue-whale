import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TEX_METERS, archRing, archSpandrel, batter, boxGeo } from './city-geometry';

describe('city-geometry', () => {
  it('盒体 UV 按米缩放：40m 墙用 4m 砖纹时横向只铺 10 个循环', () => {
    const geo = boxGeo(40, 10, 2);
    const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
    expect(uv.count).toBe(24);
    // +x 面：u 由墙厚决定（2 / 4 = 0.5），v 由墙高决定（10 / 4 = 2.5）
    const face = [0, 1, 2, 3].map((i) => [uv.getX(i), uv.getY(i)] as const);
    expect(Math.max(...face.map(([u]) => u))).toBeCloseTo(0.5, 6);
    expect(Math.max(...face.map(([, v]) => v))).toBeCloseTo(2.5, 6);
    expect(TEX_METERS).toBe(4);
  });

  it('收分只内收上部厚度，墙脚保持原宽', () => {
    const geo = new THREE.BoxGeometry(4, 12, 2);
    batter(geo, 'z', 0.3, -6, 6);
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    let topMaxZ = 0;
    let bottomMaxZ = 0;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y > 5.999) topMaxZ = Math.max(topMaxZ, Math.abs(pos.getZ(i)));
      if (y < -5.999) bottomMaxZ = Math.max(bottomMaxZ, Math.abs(pos.getZ(i)));
      expect(Number.isFinite(pos.getX(i))).toBe(true);
      expect(Number.isFinite(y)).toBe(true);
      expect(Number.isFinite(pos.getZ(i))).toBe(true);
    }
    expect(topMaxZ).toBeCloseTo(0.7, 6);
    expect(bottomMaxZ).toBeCloseTo(1, 6);
  });

  it('券顶挤出体尺寸与洞口一致，不向通行高度侵入', () => {
    const geo = archSpandrel(2, 0, 6, 1.4, 0.8);
    geo.computeBoundingBox();
    expect(geo.boundingBox!.min.y).toBeCloseTo(0, 6);
    expect(geo.boundingBox!.max.y).toBeCloseTo(6, 6);
    expect(geo.boundingBox!.max.x).toBeCloseTo(2, 6);
    expect(geo.boundingBox!.min.x).toBeCloseTo(-2, 6);
  });

  it('券脸带外扩 band，尺寸可预测', () => {
    const geo = archRing(2, 0, 1.4, 0.6, 0.6);
    geo.computeBoundingBox();
    expect(geo.boundingBox!.max.x).toBeCloseTo(2.6, 6);
    expect(geo.boundingBox!.min.x).toBeCloseTo(-2.6, 6);
    expect(geo.boundingBox!.max.y).toBeCloseTo(2, 6);
  });
});
