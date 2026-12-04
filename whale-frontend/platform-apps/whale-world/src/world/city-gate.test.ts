import { describe, expect, it } from 'vitest';
import { buildGateTower, createGateBuckets, type GateSink } from './city-gate';

function sink(): GateSink {
  return {
    buckets: createGateBuckets(),
    signs: [],
    lanternPos: [],
    anchors: [],
    modelEntries: [],
  };
}

/** e2e 软渲染档：跳过金字面片（node 环境没有 canvas），结构照建 */
const LOW = { quality: 'low' as const, modelAssets: {} };

describe('city-gate', () => {
  it('有门名的门楼：城台/城楼/匾额/檐灯齐备', () => {
    const s = sink();
    buildGateTower(s, LOW, 0, 96, 0, 1, 'roofOuter', '南薰門');

    // 城台是一件 20×4×9 的盒体，中心在 y=12
    const platform = s.buckets.wall[0];
    platform.computeBoundingBox();
    const box = platform.boundingBox!;
    expect(box.max.x - box.min.x).toBeCloseTo(20, 6);
    expect((box.max.y + box.min.y) / 2).toBeCloseTo(12, 6);

    expect(s.anchors).toEqual([{ x: 0, z: 96, yaw: 0 }]);
    // 匾额漆地两面各一块；金字面片在 low 档不建
    expect(s.buckets.board).toHaveLength(2);
    expect(s.signs).toHaveLength(0);
    // 檐灯每面 4 盏 × 内外两面
    expect(s.lanternPos).toHaveLength(8);
    // 灯位是世界坐标：门楼在 z=96，局部 ±5.55 落在 90.45 / 101.55（每盏先内后外）
    expect(s.lanternPos[0].z).toBeCloseTo(96 - 5.55, 6);
    expect(s.lanternPos[1].z).toBeCloseTo(96 + 5.55, 6);
    expect(s.lanternPos[0].x).toBeCloseTo(-6.3, 6);
    expect(s.lanternPos[0].y).toBeCloseTo(19.3, 6);
  });

  it('内城门（无门名）：不挂匾不挂灯，只建结构', () => {
    const s = sink();
    buildGateTower(s, LOW, 0, 62, 0, 0.78, 'roofInner', null);

    expect(s.anchors).toHaveLength(0);
    expect(s.lanternPos).toHaveLength(0);
    expect(s.buckets.board).toHaveLength(0);
    expect(s.buckets.roofInner.length).toBe(2);
    expect(s.buckets.roofOuter).toHaveLength(0);
  });

  it('瓦色按门型分桶，鸱吻与正脊走金色桶', () => {
    const s = sink();
    buildGateTower(s, LOW, 0, 96, 0, 1, 'roofOuter', '望江門');

    const b = s.buckets;
    expect(b.roofOuter).toHaveLength(2);
    expect(b.gold).toHaveLength(3);
    // 十二根柱子（8 檐柱 + 4 山面）
    expect(b.redDark.filter((g) => g.type === 'CylinderGeometry')).toHaveLength(12);
  });
});
