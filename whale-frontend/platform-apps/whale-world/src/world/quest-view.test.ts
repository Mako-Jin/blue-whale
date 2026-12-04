import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UI_LANG_STORAGE_KEY } from '@bluewhale/whale-auth';
import {
  questCards,
  questHudRows,
  questRowHint,
  type QuestActiveView,
  type QuestDefLike,
  type QuestSource,
} from './quest-view';

const defs: QuestDefLike[] = [
  {
    id: 'q1',
    title: '巡城',
    offer: '去南门看看',
    report: '说说见闻',
    steps: [{ label: '南薰門' }, { label: '御道' }],
  },
  { id: 'q2', title: '问药', offer: '去药铺', report: '药拿到了', steps: [{ label: '药铺' }] },
  { id: 'q3', title: '送信', offer: '送封信', report: '送达了', steps: [{ label: '驿站' }] },
];

function source(states: Record<string, string>, active: QuestActiveView[] = []): QuestSource {
  return {
    active: () => active,
    forGiver: (npcId) => (npcId === 'n1' ? defs : []),
    stateOf: (id) => states[id] ?? 'active',
  };
}

describe('quest-view', () => {
  beforeEach(() => {
    const store = new Map<string, string>([[UI_LANG_STORAGE_KEY, 'zh-CN']]);
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    });
  });

  it('三类状态各自的卡片：可接 / 可回禀 / 进行中', () => {
    const active: QuestActiveView[] = [
      { quest: { id: 'q2', title: '问药', giver: 'n1' }, nextStep: null, done: 1, total: 1 },
      {
        quest: { id: 'q3', title: '送信', giver: 'n1' },
        nextStep: { label: '驿站', x: 0, z: 0 },
        done: 0,
        total: 1,
      },
    ];
    const cards = questCards(source({ q1: 'available', q2: 'ready', q3: 'active' }, active), 'n1');

    expect(cards.map((c) => c.state)).toEqual(['offer', 'ready', 'active']);
    // 动作标识是协议，不能跟着语言变
    expect(cards[0].actionId).toBe('accept');
    expect(cards[0].actionLabel).toBe('接下此事');
    expect(cards[1].actionId).toBe('report');
    expect(cards[1].done).toBe(1);
    expect(cards[2].text).toBe('还差：驿站');
    expect(cards[2].done).toBe(0);
  });

  it('没有进行中视图时按定义兜底计数（可回禀=全步完成，进行中=0）', () => {
    const cards = questCards(source({ q2: 'ready', q3: 'active' }), 'n1');
    const ready = cards.find((c) => c.id === 'q2')!;
    const active = cards.find((c) => c.id === 'q3')!;
    expect(ready.done).toBe(1);
    expect(ready.total).toBe(1);
    expect(active.done).toBe(0);
    expect(active.text).toBe('');
  });

  it('追踪行：有下一步报步骤名，走完报「回去复命」并标 ready', () => {
    const rows = questHudRows(
      source({}, [
        {
          quest: { id: 'q1', title: '巡城', giver: 'n1' },
          nextStep: { label: '御道', x: 0, z: 60 },
          done: 1,
          total: 2,
        },
        { quest: { id: 'q2', title: '问药', giver: 'n1' }, nextStep: null, done: 1, total: 1 },
      ]),
    );
    expect(rows[0]).toMatchObject({ id: 'q1', goal: '御道', done: 1, total: 2, ready: false });
    expect(rows[1]).toMatchObject({ goal: '回去向委托人复命', ready: true });
  });

  it('距离文案：进行中报「还差」，可回禀改报委托人距离', () => {
    expect(questRowHint(true, 12.4)).toBe('还差 12 米');
    expect(questRowHint(false, 3.6)).toBe('委托人 4 米外');
  });
});
