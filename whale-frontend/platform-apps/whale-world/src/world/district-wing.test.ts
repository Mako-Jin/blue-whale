import { describe, expect, it } from 'vitest';
import {
  DISTRICTS,
  DISTRICT_WING,
  DISTRICT_WING_ENTRIES,
} from './layout';

describe('十二坊东厢可进入门槛（P2.7）', () => {
  it('每坊一个东厢入口，落在正房与厢房之间的支巷里', () => {
    expect(DISTRICT_WING_ENTRIES).toHaveLength(DISTRICTS.length);
    for (const d of DISTRICTS) {
      const entry = DISTRICT_WING_ENTRIES.find(
        (e) => e.nodeKey === `${d.nodeKey}-east-wing`,
      );
      expect(entry, d.nodeKey).toBeDefined();
      if (!entry) continue;
      expect(entry.name).toContain('东厢');
      // 入口距坊心 9.4 米：既在坊内，也在正房台基（8.55）之外
      const dist = Math.hypot(entry.x - d.x, entry.z - d.z);
      expect(dist, d.nodeKey).toBeGreaterThan(8.6);
      expect(dist, d.nodeKey).toBeLessThan(12);
      // 入口朝 +x（厢房门方向），与坊组旋转同口径
      expect(entry.yaw).toBeCloseTo(d.yaw + Math.PI / 2, 6);
    }
  });

  it('入口点在厢房碰撞盒外、正房台基外，留出可站立的支巷', () => {
    for (const d of DISTRICTS) {
      const entry = DISTRICT_WING_ENTRIES.find(
        (e) => e.nodeKey === `${d.nodeKey}-east-wing`,
      );
      if (!entry) continue;
      const dx = entry.x - d.x;
      const dz = entry.z - d.z;
      const cos = Math.cos(d.yaw);
      const sin = Math.sin(d.yaw);
      // 世界 → 坊内局部（city.ts 坊组变换的逆）
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      expect(lx, d.nodeKey).toBeGreaterThan(8.55);
      expect(Math.abs(lx - DISTRICT_WING.centerX), d.nodeKey).toBeGreaterThan(
        DISTRICT_WING.halfW + 0.5,
      );
      expect(Math.abs(lz - DISTRICT_WING.centerZ), d.nodeKey).toBeLessThan(
        DISTRICT_WING.halfD,
      );
    }
  });
});
