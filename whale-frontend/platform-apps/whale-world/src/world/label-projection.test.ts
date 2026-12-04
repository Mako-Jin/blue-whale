import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { projectLabelToScreen } from './label-projection';

/** 相机在 (0,0,10) 朝 -z 看原点：标签放在 (0,0,10-d) 即为距相机 d 米的正前方 */
function makeCamera(): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(52, 800 / 600, 0.4, 4000);
  camera.position.set(0, 0, 10);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  return camera;
}

const at = (dist: number) => ({ x: 0, y: 0, z: 10 - dist });

describe('projectLabelToScreen', () => {
  it('正前方标签投到画面中心', () => {
    const p = projectLabelToScreen(at(20), makeCamera(), 800, 600, { maxDist: 58 });
    expect(p.visible).toBe(true);
    expect(p.x).toBeCloseTo(400, 6);
    expect(p.y).toBeCloseTo(300, 6);
    expect(p.opacity).toBe(1);
  });

  it('超出最大距离直接隐藏（不写坐标）', () => {
    const p = projectLabelToScreen(at(70), makeCamera(), 800, 600, { maxDist: 58 });
    expect(p).toEqual({ visible: false, x: 0, y: 0, opacity: 0 });
  });

  it('相机背后（投影 z>1）即使很近也隐藏', () => {
    // 相机朝 -z，点在 +z 侧 10 米处
    const p = projectLabelToScreen({ x: 0, y: 0, z: 20 }, makeCamera(), 800, 600, {
      maxDist: 58,
    });
    expect(p.visible).toBe(false);
  });

  it('默认淡出：0.65×maxDist 起淡，到 maxDist 收到下限 0.12', () => {
    const camera = makeCamera();
    const start = projectLabelToScreen(at(58 * 0.65), camera, 800, 600, { maxDist: 58 });
    expect(start.opacity).toBeCloseTo(1, 6);
    const edge = projectLabelToScreen(at(58), camera, 800, 600, { maxDist: 58 });
    expect(edge.visible).toBe(true);
    expect(edge.opacity).toBeCloseTo(0.12, 6);
  });

  it('默认淡出在中段线性下降', () => {
    const p = projectLabelToScreen(at(45), makeCamera(), 800, 600, { maxDist: 58 });
    // 1 - (45 - 37.7) / 20.3
    expect(p.opacity).toBeCloseTo(1 - 7.3 / 20.3, 6);
  });

  it('自定义淡出窗口（传送门口径 26 起、跨 16 米）', () => {
    const camera = makeCamera();
    const opts = { maxDist: 42, fadeStart: 26, fadeSpan: 16 };
    expect(projectLabelToScreen(at(10), camera, 800, 600, opts).opacity).toBe(1);
    expect(projectLabelToScreen(at(26), camera, 800, 600, opts).opacity).toBeCloseTo(1, 6);
    expect(projectLabelToScreen(at(34), camera, 800, 600, opts).opacity).toBeCloseTo(0.5, 6);
    expect(projectLabelToScreen(at(42), camera, 800, 600, opts).opacity).toBeCloseTo(0.12, 6);
  });

  it('可抬高淡出下限，避免远处标签彻底消失', () => {
    const p = projectLabelToScreen(at(58), makeCamera(), 800, 600, {
      maxDist: 58,
      minOpacity: 0.5,
    });
    expect(p.opacity).toBeCloseTo(0.5, 6);
  });

  it('画面坐标随高度上移（y 变小）', () => {
    const camera = makeCamera();
    const flat = projectLabelToScreen(at(20), camera, 800, 600, { maxDist: 58 });
    const high = projectLabelToScreen({ x: 0, y: 8, z: -10 }, camera, 800, 600, {
      maxDist: 58,
    });
    expect(high.visible).toBe(true);
    expect(high.y).toBeLessThan(flat.y);
  });
});
