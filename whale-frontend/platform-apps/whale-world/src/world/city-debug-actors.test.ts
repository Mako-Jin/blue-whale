/**
 * NPC / 导览 / 问话调试探针（P5.2 第四十五片）。
 *
 * <p>用例钉三件事：两条坐标探针字段口径一致（脚本会交叉比对）、NPC 位置是**现问**的
 * （巡逻位不写死）、问话链路的三个入口各自把参数送到该去的地方。</p>
 */
import { describe, expect, it } from 'vitest';
import { installActorProbes } from './city-debug-actors';

const PROBE_NAMES = [
  '__bwwNpcs',
  '__bwwGuide',
  '__bwwGuideStops',
  '__bwwNpcAt',
  '__bwwTalk',
  '__bwwAsk',
  '__bwwChatLog',
];

interface TestDef {
  id: string;
  name: string;
  role: string;
}

function harness() {
  const calls: string[] = [];
  const npcs = {
    list: [
      { def: { id: 'guard-han', name: '韩五', role: '门吏' }, pos: { x: 1.234, z: -5.678 } },
      { def: { id: 'guard-wei', name: '卫临', role: '巡卫' }, pos: { x: 40, z: 40 } },
    ],
  };

  let guideActive = true;
  const guide = {
    status: () => ({
      active: guideActive,
      index: 1,
      total: 5,
      name: '户部',
      targetX: 10.555,
      targetZ: -20.444,
      done: false,
    }),
  };

  let chatOpen: { persona: unknown } | null = null;
  const asked: string[] = [];

  const chatPanel = {
    querySelectorAll: (selector: string) => {
      calls.push(`query:${selector}`);
      return [
        { className: 'bww-chat-msg is-npc', textContent: '见过主公。' },
        { className: 'bww-chat-msg is-me', textContent: '城里有几座殿？' },
      ];
    },
  };

  const target: Record<string, unknown> = { keepMe: true };
  const names = installActorProbes(target, {
    npcs,
    guide,
    guideStops: [{ nodeKey: 'hubu', name: '户部', x: 26, z: 62.8 }],
    talkToPet: () => calls.push('pet'),
    npcChat: () => ({
      open: (persona) => {
        chatOpen = { persona };
        calls.push('open');
      },
      ask: (text) => {
        asked.push(text);
        calls.push(`ask:${text}`);
      },
    }),
    npcPersona: (def: TestDef) => ({ personaOf: def.id, role: def.role }),
    chatPanel: () => chatPanel,
  });

  return {
    target: target as Record<string, (...args: unknown[]) => unknown>,
    names,
    calls,
    asked,
    get chatOpen() {
      return chatOpen;
    },
    setGuideActive: (value: boolean) => {
      guideActive = value;
    },
  };
}

describe('NPC 探针安装', () => {
  it('挂齐七支探针，名字不变，且不动目标上已有的键', () => {
    const h = harness();
    expect(h.names).toEqual(PROBE_NAMES);
    for (const name of PROBE_NAMES) {
      expect(typeof h.target[name]).toBe('function');
    }
    expect(h.target.keepMe).toBe(true);
  });
});

describe('__bwwNpcs / __bwwNpcAt', () => {
  it('坐标保留两位小数，两条探针字段完全一致', () => {
    const h = harness();
    const all = h.target.__bwwNpcs() as Array<Record<string, unknown>>;
    expect(all[0]).toEqual({ id: 'guard-han', name: '韩五', x: 1.23, z: -5.68 });
    expect(h.target.__bwwNpcAt('guard-han')).toEqual(all[0]);
  });

  it('点名不存在的人返回 null（脚本据此判"这名册里没有他"）', () => {
    const h = harness();
    expect(h.target.__bwwNpcAt('nobody')).toBeNull();
  });
});

describe('__bwwGuide / __bwwGuideStops', () => {
  it('进度里的目标坐标同样保留两位小数', () => {
    const h = harness();
    expect(h.target.__bwwGuide()).toEqual({
      active: true,
      index: 1,
      total: 5,
      name: '户部',
      // 10.555 在二进制里是 10.5549…，toFixed(2) 得 10.55（不是四舍五入到 10.56）
      targetX: 10.55,
      targetZ: -20.44,
      done: false,
    });
    h.setGuideActive(false);
    expect((h.target.__bwwGuide() as { active: boolean }).active).toBe(false);
  });

  it('站点表原样摊平（nodeKey / name / x / z 四个字段）', () => {
    const h = harness();
    expect(h.target.__bwwGuideStops()).toEqual([
      { nodeKey: 'hubu', name: '户部', x: 26, z: 62.8 },
    ]);
  });
});

describe('__bwwTalk / __bwwAsk / __bwwChatLog', () => {
  it('小鲸宝走单独入口，不查 NPC 名册', () => {
    const h = harness();
    expect(h.target.__bwwTalk('pet-whale')).toBe(true);
    expect(h.calls).toEqual(['pet']);
  });

  it('点名 NPC 时用人设打开面板；不认识的人返回 false 且不打开', () => {
    const h = harness();
    expect(h.target.__bwwTalk('guard-han')).toBe(true);
    expect(h.chatOpen).toEqual({ persona: { personaOf: 'guard-han', role: '门吏' } });
    expect(h.target.__bwwTalk('nobody')).toBe(false);
    expect(h.calls).toEqual(['open']);
  });

  it('ask 把文字原样送进面板', () => {
    const h = harness();
    h.target.__bwwAsk('城里有几座殿？');
    expect(h.asked).toEqual(['城里有几座殿？']);
  });

  it('对话记录按 is-me 判说话人，npc 在前 me 在后', () => {
    const h = harness();
    expect(h.target.__bwwChatLog()).toEqual([
      { who: 'npc', text: '见过主公。' },
      { who: 'me', text: '城里有几座殿？' },
    ]);
    expect(h.calls).toEqual(['query:#bww-chat-panel .bww-chat-msg']);
  });
});
