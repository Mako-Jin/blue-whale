import { describe, expect, it } from 'vitest';
import { riverDist, terrainHeight } from './terrain';
import {
  GRASS_COUNT,
  SEASON_CROWN_COLORS,
  TREE_COUNT,
  isGrassSpot,
  isTreeSpot,
} from './vegetation';

describe('vegetation', () => {
  it('树避开河道：北江主槽与支流中心都不种', () => {
    // 北江在 z≈-200 一带，取江湾中线附近
    expect(isTreeSpot(0, -200)).toBe(false);
    // 西支·玉溪中线 x ≈ -168（joinZ 以南）
    expect(isTreeSpot(-168, -220)).toBe(false);
    // 远离河道、地形正常的城外坡地可以种
    expect(isTreeSpot(60, 160)).toBe(true);
  });

  it('凡是判为可种的点，都同时满足「离河 22 米外」与「地形不低于 -3」', () => {
    let planted = 0;
    for (let x = -320; x <= 320; x += 20) {
      for (let z = -320; z <= 320; z += 20) {
        if (!isTreeSpot(x, z)) continue;
        planted++;
        expect(riverDist(x, z)).toBeGreaterThanOrEqual(22);
        expect(terrainHeight(x, z)).toBeGreaterThanOrEqual(-3);
      }
    }
    expect(planted).toBeGreaterThan(50);
  });

  it('草不铺御道与中轴，也不进建筑密集区', () => {
    // 御道 |x|<8
    expect(isGrassSpot(0, 60)).toBe(false);
    // 南北中轴 |z|<8
    expect(isGrassSpot(60, 0)).toBe(false);
    // 26 米内是建筑密集区
    expect(isGrassSpot(20, 20)).toBe(false);
    // 城外环路外的空地可以铺
    expect(isGrassSpot(60, 60)).toBe(true);
    // 150 米开外交给树林
    expect(isGrassSpot(200, 60)).toBe(false);
  });

  it('实例上限与季候基色固定（S8 定档，改这里要先复测帧率）', () => {
    expect(TREE_COUNT).toBe(620);
    expect(GRASS_COUNT).toBe(2600);
    expect(SEASON_CROWN_COLORS).toHaveLength(4);
  });
});
