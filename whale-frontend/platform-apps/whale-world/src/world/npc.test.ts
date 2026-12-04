import { describe, expect, it } from 'vitest';
import { NPCS, createNpcs } from './npc';

describe('乐坊琴师 NPC', () => {
  it('单点站位，补足台面高度并朝向看台外', () => {
    const def = NPCS.find((n) => n.id === 'musician-yue');
    expect(def).toBeDefined();
    if (!def) return;

    expect(def.route).toHaveLength(1);
    expect(def.yOffset).toBeGreaterThan(1);

    const npcs = createNpcs([def]);
    try {
      npcs.update(0.2, () => 0);
      const rt = npcs.list[0];
      // 戏台台板顶面 1.12 米：脚不能陷进台基
      expect(rt.pos.y).toBeCloseTo(1.12, 5);
      expect(rt.pos.x).toBeCloseTo(23.45, 2);
      expect(rt.pos.z).toBeCloseTo(87.51, 2);
      expect(rt.handle.group.rotation.y).toBeCloseTo(-2.88, 2);
    } finally {
      npcs.dispose();
    }
  });
});
