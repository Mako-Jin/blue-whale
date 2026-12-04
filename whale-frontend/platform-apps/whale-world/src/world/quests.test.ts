import { describe, expect, it } from 'vitest';
import { NPCS } from './npc';
import { QUESTS } from './quests';

describe('委托与 NPC 的对应关系', () => {
  it('每个委托人都能在 NPC 表里找到', () => {
    const ids = new Set(NPCS.map((n) => n.id));
    for (const quest of QUESTS) {
      expect(ids.has(quest.giver)).toBe(true);
    }
  });

  it('乐坊听曲由台上琴师发布，目标落在看台而不是台面', () => {
    const quest = QUESTS.find((q) => q.id === 'chen-yuefang-show');
    expect(quest?.giver).toBe('musician-yue');

    const step = quest?.steps[0];
    expect(step?.kind).toBe('visit');
    if (!step || step.kind !== 'visit') return;

    const npc = NPCS.find((n) => n.id === 'musician-yue');
    expect(npc).toBeDefined();
    const [gx, gz] = npc!.route[0];
    // 站在琴师旁边接取时不应已经在目标半径内，否则一接就完成
    expect(Math.hypot(gx - step.x, gz - step.z)).toBeGreaterThan(step.radius + 2);
  });
});
