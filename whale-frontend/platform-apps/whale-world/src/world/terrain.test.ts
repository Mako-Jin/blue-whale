import { describe, expect, it } from 'vitest';
import { NORTH_RIVER, TRIBS, groundAt, riverDist, terrainHeight } from './terrain';

describe('terrain', () => {
  it('城内（|x|,|z| ≤ 96）恒为 0，守住落点/角色/相机依赖的 y=0 平面', () => {
    const inside: Array<[number, number]> = [
      [0, 0],
      [96, 0],
      [-96, 96],
      [80, -90],
    ];
    for (const [x, z] of inside) {
      expect(terrainHeight(x, z)).toBe(0);
    }
  });

  it('北江主槽切到 -5 以下', () => {
    for (const x of [-200, 0, 130, 200]) {
      expect(terrainHeight(x, NORTH_RIVER(x))).toBeLessThan(-5);
    }
  });

  it('南岭在 z=300 明显抬高', () => {
    expect(terrainHeight(0, 300)).toBeGreaterThan(5);
  });

  it('河道距离非负，且主江中线处接近 0', () => {
    expect(riverDist(0, -400)).toBeGreaterThanOrEqual(0);
    expect(riverDist(0, NORTH_RIVER(0))).toBeLessThan(1);
  });

  it('支流中线始终离城（|x| > 140），不会贴/穿城墙', () => {
    for (const t of TRIBS) {
      for (let z = -300; z <= 400; z += 5) {
        expect(Math.abs(t.x(z))).toBeGreaterThan(140);
      }
    }
  });

  it('地面判定：御道与环路是石板，其余草地', () => {
    expect(groundAt(0, 50)).toBe('stone');
    expect(groundAt(76, 0)).toBe('stone');
    expect(groundAt(0, -76)).toBe('stone');
    expect(groundAt(40, 40)).toBe('grass');
  });
});
