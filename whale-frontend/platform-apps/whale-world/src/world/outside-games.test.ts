// 城外玩法注册表单测：第一个游戏类只有南郊农庄，32 块菜畦互不重叠，
// 最近菜畦判定与围栏可行走域自洽。

import { describe, expect, it } from 'vitest';
import { FARM, FARM_PLOT_POSITIONS, nearestFarmPlot } from './farm-layout';
import { NANJIAO_FARM, OUTSIDE_GAMES, outsideGameOf } from './outside-games';

describe('城外玩法注册表', () => {
  it('nodeKey 唯一，南郊农庄是第一条', () => {
    const keys = OUTSIDE_GAMES.map((game) => game.nodeKey);
    expect(new Set(keys).size).toBe(keys.length);
    expect(OUTSIDE_GAMES[0].nodeKey).toBe('nanjiao-farm');
    expect(outsideGameOf('nanjiao-farm')).toBe(NANJIAO_FARM);
    expect(outsideGameOf('nope')).toBeUndefined();
  });

  it('农庄可行走域落在围栏内', () => {
    const { walkable, fence } = FARM;
    expect(walkable.minX).toBeGreaterThan(fence.minX);
    expect(walkable.maxX).toBeLessThan(fence.maxX);
    expect(walkable.minZ).toBeGreaterThan(fence.minZ);
    expect(walkable.maxZ).toBeLessThan(fence.maxZ);
  });

  it('32 块菜畦，位置唯一且不重叠', () => {
    expect(FARM_PLOT_POSITIONS).toHaveLength(FARM.plot.cols * FARM.plot.rows);
    const keys = FARM_PLOT_POSITIONS.map((p) => `${p.x}:${p.z}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const a of FARM_PLOT_POSITIONS) {
      for (const b of FARM_PLOT_POSITIONS) {
        if (a.index === b.index) continue;
        if (a.z === b.z) expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(FARM.plot.w);
        else if (a.x === b.x) expect(Math.abs(a.z - b.z)).toBeGreaterThanOrEqual(FARM.plot.d);
      }
    }
  });

  it('最近菜畦按交互半径取，站远处返回 null', () => {
    const first = FARM_PLOT_POSITIONS[0];
    expect(nearestFarmPlot(first.x, first.z)).toBe(first.index);
    expect(nearestFarmPlot(0, 0)).toBeNull();
  });
});
