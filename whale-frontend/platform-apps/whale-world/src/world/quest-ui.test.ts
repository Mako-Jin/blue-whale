import { describe, expect, it, vi } from 'vitest';
import { createQuestUi, questBadgeOf } from './quest-ui';
import type { QuestDef, QuestSystem, QuestView } from './quests';

const DEF: QuestDef = {
  id: 'q1',
  title: '走一趟户部',
  giver: 'npc1',
  offer: '去户部看看',
  remind: '还没去？',
  report: '回来了？',
  done: '辛苦了',
  reward: '一句夸奖',
  steps: [{ kind: 'visit', x: 1, z: 2, radius: 8, label: '去户部' }],
};

/** 状态机的测试替身：只记录调用，返回可控视图 */
function fakeQuests(over: Partial<QuestSystem> = {}): QuestSystem {
  const base = {
    defs: [DEF],
    stateOf: () => 'available',
    forGiver: () => [DEF],
    active: () => [] as QuestView[],
    accept: vi.fn(),
    complete: vi.fn(),
    tick: () => [],
    reset: vi.fn(),
    snapshot: () => [],
  };
  return { ...base, ...over } as unknown as QuestSystem;
}

function makeUi(
  over: { quests?: QuestSystem; toast?: (title: string, sub?: string) => void } = {},
) {
  const refreshQuests = vi.fn();
  const say = vi.fn();
  const toast = over.toast ?? vi.fn();
  const ui = createQuestUi({
    quests: over.quests ?? fakeQuests(),
    npcs: { list: [] },
    labels: new Map(),
    hud: null,
    playerPos: () => ({ x: 0, z: 0 }),
    toast,
    whaleSay: vi.fn(),
    getNpcChat: () => ({ refreshQuests, say }),
  });
  return { ui, refreshQuests, say, toast };
}

describe('questBadgeOf', () => {
  it('可交最高优先（?）', () => {
    expect(questBadgeOf(['active', 'ready'])).toEqual({ mark: '?', kind: 'ready' });
  });

  it('可接次之（!）', () => {
    expect(questBadgeOf(['available', 'active'])).toEqual({ mark: '!', kind: 'offer' });
  });

  it('只有进行中时画 ·', () => {
    expect(questBadgeOf(['active'])).toEqual({ mark: '·', kind: 'active' });
  });

  it('没有挂着的委托就不画（已交付的 done 不算）', () => {
    expect(questBadgeOf([])).toBeNull();
    expect(questBadgeOf(['done'])).toBeNull();
  });
});

describe('createQuestUi', () => {
  it('接取：推进状态机、播提示、刷新问话面板', () => {
    const quests = fakeQuests();
    const { ui, refreshQuests, say, toast } = makeUi({ quests });
    ui.handleAction('npc1', 'q1', 'accept');
    expect(quests.accept).toHaveBeenCalledWith('q1');
    expect(toast).toHaveBeenCalledTimes(1);
    expect(say).toHaveBeenCalledTimes(1);
    expect(refreshQuests).toHaveBeenCalledTimes(1);
  });

  it('回禀：complete 而不是 accept', () => {
    const quests = fakeQuests();
    const { ui, toast } = makeUi({ quests });
    ui.handleAction('npc1', 'q1', 'report');
    expect(quests.complete).toHaveBeenCalledWith('q1');
    expect(quests.accept).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledTimes(1);
  });

  it('未知委托 id 什么都不做（不误接、不误提示）', () => {
    const quests = fakeQuests();
    const { ui, toast, refreshQuests } = makeUi({ quests });
    ui.handleAction('npc1', 'no-such-quest', 'accept');
    expect(quests.accept).not.toHaveBeenCalled();
    expect(toast).not.toHaveBeenCalled();
    expect(refreshQuests).not.toHaveBeenCalled();
  });

  it('推进：本帧有事件才回执并刷新', () => {
    const quests = fakeQuests({
      tick: () => [{ kind: 'step', quest: DEF, stepIndex: 0, label: '去户部' }],
    });
    const { ui, toast, refreshQuests } = makeUi({ quests });
    ui.update(0.016);
    expect(toast).toHaveBeenCalledTimes(1);
    expect(refreshQuests).toHaveBeenCalledTimes(1);
  });

  it('推进：没有事件就不刷新（避免每帧重建面板）', () => {
    const { ui, toast, refreshQuests } = makeUi();
    ui.update(0.016);
    expect(toast).not.toHaveBeenCalled();
    expect(refreshQuests).not.toHaveBeenCalled();
  });

  it('面板容器不存在时不崩（页面裁剪掉追踪面板也能跑）', () => {
    const { ui } = makeUi();
    expect(() => ui.renderHud()).not.toThrow();
  });
});
