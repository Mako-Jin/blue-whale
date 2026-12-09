// 可行走域单测：城内、南门桥廊、院门连接段、农庄地块四块并集；
// 护城河 / 坡地 / 围栏外必须一律不可走（这是"能出城但不落水"的底线）。

import { describe, expect, it } from 'vitest';
import { CITY_WALK_BOUND, isWalkable, slideWalkable } from './walkable';

describe('isWalkable', () => {
  it('城内方形边界内可走', () => {
    expect(isWalkable(0, 66)).toBe(true);
    expect(isWalkable(-CITY_WALK_BOUND, CITY_WALK_BOUND)).toBe(true);
    expect(isWalkable(CITY_WALK_BOUND + 0.5, 0)).toBe(false);
  });

  it('只有南门桥廊能越过护城河', () => {
    expect(isWalkable(0, 120)).toBe(true);
    expect(isWalkable(8.5, 120)).toBe(true);
    expect(isWalkable(20, 120)).toBe(false);
    expect(isWalkable(12, 131)).toBe(false);
  });

  it('院门连接段与农庄地块连通', () => {
    expect(isWalkable(0, 131)).toBe(true);
    expect(isWalkable(2.5, 131)).toBe(true);
    expect(isWalkable(10, 131.2)).toBe(false);
    expect(isWalkable(0, 150)).toBe(true);
    expect(isWalkable(28, 150)).toBe(true);
    expect(isWalkable(35, 150)).toBe(false);
    expect(isWalkable(0, 170)).toBe(false);
  });

  it('桥以外的东西两侧与河北岸不可走', () => {
    expect(isWalkable(10, 125)).toBe(false);
    expect(isWalkable(-10, 125)).toBe(false);
    expect(isWalkable(0, 100)).toBe(true);
  });
});

describe('slideWalkable', () => {
  it('目标可走直接到', () => {
    expect(slideWalkable(0, 100, 0, 101)).toEqual({ x: 0, z: 101 });
  });

  it('目标不可走时沿墙滑行并贴到边界', () => {
    // 城内东侧贴边往南：z 越界且 x 在桥廊外，钳回方形边界
    expect(slideWalkable(20, 105.9, 21, 106.05)).toEqual({ x: 21, z: 106 });
  });

  it('两轴都越界时贴到墙角', () => {
    expect(slideWalkable(105.95, 105.95, 106.2, 106.2)).toEqual({ x: 106, z: 106 });
  });
});
