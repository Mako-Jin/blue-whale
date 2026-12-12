/**
 * 委托调试探针（P5.2 第四十四片）。
 *
 * <p>用例钉两件事：三个动作都必须**带一次界面同步**（否则状态变了头标与追踪面板还是旧的），
 * 以及头顶标记读的是 DOM 而不是状态机（"状态说可交、头上没角标"正是玩家找不到人的原因）。</p>
 */
import { describe, expect, it } from 'vitest';
import { installQuestProbes, type QuestLabelEl } from './city-debug-quests';
import type { QuestSystem } from './quests';

const PROBE_NAMES = [
  '__bwwQuests',
  '__bwwQuestHud',
  '__bwwQuestMarks',
  '__bwwQuestAccept',
  '__bwwQuestComplete',
  '__bwwQuestReset',
];

function harness() {
  const calls: string[] = [];
  const labels = new Map<string, QuestLabelEl>([
    [
      'npc-hanwu',
      {
        dataset: { quest: 'ready' },
        querySelector: (selector) =>
          selector === '.bww-nlabel-quest' ? { textContent: '可交' } : null,
      },
    ],
    [
      'npc-guest',
      // 没有角标：状态机里可能挂着任务，但头上什么都没画
      { dataset: {}, querySelector: () => null },
    ],
  ]);

  const quests = {
    snapshot: () => [
      { id: 'q1', title: '清点漕粮', giver: 'npc-hanwu', state: 'ready' as const, steps: [true] },
    ],
    accept: (id: string) => calls.push(`accept:${id}`),
    complete: (id: string) => calls.push(`complete:${id}`),
    reset: () => calls.push('reset'),
  } as unknown as Pick<QuestSystem, 'snapshot' | 'accept' | 'complete' | 'reset'>;

  let hudVisible = true;

  const target: Record<string, unknown> = { keepMe: true };
  const names = installQuestProbes(target, {
    quests,
    questHud: () => ({
      classList: { contains: (token: string) => hudVisible && token === 'bww-show' },
      textContent: ' 清点漕粮\n 可交 ',
    }),
    npcs: { list: [{ def: { id: 'npc-hanwu' } }, { def: { id: 'npc-guest' } }] },
    labels: () => labels,
    syncUi: () => calls.push('sync'),
  });

  return {
    target: target as Record<string, (...args: unknown[]) => unknown>,
    names,
    calls,
    setHudVisible: (value: boolean) => {
      hudVisible = value;
    },
  };
}

describe('委托探针安装', () => {
  it('挂齐六支探针，名字不变，且不动目标上已有的键', () => {
    const h = harness();
    expect(h.names).toEqual(PROBE_NAMES);
    for (const name of PROBE_NAMES) {
      expect(typeof h.target[name]).toBe('function');
    }
    expect(h.target.keepMe).toBe(true);
  });
});

describe('__bwwQuests / __bwwQuestHud', () => {
  it('快照原样透传', () => {
    const h = harness();
    expect(h.target.__bwwQuests()).toEqual([
      { id: 'q1', title: '清点漕粮', giver: 'npc-hanwu', state: 'ready', steps: [true] },
    ]);
  });

  it('追踪面板读出可见性与折行后的文案', () => {
    const h = harness();
    expect(h.target.__bwwQuestHud()).toEqual({ visible: true, text: '清点漕粮 可交' });
    h.setHudVisible(false);
    expect((h.target.__bwwQuestHud() as { visible: boolean }).visible).toBe(false);
  });
});

describe('__bwwQuestMarks', () => {
  it('逐个 NPC 读头顶标记；没有角标的人是空字符串而不是漏项', () => {
    const h = harness();
    expect(h.target.__bwwQuestMarks()).toEqual([
      { id: 'npc-hanwu', mark: 'ready', text: '可交' },
      { id: 'npc-guest', mark: null, text: '' },
    ]);
  });
});

describe('三个动作都带界面同步', () => {
  it('accept / complete 先改状态再同步', () => {
    const h = harness();
    h.target.__bwwQuestAccept('q1');
    h.target.__bwwQuestComplete('q1');
    expect(h.calls).toEqual(['accept:q1', 'sync', 'complete:q1', 'sync']);
  });

  it('reset 同样同步（否则追踪面板还挂着已清空的任务）', () => {
    const h = harness();
    h.target.__bwwQuestReset();
    expect(h.calls).toEqual(['reset', 'sync']);
  });
});
