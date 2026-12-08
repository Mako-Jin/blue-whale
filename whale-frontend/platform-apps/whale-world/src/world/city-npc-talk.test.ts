import { describe, expect, it } from 'vitest';
import { PET_PERSONA } from './npc';
import {
  createTalkAction,
  findNearestNpc,
  MUSICIAN_ID,
  MUSICIAN_LINE,
  NOBODY_HINT,
  NOBODY_TITLE,
  pickGreeting,
  TALK_RANGE,
} from './city-npc-talk';
import type { TalkChat, TalkNpc, TalkQuests } from './city-npc-talk';
import type { NpcChatPersona } from './npcchat';
import type { QuestEvent, QuestState } from './quests';

/** 测试用 NPC 定义：只带本模块关心的三项 */
interface Def {
  id: string;
  name: string;
  lines: string[];
}

function npcAt(id: string, x: number, z: number): TalkNpc<Def> {
  return { def: { id, name: `城民${id}`, lines: [`寒暄${id}`, `兜底${id}`] }, pos: { x, z } };
}

/** 人格工厂的真实口径：第一句台词当开场白（与 `npcPersona` 一致） */
function personaOf(def: Def): NpcChatPersona {
  return {
    id: def.id,
    name: def.name,
    role: '城民',
    brief: '街头百姓',
    greeting: def.lines[0],
    lines: def.lines,
  };
}

/** 一行委托：本模块只用到 id / 委托人 / 状态 / 两句话 */
interface Row {
  id: string;
  giver: string;
  state: QuestState;
  report: string;
  remind: string;
}

/**
 * 委托状态机替身。
 *
 * <p>`talk()` 会把该委托人身上「进行中」的委托**当场推到「可交」**并吐出事件——
 * 真实状态机就是这么走的，这一步正是「按一次 F 就该听到回禀」的前提。
 * 替身不推，这个前提就测不到。</p>
 */
function questBook(rows: Row[]) {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const talked: string[] = [];
  const quests: TalkQuests = {
    talk: (npcId) => {
      talked.push(npcId);
      const events: QuestEvent[] = [];
      for (const r of rows) {
        if (r.giver !== npcId || r.state !== 'active') continue;
        r.state = 'ready';
        events.push({ kind: 'ready' } as QuestEvent);
      }
      return events;
    },
    forGiver: (npcId) =>
      rows
        .filter((r) => r.giver === npcId && r.state !== 'done')
        .map((r) => ({ id: r.id, report: r.report, remind: r.remind })),
    stateOf: (id) => {
      const row = byId.get(id);
      return row ? row.state : 'done';
    },
  };
  return { quests, talked };
}

interface SetupConfig {
  npcs?: TalkNpc<Def>[];
  at?: { x: number; z: number };
  rows?: Row[];
  pingsha?: boolean;
  /** false = 页面没挂问话面板 */
  chat?: boolean;
  /** 覆盖人格工厂（用来验"不污染共享人格"） */
  persona?: (def: Def) => NpcChatPersona;
}

/**
 * 装一次问话动作，并记录「谁先谁后」。
 *
 * <p>`log` 里两类条目：`events:n` 是委托回执、`open:开场白` 是面板打开。
 * 顺序断言（先推进事件、再挑开场白）就靠它——只看结果的话，"先挑后推"
 * 在这一次按键上也能凑出对的开场白，只有状态真的翻过才分得清。</p>
 */
function setup(config: SetupConfig = {}) {
  const rows = config.rows ?? [];
  const book = questBook(rows);
  const log: string[] = [];
  const opened: NpcChatPersona[] = [];
  const toasts: Array<[string, string]> = [];
  const chat: TalkChat | null =
    config.chat === false
      ? null
      : {
          open: (p) => {
            opened.push(p);
            log.push(`open:${p.greeting}`);
          },
        };
  const action = createTalkAction<Def>({
    npcs: config.npcs ?? [],
    playerPos: () => config.at ?? { x: 0, z: 0 },
    chat,
    persona: config.persona ?? personaOf,
    quests: book.quests,
    applyEvents: (events) => {
      log.push(`events:${events.length}`);
    },
    toast: (title, sub) => {
      toasts.push([title, sub]);
    },
    t: (text) => `译:${text}`,
    pingshaCollected: () => config.pingsha ?? false,
  });
  return { action, book, log, opened, toasts, rows };
}

describe('findNearestNpc', () => {
  it('取范围内最近的一个', () => {
    const list = [npcAt('far', 4, 0), npcAt('near', 1, 0), npcAt('mid', 2, 0)];
    expect(findNearestNpc(list, { x: 0, z: 0 })?.def.id).toBe('near');
  });

  it('距离用水平面算，殿前台阶的高度差不算数', () => {
    // pos 只取 x/z：这里没有 y，等价于"高度差不参与判定"
    const list = [npcAt('a', 3, 4)];
    expect(findNearestNpc(list, { x: 0, z: 0 })?.def.id).toBe('a');
  });

  it('恰好等于上限不算够得着（严格小于）', () => {
    const list = [npcAt('edge', TALK_RANGE, 0)];
    expect(findNearestNpc(list, { x: 0, z: 0 })).toBeNull();
  });

  it('默认上限就是 TALK_RANGE', () => {
    expect(findNearestNpc([npcAt('in', TALK_RANGE - 0.1, 0)], { x: 0, z: 0 })?.def.id).toBe('in');
    expect(findNearestNpc([npcAt('out', TALK_RANGE + 0.1, 0)], { x: 0, z: 0 })).toBeNull();
  });

  it('都不在范围内返回 null', () => {
    expect(findNearestNpc([npcAt('a', 90, 0), npcAt('b', 0, 90)], { x: 0, z: 0 })).toBeNull();
  });

  it('等距时取列表里靠前的那一个', () => {
    const list = [npcAt('first', 2, 0), npcAt('second', -2, 0)];
    expect(findNearestNpc(list, { x: 0, z: 0 })?.def.id).toBe('first');
  });
});

describe('pickGreeting', () => {
  const base = { pingshaCollected: false, t: (text: string) => `译:${text}` };

  function book(rows: Row[]) {
    return questBook(rows).quests;
  }

  it('可交优先于进行中：两件都挂着时先说交得了的那件', () => {
    const quests = book([
      { id: 'q1', giver: 'a', state: 'active', report: '禀一', remind: '催一' },
      { id: 'q2', giver: 'a', state: 'ready', report: '禀二', remind: '催二' },
    ]);
    expect(pickGreeting({ ...base, npcId: 'a', quests })).toBe('禀二');
  });

  it('只有进行中的委托：说催问那句', () => {
    const quests = book([{ id: 'q1', giver: 'a', state: 'active', report: '禀', remind: '催' }]);
    expect(pickGreeting({ ...base, npcId: 'a', quests })).toBe('催');
  });

  it('只有还没接的委托（available）：沿用默认寒暄', () => {
    const quests = book([{ id: 'q1', giver: 'a', state: 'available', report: '禀', remind: '催' }]);
    expect(pickGreeting({ ...base, npcId: 'a', quests })).toBeNull();
  });

  it('委托都交付完了（done）：回到默认寒暄', () => {
    const quests = book([{ id: 'q1', giver: 'a', state: 'done', report: '禀', remind: '催' }]);
    expect(pickGreeting({ ...base, npcId: 'a', quests })).toBeNull();
  });

  it('别人的委托不影响这位城民', () => {
    const quests = book([{ id: 'q1', giver: 'b', state: 'ready', report: '禀', remind: '催' }]);
    expect(pickGreeting({ ...base, npcId: 'a', quests })).toBeNull();
  });

  it('琴师收齐曲牌：换成那句彩蛋，且走翻译', () => {
    const quests = book([]);
    expect(pickGreeting({ ...base, npcId: MUSICIAN_ID, quests, pingshaCollected: true })).toBe(
      `译:${MUSICIAN_LINE}`,
    );
  });

  it('琴师还没收齐曲牌：默认寒暄', () => {
    const quests = book([]);
    expect(pickGreeting({ ...base, npcId: MUSICIAN_ID, quests })).toBeNull();
  });

  it('琴师手上还有委托：委托压过彩蛋（回禀不能被一句风雅顶掉）', () => {
    const quests = book([
      { id: 'q1', giver: MUSICIAN_ID, state: 'ready', report: '禀', remind: '催' },
    ]);
    expect(
      pickGreeting({ ...base, npcId: MUSICIAN_ID, quests, pingshaCollected: true }),
    ).toBe('禀');
  });

  it('曲牌已收但说话的不是琴师：默认寒暄', () => {
    const quests = book([]);
    expect(pickGreeting({ ...base, npcId: 'guard', quests, pingshaCollected: true })).toBeNull();
  });
});

describe('createTalkAction', () => {
  it('页面没挂面板：什么也不做，也不弹「四下无人」', () => {
    const { action, book, toasts, log } = setup({ npcs: [npcAt('a', 1, 0)], chat: false });
    action.talkToNearestNpc();
    expect(toasts).toEqual([]);
    expect(book.talked).toEqual([]);
    expect(log).toEqual([]);
  });

  it('附近没人：提示「四下无人」，不推进事件、不开面板', () => {
    const { action, book, toasts, log } = setup({ npcs: [npcAt('a', 40, 0)] });
    action.talkToNearestNpc();
    expect(toasts).toEqual([[`译:${NOBODY_TITLE}`, `译:${NOBODY_HINT}`]]);
    expect(book.talked).toEqual([]);
    expect(log).toEqual([]);
  });

  it('一次按键就走完「推进事件 → 换开场白 → 开面板」', () => {
    const { action, book, log, opened } = setup({
      npcs: [npcAt('a', 1, 0)],
      rows: [{ id: 'q1', giver: 'a', state: 'active', report: '禀', remind: '催' }],
    });
    action.talkToNearestNpc();
    // 顺序即断言：先回执、再开口。反过来的话这一次按 F 听到的还是「催」
    expect(log).toEqual(['events:1', 'open:禀']);
    expect(book.talked).toEqual(['a']);
    expect(opened).toHaveLength(1);
    expect(opened[0].id).toBe('a');
  });

  it('没有委托：开场白就是默认的第一句台词', () => {
    const { action, opened } = setup({ npcs: [npcAt('a', 1, 0)] });
    action.talkToNearestNpc();
    expect(opened[0].greeting).toBe('寒暄a');
  });

  it('取最近的那位，不是列表里第一位', () => {
    const { action, opened } = setup({ npcs: [npcAt('far', 4.5, 0), npcAt('near', 1, 0)] });
    action.talkToNearestNpc();
    expect(opened[0].id).toBe('near');
  });

  it('改过的开场白不回流：交付后再按 F 回到默认寒暄', () => {
    const rows: Row[] = [{ id: 'q1', giver: 'a', state: 'active', report: '禀', remind: '催' }];
    const { action, opened } = setup({ npcs: [npcAt('a', 1, 0)], rows });
    action.talkToNearestNpc();
    expect(opened[0].greeting).toBe('禀');
    // 交付掉这件委托，再按一次
    rows[0].state = 'done';
    action.talkToNearestNpc();
    expect(opened[1].greeting).toBe('寒暄a');
  });

  it('人格工厂即使返回同一个对象，也不会被改写（本模块自己拷贝一份）', () => {
    const shared = personaOf({ id: 'a', name: '城民a', lines: ['寒暄a', '兜底a'] });
    const { action, opened } = setup({
      npcs: [npcAt('a', 1, 0)],
      rows: [{ id: 'q1', giver: 'a', state: 'ready', report: '禀', remind: '催' }],
      persona: () => shared,
    });
    action.talkToNearestNpc();
    expect(opened[0].greeting).toBe('禀');
    expect(opened[0]).not.toBe(shared);
    expect(shared.greeting).toBe('寒暄a');
  });

  it('与小鲸宝说话：不走近也能说，不推进任何委托', () => {
    const { action, book, opened } = setup({ npcs: [], rows: [] });
    action.talkToPet();
    expect(opened).toEqual([PET_PERSONA]);
    expect(book.talked).toEqual([]);
  });

  it('没挂面板时与小鲸宝说话也不抛', () => {
    const { action } = setup({ chat: false });
    expect(() => action.talkToPet()).not.toThrow();
  });
});
