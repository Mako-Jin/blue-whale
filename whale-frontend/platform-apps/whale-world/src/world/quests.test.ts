import { afterEach, describe, expect, it, vi } from 'vitest';
import { DISTRICTS } from './layout';
import { NPCS } from './npc';
import { QUESTS, createQuestSystem } from './quests';

/** 状态机用 window.localStorage 存档：node 环境里桩一个最小实现 */
function memoryWindow(): void {
  const map = new Map<string, string>();
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => map.get(key) ?? null,
      setItem: (key: string, value: string) => map.set(key, value),
      removeItem: (key: string) => map.delete(key),
    },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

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
    if (!quest || !step || !hubu || step.kind !== 'visit') return;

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

  it('殿里那一页覆盖进殿 / 开屏 / 交谈三种目标', () => {
    const quest = QUESTS.find((q) => q.id === 'qian-hall-page');
    expect(quest?.giver).toBe('steward-hubu-hall');
    expect(quest?.steps.map((step) => step.kind)).toEqual(['enter', 'screen', 'talk']);
    const ids = new Set(NPCS.map((n) => n.id));
    expect(ids.has('steward-hubu-hall')).toBe(true);
    expect(ids.has('guard-wei')).toBe(true);
    for (const step of quest?.steps ?? []) {
      expect(typeof step.x).toBe('number');
      expect(typeof step.z).toBe('number');
      expect(step.label.trim()).not.toBe('');
    }
  });
});

describe('事件型委托目标', () => {
  it('进殿 / 开屏 / 交谈按 nodeKey 与 npc 精确推进，最后一步推进后转可回禀', () => {
    memoryWindow();
    const quests = createQuestSystem();
    quests.accept('qian-hall-page');

    // 不匹配的事件不推进，位置 tick 也不会误判事件型目标
    expect(quests.enter('hubu-hall')).toEqual([]);
    expect(quests.screen('hubu-hall')).toEqual([]);
    expect(quests.talk('guard-han')).toEqual([]);
    expect(quests.tick(0, -2)).toEqual([]);
    expect(quests.snapshot().find((q) => q.id === 'qian-hall-page')?.steps).toEqual([
      false,
      false,
      false,
    ]);

    const enterEvents = quests.enter('shushu-hall');
    expect(enterEvents.map((event) => event.kind)).toEqual(['step']);
    expect(enterEvents[0].label).toBe('推门进数枢殿');
    expect(quests.stateOf('qian-hall-page')).toBe('active');

    const screenEvents = quests.screen('shushu-hall');
    expect(screenEvents[0].label).toBe('在数枢殿内翻开公案屏风');

    const talkEvents = quests.talk('guard-wei');
    expect(talkEvents.map((event) => event.kind)).toEqual(['step', 'ready']);
    expect(quests.stateOf('qian-hall-page')).toBe('ready');

    // 可回禀之后不再重复推进
    expect(quests.enter('shushu-hall')).toEqual([]);
  });
});

describe('农事委托链', () => {
  it('老农发布，播种 / 浇水 / 收获 / 送茶楼四步可走通', () => {
    memoryWindow();
    const quests = createQuestSystem();
    const id = 'tian-farm-harvest';

    // 未接取时农事事件不推进
    expect(quests.farm('plant')).toEqual([]);

    quests.accept(id);
    expect(quests.farm('plant')[0]?.label).toBe('在南郊农庄播下一畦种子');
    expect(quests.farm('water')[0]?.label).toBe('给播下的菜畦浇一遍水');
    expect(quests.farm('harvest')[0]?.label).toBe('等菜熟了再收一畦上来');
    expect(quests.stateOf(id)).toBe('active');

    const def = QUESTS.find((q) => q.id === id);
    expect(def?.giver).toBe('farmer-tian');
    const last = def?.steps[def.steps.length - 1];
    expect(last?.kind).toBe('visit');
    if (!last || last.kind !== 'visit') return;

    const events = quests.tick(last.x, last.z);
    expect(events.map((event) => event.kind)).toEqual(['step', 'ready']);
    expect(quests.stateOf(id)).toBe('ready');
  });
});
