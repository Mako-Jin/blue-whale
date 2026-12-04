import { describe, expect, it } from 'vitest';
import { districtScreenPose } from './city-screens';
import { PALACES } from './layout';

describe('districtScreenPose', () => {
  it('十二坊每座都能算出落点（找不到坊就返回 null，绝不瞎摆）', () => {
    for (const palace of PALACES) {
      const pose = districtScreenPose(palace.nodeKey);
      expect(pose, palace.nodeKey).not.toBeNull();
      expect(pose!.facing).toBeCloseTo(palace.yaw, 6);
    }
  });

  it('落点沿正面法线退 9.67 米、再沿切向偏 2.04 米（户部实测公式）', () => {
    const palace = PALACES.find((p) => p.nodeKey === 'hubu-hall');
    expect(palace).toBeDefined();
    const pose = districtScreenPose('hubu-hall')!;
    const frontX = Math.sin(palace!.yaw);
    const frontZ = Math.cos(palace!.yaw);
    const lateralX = Math.cos(palace!.yaw);
    const lateralZ = -Math.sin(palace!.yaw);
    expect(pose.x).toBeCloseTo(palace!.x + 9.67 * frontX + 2.04 * lateralX, 6);
    expect(pose.z).toBeCloseTo(palace!.z + 9.67 * frontZ + 2.04 * lateralZ, 6);
  });

  it('屏风落在台基之外（台基深 (d+9)×scale，屏风要退出去才不插进台基）', () => {
    for (const palace of PALACES) {
      const pose = districtScreenPose(palace.nodeKey)!;
      const dx = pose.x - palace.x;
      const dz = pose.z - palace.z;
      const front = dx * Math.sin(palace.yaw) + dz * Math.cos(palace.yaw);
      const halfDepth = ((palace.d + 9) * palace.scale) / 2;
      expect(front, palace.nodeKey).toBeGreaterThan(halfDepth - 0.2);
    }
  });

  it('未知节点返回 null（宁可少一块屏，也不摆错位置）', () => {
    expect(districtScreenPose('no-such-hall')).toBeNull();
  });
});
