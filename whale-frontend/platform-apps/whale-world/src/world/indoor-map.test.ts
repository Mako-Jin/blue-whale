import { describe, expect, it } from 'vitest';
import { INTERIOR_SCREEN, INTERIOR_SIZE } from './interior';
import { indoorMapGeometry } from './indoor-map';

describe('indoor-map 殿内小地图', () => {
  it('平面尺寸取自内景，公案贴近北墙', () => {
    const g = indoorMapGeometry();
    expect(g.w).toBe(INTERIOR_SIZE.w);
    expect(g.d).toBe(INTERIOR_SIZE.d);
    expect(g.doorW).toBe(3.6);
    expect(g.screen.z).toBe(INTERIOR_SCREEN.z);
    expect(g.screen.z).toBeLessThan(-g.d / 2 + 2);
  });

  it('灯架与香炉分列左右、都在厅内且不重叠', () => {
    const g = indoorMapGeometry();
    for (const p of [g.lamp, g.incense]) {
      expect(Math.abs(p.x)).toBeLessThan(g.w / 2);
      expect(Math.abs(p.z)).toBeLessThan(g.d / 2);
    }
    expect(g.lamp.x).toBeGreaterThan(0);
    expect(g.incense.x).toBeLessThan(0);
    expect(Math.hypot(g.lamp.x - g.incense.x, g.lamp.z - g.incense.z)).toBeGreaterThan(2);
  });
});
