import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  MERLON_H,
  buildWallSide,
  createWallBatch,
  flushMerlons,
  type WallBatch,
  type WallMaterials,
} from './city-wall';

interface Emit {
  bucket: 'wall' | 'ashlar';
  box: THREE.Box3;
}

/** 记录每件几何的世界包围盒（emit 已经把几何移到目标位）。 */
function recorder(): { batch: WallBatch; emits: Emit[] } {
  const emits: Emit[] = [];
  return {
    emits,
    batch: {
      emit(bucket, geo, x, y, z, ry = 0) {
        if (ry) geo.rotateY(ry);
        geo.translate(x, y, z);
        geo.computeBoundingBox();
        emits.push({ bucket, box: geo.boundingBox!.clone() });
      },
      flush() {
        /* 测试不建 mesh */
      },
    },
  };
}

const BASE = {
  half: 96,
  height: 10,
  thick: 3.2,
  along: 'x' as const,
  sign: 1,
  gateW: 17,
  gateH: 9.2,
};

describe('city-wall', () => {
  it('墙体盒体只铺门洞两侧，绝不跨过门洞', () => {
    const { batch, emits } = recorder();
    buildWallSide({ ...BASE, batch, merlonSink: [] });

    // 墙段盒体的宽度就是 (2×half − 门宽)/2，中心外移到门洞两侧
    const segW = (BASE.half * 2 - BASE.gateW) / 2;
    const wallBoxes = emits.filter((e) => e.bucket === 'wall');
    const sideBoxes = wallBoxes.filter((e) => {
      const x = e.box.getCenter(new THREE.Vector3()).x;
      return Math.abs(Math.abs(x) - (BASE.gateW / 2 + segW / 2)) < 1e-6;
    });
    expect(sideBoxes).toHaveLength(2);
    for (const e of sideBoxes) {
      // 内侧边不侵入门洞：|中心| − 半宽 ≥ 门半宽
      const inner =
        Math.abs(e.box.getCenter(new THREE.Vector3()).x) - (e.box.max.x - e.box.min.x) / 2;
      expect(inner).toBeGreaterThanOrEqual(BASE.gateW / 2 - 1e-6);
    }
  });

  it('垛口站在压顶+女墙之上，且让开券门', () => {
    const sink: THREE.Matrix4[] = [];
    const { batch } = recorder();
    buildWallSide({ ...BASE, batch, merlonSink: sink });

    expect(sink.length).toBeGreaterThan(20);
    // 站立面 = 墙顶(+1) + 压顶 0.18 + 压顶石厚 0.18 + 女墙 0.75
    const merlonY = BASE.height + 1 + 0.18 + 0.18 + 0.75;
    for (const m of sink) {
      const pos = new THREE.Vector3().setFromMatrixPosition(m);
      expect(pos.y).toBeCloseTo(merlonY + MERLON_H / 2, 6);
      // 沿 x 方向让开门洞两侧各 0.5 米
      expect(Math.abs(pos.x)).toBeGreaterThanOrEqual(BASE.gateW / 2 + 0.5 - 1e-6);
      expect(pos.z).toBeCloseTo(BASE.half, 6);
    }
  });

  it('券脸石内外各一条，券门抱框可整组关掉', () => {
    const withFrame = recorder();
    buildWallSide({ ...BASE, batch: withFrame.batch, merlonSink: [] });
    const withoutFrame = recorder();
    buildWallSide({ ...BASE, batch: withoutFrame.batch, frame: false, merlonSink: [] });

    // 关掉抱框只少 4 件整石（内外两面 × 两侧竖抱框）
    const count = (e: Emit[]) => e.filter((i) => i.bucket === 'ashlar').length;
    expect(count(withFrame.emits) - count(withoutFrame.emits)).toBe(4);
  });

  it('合批把砖/整石各并成一个 mesh，命名便于 e2e 点名', () => {
    const mats: WallMaterials = {
      wall: new THREE.MeshStandardMaterial(),
      ashlar: new THREE.MeshStandardMaterial(),
    };
    const group = new THREE.Group();
    const batch = createWallBatch(mats);
    buildWallSide({ ...BASE, batch, merlonSink: [] });
    batch.flush(group);

    expect(group.children).toHaveLength(2);
    const names = group.children.map((c) => c.name).sort();
    expect(names).toEqual(['wall-ashlar', 'wall-wall']);
    expect(group.children.every((c) => c instanceof THREE.Mesh)).toBe(true);
  });

  it('垛口缺省尺寸与按组 flush：空桶不建 mesh', () => {
    const mats: WallMaterials = {
      wall: new THREE.MeshStandardMaterial(),
      ashlar: new THREE.MeshStandardMaterial(),
    };
    const group = new THREE.Group();
    flushMerlons([], group, mats);
    expect(group.children).toHaveLength(0);

    flushMerlons([new THREE.Matrix4()], group, mats);
    expect(group.children).toHaveLength(1);
    expect((group.children[0] as THREE.InstancedMesh).count).toBe(1);
  });
});
