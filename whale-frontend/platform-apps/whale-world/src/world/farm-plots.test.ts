// 农事状态机单测：生长按绝对时间推进、浇水缩短、非适种季停长、
// 空地 / 已种 / 成熟 / 收获四类动作互斥。

import { describe, expect, it } from 'vitest';
import { FARM_CROPS, cropForSeason, cropOf, seasonFactor } from './farm-crops';
import {
  FARM_PLOT_COUNT,
  emptyPlot,
  growthOf,
  harvestPlot,
  normalizePlots,
  plantPlot,
  plotActionOf,
  waterPlot,
} from './farm-plots';

const T0 = 1_000_000;
const qingcai = cropOf('qingcai')!;

describe('作物表', () => {
  it('四季各一种作物，id 唯一', () => {
    expect(new Set(FARM_CROPS.map((c) => c.id)).size).toBe(FARM_CROPS.length);
    expect([0, 1, 2, 3].map((s) => cropForSeason(s).season)).toEqual([0, 1, 2, 3]);
  });

  it('非适种季停长，冬季半速', () => {
    expect(seasonFactor(qingcai, 0)).toBe(1);
    expect(seasonFactor(qingcai, 1)).toBe(0);
    const luobo = cropOf('luobo')!;
    expect(seasonFactor(luobo, 3)).toBe(0.5);
  });
});

describe('生长', () => {
  it('空地直接是 empty', () => {
    expect(growthOf(emptyPlot(), T0, 0)).toEqual({ stage: 'empty', progress: 0, paused: false });
  });

  it('按时间推进：苗 → 长 → 熟', () => {
    const plot = plantPlot(emptyPlot(), 'qingcai', T0);
    expect(growthOf(plot, T0, 0).stage).toBe('seed');
    expect(growthOf(plot, T0 + qingcai.growMs * 0.5, 0).stage).toBe('sprout');
    const ripe = growthOf(plot, T0 + qingcai.growMs + 1, 0);
    expect(ripe.stage).toBe('ripe');
    expect(ripe.progress).toBe(1);
  });

  it('浇一次水缩短 40%', () => {
    const dry = plantPlot(emptyPlot(), 'qingcai', T0);
    const wet = waterPlot(dry, T0, 0);
    const at = T0 + qingcai.growMs * (1 - qingcai.waterBoost) + 1;
    expect(growthOf(dry, at, 0).stage).toBe('sprout');
    expect(growthOf(wet, at, 0).stage).toBe('ripe');
  });

  it('非适种季停长但不清空', () => {
    const plot = plantPlot(emptyPlot(), 'qingcai', T0);
    const growth = growthOf(plot, T0 + qingcai.growMs * 10, 2);
    expect(growth.paused).toBe(true);
    expect(growth.stage).toBe('seed');
  });
});

describe('动作', () => {
  it('播种 / 浇水 / 收获闭环', () => {
    let plot = emptyPlot();
    expect(plotActionOf(plot, T0, 0)).toBe('plant');

    plot = plantPlot(plot, 'qingcai', T0);
    expect(plotActionOf(plot, T0, 0)).toBe('water');

    plot = waterPlot(plot, T0, 0);
    expect(plotActionOf(plot, T0, 0)).toBe('wait');

    const ripeAt = T0 + qingcai.growMs * (1 - qingcai.waterBoost) + 1;
    expect(plotActionOf(plot, ripeAt, 0)).toBe('harvest');

    const result = harvestPlot(plot, ripeAt, 0);
    expect(result?.amount).toBe(qingcai.yield);
    expect(result?.plot).toEqual(emptyPlot());
  });

  it('未熟不能收，空地不能浇水', () => {
    const plot = plantPlot(emptyPlot(), 'qingcai', T0);
    expect(harvestPlot(plot, T0 + 1, 0)).toBeNull();
    expect(waterPlot(emptyPlot(), T0, 0)).toEqual(emptyPlot());
  });

  it('空地不能重复播种，非法作物被拒绝', () => {
    const plot = plantPlot(emptyPlot(), 'qingcai', T0);
    expect(plantPlot(plot, 'xigua', T0)).toBe(plot);
    expect(plantPlot(emptyPlot(), 'nope', T0)).toEqual(emptyPlot());
  });
});

describe('存档规整', () => {
  it('补齐 32 块并丢弃非法项', () => {
    const plots = normalizePlots([
      { cropId: 'qingcai', plantedAt: T0, wateredAt: null },
      { cropId: 'nope', plantedAt: T0, wateredAt: null },
      null,
      { cropId: 'daogu', plantedAt: 'bad', wateredAt: null },
    ]);
    expect(plots).toHaveLength(FARM_PLOT_COUNT);
    expect(plots[0].cropId).toBe('qingcai');
    expect(plots[1].cropId).toBeNull();
    expect(plots[3].cropId).toBeNull();
  });
});
