import { describe, expect, it } from 'vitest';
import { DISTRICTS } from './layout';
import { NPCS } from './npc';
import { QUESTS } from './quests';

describe('委托与 NPC 的对应关系', () => {
  it('每个委托人都能在 NPC 表里找到', () => {
    const ids = new Set(NPCS.map((n) => n.id));
    for (const quest of QUESTS) {
      expect(ids.has(quest.giver)).toBe(true);
    }
  });

  it('认得这城的第一处目标落在户部坊后院，需穿坊门绕正房', () => {
    const quest = QUESTS.find((q) => q.id === 'han-city-tour');
    const step = quest?.steps[0];
    const hubu = DISTRICTS.find((d) => d.nodeKey === 'hubu-hall');
    expect(quest).toBeDefined();
    expect(step).toBeDefined();
    expect(hubu).toBeDefined();
    if (!quest || !step || !hubu) return;

    const distToCenter = Math.hypot(step.x - hubu.x, step.z - hubu.z);
    // 坊域对角线约 17 米：目标必须在坊内，且不在门口（门口距坊心约 10 米）
    expect(distToCenter).toBeLessThan(12);
    expect(distToCenter).toBeGreaterThan(5);

    const giver = NPCS.find((n) => n.id === quest.giver);
    expect(giver).toBeDefined();
    if (!giver) return;
    const [gx, gz] = giver.route[0];
    expect(Math.hypot(gx - step.x, gz - step.z)).toBeGreaterThan(step.radius + 2);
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
