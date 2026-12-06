/**
 * 夜景灯位表：落位规则的边界（不要插进城墙/皇城/坊台基里）。
 *
 * <p>这些断言都是「站上去会穿模」或「灯白白浪费」的具体情形，实机看不出来
 * ——一排灯里混进一盏插在墙里的，夜里只会少一格亮。</p>
 */
import { describe, expect, it } from 'vitest';
import { LAMP_OFFSET, collectLampSlots } from './night-lamps';

const GEO = { outerWall: 110, innerWall: 58, ringRoadRadius: 76, royalWall: 30 };
const slots = collectLampSlots(GEO);
const dist = (s: { x: number; z: number }) => Math.hypot(s.x, s.z);

describe('night-lamps 落位', () => {
  it('南北中轴两侧都有灯，横向偏移一致（灯柱在御道边、不压路面中线）', () => {
    const axis = slots.filter((s) => Math.abs(s.x - LAMP_OFFSET) < 0.01 && s.z !== 0);
    expect(axis.length).toBeGreaterThanOrEqual(8);
    expect(slots.some((s) => Math.abs(s.x + LAMP_OFFSET) < 0.01 && s.z > 20)).toBe(true);
  });

  it('东西御道也排了灯（原先只有中轴一条街有灯，夜里东西向全黑）', () => {
    const cross = slots.filter((s) => Math.abs(s.z - LAMP_OFFSET) < 0.01 && Math.abs(s.x) > 20);
    expect(cross.length).toBeGreaterThanOrEqual(8);
  });

  it('没有灯掉进皇城里（皇城广场只在外圈 r=40 上）', () => {
    expect(slots.filter((s) => dist(s) < GEO.royalWall + 4).length).toBe(0);
  });

  it('没有灯插进内城墙带（轴线方向 innerWall±10 一律跳过）', () => {
    /* 只看贴着轴线的那两排（|x|<12 看 z，|z|<12 看 x）：环城路那 12 盏本来就在
       坊间空档里，横坐标落在 48~68 是正常的，不是「插进墙」。 */
    const axisOnly = slots.filter((s) => Math.abs(s.x) < 12 || Math.abs(s.z) < 12);
    const inBand = axisOnly.filter((s) => {
      const along = Math.abs(s.x) < 12 ? Math.abs(s.z) : Math.abs(s.x);
      return along > GEO.innerWall - 10 && along < GEO.innerWall + 10;
    });
    expect(inBand.length).toBe(0);
  });

  it('灯都在墙内侧留白范围内，不会穿出外墙', () => {
    expect(slots.every((s) => Math.max(Math.abs(s.x), Math.abs(s.z)) <= GEO.outerWall - 6)).toBe(
      true,
    );
  });

  it('环城路 24 盏（十二个坊间空档各两盏），都在 r=76 上', () => {
    const ring = slots.filter((s) => Math.abs(dist(s) - GEO.ringRoadRadius) < 0.05);
    expect(ring.length).toBe(24);
    /* 十二坊落在 15°+30k；灯在 30k±8°，与最近坊心至少差 7°（坊只占 ±3.6°） */
    for (const s of ring) {
      const deg = (Math.atan2(s.z, s.x) * 180) / Math.PI;
      const toDistrict = (((deg - 15) % 30) + 30) % 30;
      const gap = Math.min(toDistrict, 30 - toDistrict);
      expect(gap).toBeGreaterThan(3.6);
    }
  });

  it('没有重复灯位（路口不会叠两根柱子）', () => {
    const keys = new Set(slots.map((s) => `${s.x.toFixed(1)},${s.z.toFixed(1)}`));
    expect(keys.size).toBe(slots.length);
  });

  it('总量够密：全城 40 盏以上（改前只有中轴 14 盏）', () => {
    expect(slots.length).toBeGreaterThanOrEqual(40);
  });
});
