import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createActorStep, createNpcTalkBubbles, createTalkHint } from './city-actors';

/** 只实现 city-actors 用到的最小 DOM：classList / textContent / innerHTML / querySelector */
function classList() {
  const classes = new Set<string>();
  return {
    add: (name: string) => classes.add(name),
    remove: (name: string) => classes.delete(name),
    contains: (name: string) => classes.has(name),
  };
}

function fakeBubble() {
  return { className: '', textContent: '', classList: classList() };
}

/** 名牌元素：内部只挂一个 `.bww-nlabel-say` 气泡 */
function fakeLabel() {
  const bubbles: ReturnType<typeof fakeBubble>[] = [];
  return {
    classList: classList(),
    querySelector: (selector: string) =>
      selector === '.bww-nlabel-say' ? (bubbles[0] ?? null) : null,
    appendChild: (node: ReturnType<typeof fakeBubble>) => {
      bubbles.push(node);
    },
    ownerDocument: { createElement: () => fakeBubble() },
    bubbles,
  };
}

const NPC = { def: { id: 'npc-1', lines: ['茶要凉了'] }, pos: { x: 0, z: 0 } };

describe('城民搭话气泡（P5.2）', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('走近时挂出气泡，到点自动收起', () => {
    const label = fakeLabel();
    const talk = createNpcTalkBubbles({
      npcs: [NPC],
      labels: new Map([['npc-1', label as unknown as HTMLElement]]),
      player: () => ({ x: 1, z: 0 }),
      paused: () => false,
      random: () => 0,
    });

    talk.update(0.016);
    expect(label.bubbles).toHaveLength(1);
    expect(label.bubbles[0].textContent).toBe('茶要凉了');
    expect(label.classList.contains('is-talking')).toBe(true);

    vi.advanceTimersByTime(4200);
    expect(label.classList.contains('is-talking')).toBe(false);
  });

  it('问话面板打开（paused）时不出声', () => {
    const label = fakeLabel();
    const talk = createNpcTalkBubbles({
      npcs: [NPC],
      labels: new Map([['npc-1', label as unknown as HTMLElement]]),
      player: () => ({ x: 0, z: 0 }),
      paused: () => true,
    });

    talk.update(0.016);
    expect(label.bubbles).toHaveLength(0);
    expect(label.classList.contains('is-talking')).toBe(false);
  });

  it('dispose 清掉未到期的气泡定时器', () => {
    const label = fakeLabel();
    const talk = createNpcTalkBubbles({
      npcs: [NPC],
      labels: new Map([['npc-1', label as unknown as HTMLElement]]),
      player: () => ({ x: 0, z: 0 }),
      paused: () => false,
    });

    talk.update(0.016);
    expect(vi.getTimerCount()).toBe(1);

    talk.dispose();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('按 F 交谈提示（P5.2）', () => {
  it('有人在近处就显示名字，问话面板打开后收起', () => {
    const el = { innerHTML: '', classList: classList() };
    let chatOpen = false;
    const hint = createTalkHint({
      el: el as unknown as HTMLElement,
      nearestNpc: () => ({ def: { name: '阿箬' } }),
      isChatOpen: () => chatOpen,
    });

    hint.update();
    expect(el.innerHTML).toContain('阿箬');
    expect(el.classList.contains('bww-show')).toBe(true);

    chatOpen = true;
    hint.update();
    expect(el.classList.contains('bww-show')).toBe(false);
  });
});

describe('城民逐帧推进（P5.2 第三十片）', () => {
  function actorHarness() {
    const calls: string[] = [];
    const npc = {
      def: { id: 'aruo' },
      pos: { x: 10, z: 0 },
      yaw: 0,
      handle: { group: { rotation: { y: 0 } } },
    };
    const heightAt = (x: number, z: number) => {
      calls.push(`height:${x},${z}`);
      return 0;
    };
    let talking: string | null = null;
    const peers = [{ id: 'p1' }];

    const step = createActorStep({
      npcs: {
        setViewer: (x, z) => calls.push(`viewer:${x},${z}`),
        setTime: (t) => calls.push(`time:${t}`),
        update: (dt, fn) => {
          calls.push(`npc:${dt}`);
          fn(1, 2);
        },
        list: [npc],
      },
      channel: {
        update: (dt) => calls.push(`channel:${dt}`),
        peers: peers as never,
      },
      peerActors: {
        sync: (list, dt) => calls.push(`peers:${list.length}:${dt}`),
      },
      npcTalk: { update: (dt) => calls.push(`talk:${dt}`) },
      talkHint: { update: () => calls.push('hint') },
      player: { pos: { x: 0, z: 0 } },
      worldTime: () => 21,
      heightAt,
      talkingId: () => talking,
    });

    return {
      step,
      npc,
      calls,
      setTalking: (id: string | null) => {
        talking = id;
      },
    };
  }

  it('先 setViewer / setTime 再 update，随后才是他人、气泡与提示', () => {
    const h = actorHarness();
    h.step.update(0.5);
    expect(h.calls).toEqual([
      'viewer:0,0',
      'time:21',
      'npc:0.5',
      'height:1,2',
      'channel:0.5',
      'peers:1:0.5',
      'talk:0.5',
      'hint',
    ]);
  });

  it('对话对象转身面向玩家（hold 状态下由这里接管朝向）', () => {
    const h = actorHarness();
    h.setTalking('aruo');
    h.step.update(0.5);
    // 玩家在原点、NPC 在 (10,0)：atan2(-10, 0) = -π/2
    expect(h.npc.yaw).toBeCloseTo(-Math.PI / 2, 9);
    expect(h.npc.handle.group.rotation.y).toBeCloseTo(-Math.PI / 2, 9);
  });

  it('对话对象不在列表里时不改任何人朝向', () => {
    const h = actorHarness();
    h.setTalking('ghost');
    expect(() => h.step.update(0.5)).not.toThrow();
    expect(h.npc.yaw).toBe(0);
    expect(h.npc.handle.group.rotation.y).toBe(0);
  });
});
