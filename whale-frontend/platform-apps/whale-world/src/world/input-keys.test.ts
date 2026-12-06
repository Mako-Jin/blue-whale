import { describe, expect, it } from 'vitest';
import { resolveKeyIntents, type KeyContext } from './input-keys';

/** 城里站着不动、没有面板、眼前什么都没有的基准态 */
const base: KeyContext = {
  npcChatOpen: false,
  sayPanelOpen: false,
  typing: false,
  indoor: false,
  indoorBusy: false,
  screensControlling: false,
  hasNearbyScreen: false,
  hasNearbyGate: false,
  hasNearbyHallEntry: false,
  portalCount: 9,
  dataHallHandlesKey: () => false,
};

const ctx = (patch: Partial<KeyContext> = {}): KeyContext => ({ ...base, ...patch });
/** 只看意图类型，忽略顺序细节 */
const kinds = (list: ReturnType<typeof resolveKeyIntents>) => list.map((i) => i.type);

describe('输入框里的按键不劫持世界操作', () => {
  it('打字时按 W 什么意图都没有（也不能记进 keys，否则角色会走）', () => {
    expect(resolveKeyIntents(ctx({ typing: true }), 'KeyW')).toEqual([]);
  });

  it('打字时按 Esc 只做失焦', () => {
    expect(kinds(resolveKeyIntents(ctx({ typing: true }), 'Escape'))).toEqual(['blur']);
  });

  it('问话面板开着时 Esc 整块收起，优先于失焦', () => {
    const list = resolveKeyIntents(ctx({ typing: true, npcChatOpen: true }), 'Escape');
    expect(kinds(list)).toEqual(['close-npc-chat']);
  });

  it('喊话面板同理，且问话面板优先（两者可能同时开着）', () => {
    expect(kinds(resolveKeyIntents(ctx({ sayPanelOpen: true }), 'Escape'))).toEqual([
      'close-say-panel',
    ]);
    expect(
      kinds(resolveKeyIntents(ctx({ sayPanelOpen: true, npcChatOpen: true }), 'Escape')),
    ).toEqual(['close-npc-chat']);
  });
});

describe('数据厅先于行走消费按键', () => {
  const inHall = ctx({ dataHallHandlesKey: (code) => code === 'ArrowLeft' || code === 'Escape' });

  it('方向键交给数据厅切厅', () => {
    expect(kinds(resolveKeyIntents(inHall, 'ArrowLeft'))).toEqual(['data-hall-key']);
  });

  it('数据厅自己认领的 Esc 不会被当成"停步"', () => {
    expect(kinds(resolveKeyIntents(inHall, 'Escape'))).toEqual(['data-hall-key']);
  });

  it('数据厅不认的键照常下传', () => {
    expect(kinds(resolveKeyIntents(inHall, 'KeyM'))).toEqual(['walk', 'toggle-map']);
  });
});

describe('殿内的 Esc 与互斥', () => {
  it('殿内 Esc = 出殿，而不是收面板/停步', () => {
    expect(kinds(resolveKeyIntents(ctx({ indoor: true }), 'Escape'))).toEqual(['exit-hall']);
  });

  it('屏风接管相机时 Esc 不做出殿（屏风层已在捕获阶段截走，这里不重复处理）', () => {
    const list = resolveKeyIntents(ctx({ indoor: true, screensControlling: true }), 'Escape');
    expect(kinds(list)).toEqual(['walk', 'close-panels']);
  });

  it('殿内不开数据厅、不导览、不喊话、不传送', () => {
    const indoor = ctx({ indoor: true });
    expect(kinds(resolveKeyIntents(indoor, 'KeyV'))).toEqual(['walk']);
    expect(kinds(resolveKeyIntents(indoor, 'KeyG'))).toEqual(['walk']);
    expect(kinds(resolveKeyIntents(indoor, 'KeyQ'))).toEqual(['walk']);
    expect(kinds(resolveKeyIntents(indoor, 'Digit3'))).toEqual(['walk']);
    expect(kinds(resolveKeyIntents(indoor, 'Enter'))).toEqual(['walk']);
  });

  it('殿内 Enter 不进殿：即使眼前有殿门槛也不重复进入', () => {
    expect(
      kinds(resolveKeyIntents(ctx({ indoor: true, hasNearbyHallEntry: true }), 'Enter')),
    ).toEqual(['walk']);
  });
});

describe('E / Enter 的目标选择', () => {
  it('屏风优先于传送门', () => {
    const list = resolveKeyIntents(ctx({ hasNearbyScreen: true, hasNearbyGate: true }), 'KeyE');
    expect(kinds(list)).toEqual(['walk', 'enter-screen']);
  });

  it('没有屏风、站在城门楼里：先解释是通道，再开传送门列表', () => {
    expect(kinds(resolveKeyIntents(ctx({ hasNearbyGate: true }), 'KeyE'))).toEqual([
      'walk',
      'gate-toast-and-portal-panel',
    ]);
  });

  it('空地上按 E 只开传送门列表', () => {
    expect(kinds(resolveKeyIntents(ctx(), 'KeyE'))).toEqual(['walk', 'toggle-portal-panel']);
  });

  it('学园阅读案前按 E 翻阅典籍；屏风优先，殿内不触发', () => {
    expect(kinds(resolveKeyIntents(ctx({ hasNearbyClassic: true }), 'KeyE'))).toEqual([
      'walk',
      'read-classic',
    ]);
    expect(
      kinds(resolveKeyIntents(ctx({ hasNearbyClassic: true, hasNearbyScreen: true }), 'KeyE')),
    ).toEqual(['walk', 'enter-screen']);
    expect(kinds(resolveKeyIntents(ctx({ hasNearbyClassic: true, indoor: true }), 'KeyE'))).toEqual(
      ['walk'],
    );
  });

  it('驿馆信匣前按 E 展开寄信面板；典籍优先，屏风最优先', () => {
    expect(kinds(resolveKeyIntents(ctx({ hasNearbyMail: true }), 'KeyE'))).toEqual([
      'walk',
      'compose-mail',
    ]);
    expect(
      kinds(resolveKeyIntents(ctx({ hasNearbyMail: true, hasNearbyClassic: true }), 'KeyE')),
    ).toEqual(['walk', 'read-classic']);
    expect(
      kinds(resolveKeyIntents(ctx({ hasNearbyMail: true, hasNearbyScreen: true }), 'KeyE')),
    ).toEqual(['walk', 'enter-screen']);
    expect(kinds(resolveKeyIntents(ctx({ hasNearbyMail: true, indoor: true }), 'KeyE'))).toEqual([
      'walk',
    ]);
  });

  it('茶楼二层茶桌前按 E 喝茶；信匣、典籍与屏风依次优先', () => {
    expect(kinds(resolveKeyIntents(ctx({ hasNearbyTea: true }), 'KeyE'))).toEqual([
      'walk',
      'drink-tea',
    ]);
    expect(
      kinds(resolveKeyIntents(ctx({ hasNearbyTea: true, hasNearbyMail: true }), 'KeyE')),
    ).toEqual(['walk', 'compose-mail']);
    expect(
      kinds(resolveKeyIntents(ctx({ hasNearbyTea: true, hasNearbyClassic: true }), 'KeyE')),
    ).toEqual(['walk', 'read-classic']);
    expect(kinds(resolveKeyIntents(ctx({ hasNearbyTea: true, indoor: true }), 'KeyE'))).toEqual([
      'walk',
    ]);
  });

  it('殿内耳房小案前按 E 翻档；屏风优先，殿外不触发', () => {
    expect(kinds(resolveKeyIntents(ctx({ hasNearbyDesk: true, indoor: true }), 'KeyE'))).toEqual([
      'walk',
      'read-desk',
    ]);
    expect(
      kinds(
        resolveKeyIntents(
          ctx({ hasNearbyDesk: true, indoor: true, hasNearbyScreen: true }),
          'KeyE',
        ),
      ),
    ).toEqual(['walk', 'enter-screen']);
    expect(kinds(resolveKeyIntents(ctx({ hasNearbyDesk: true }), 'KeyE'))).not.toContain(
      'read-desk',
    );
  });

  it('殿内灯架前按 E 拨灯；屏风优先，殿外不触发', () => {
    expect(kinds(resolveKeyIntents(ctx({ indoor: true, hasNearbyLamp: true }), 'KeyE'))).toEqual([
      'walk',
      'toggle-lamp',
    ]);
    expect(
      kinds(
        resolveKeyIntents(
          ctx({ indoor: true, hasNearbyLamp: true, hasNearbyScreen: true }),
          'KeyE',
        ),
      ),
    ).toEqual(['walk', 'enter-screen']);
    // 殿外同样带灯架标记也不该拨灯，仍走传送门
    expect(kinds(resolveKeyIntents(ctx({ hasNearbyLamp: true }), 'KeyE'))).toEqual([
      'walk',
      'toggle-portal-panel',
    ]);
  });

  it('殿内香炉前按 E 添香；灯架与屏风优先，殿外不触发', () => {
    expect(kinds(resolveKeyIntents(ctx({ indoor: true, hasNearbyIncense: true }), 'KeyE'))).toEqual(
      ['walk', 'toggle-incense'],
    );
    expect(
      kinds(
        resolveKeyIntents(
          ctx({ indoor: true, hasNearbyIncense: true, hasNearbyLamp: true }),
          'KeyE',
        ),
      ),
    ).toEqual(['walk', 'toggle-lamp']);
    expect(
      kinds(
        resolveKeyIntents(
          ctx({ indoor: true, hasNearbyIncense: true, hasNearbyScreen: true }),
          'KeyE',
        ),
      ),
    ).toEqual(['walk', 'enter-screen']);
    // 殿外同样带香炉标记也不该添香
    expect(kinds(resolveKeyIntents(ctx({ hasNearbyIncense: true }), 'KeyE'))).toEqual([
      'walk',
      'toggle-portal-panel',
    ]);
  });

  it('殿内没有屏风时按 E 什么都不做（不弹传送门）', () => {
    expect(kinds(resolveKeyIntents(ctx({ indoor: true }), 'KeyE'))).toEqual(['walk']);
  });

  it('Enter 只在城里有殿门槛时入殿；遮罩期不重复进入', () => {
    expect(kinds(resolveKeyIntents(ctx({ hasNearbyHallEntry: true }), 'Enter'))).toEqual([
      'walk',
      'enter-hall',
    ]);
    expect(kinds(resolveKeyIntents(ctx(), 'Enter'))).toEqual(['walk']);
    expect(
      kinds(resolveKeyIntents(ctx({ hasNearbyHallEntry: true, indoorBusy: true }), 'Enter')),
    ).toEqual(['walk']);
  });
});

describe('数字键传送按门数封顶', () => {
  it('第 n 扇门存在时传送', () => {
    expect(resolveKeyIntents(ctx({ portalCount: 3 }), 'Digit2')).toContainEqual({
      type: 'teleport',
      portalIndex: 1,
    });
  });

  it('门不够时不生成传送意图（别把玩家送去 undefined）', () => {
    expect(kinds(resolveKeyIntents(ctx({ portalCount: 3 }), 'Digit7'))).toEqual(['walk']);
  });

  it('Digit0 不是传送键', () => {
    expect(kinds(resolveKeyIntents(ctx(), 'Digit0'))).toEqual(['walk']);
  });
});

describe('单键动作', () => {
  it('F 找 NPC 说话、T 逗鲸、R 复位视角、C 人物面板、M 地图、N 声音', () => {
    expect(kinds(resolveKeyIntents(ctx(), 'KeyF'))).toEqual(['walk', 'talk-npc']);
    expect(kinds(resolveKeyIntents(ctx(), 'KeyT'))).toEqual(['walk', 'talk-pet']);
    expect(kinds(resolveKeyIntents(ctx(), 'KeyR'))).toEqual(['walk', 'reset-view']);
    expect(kinds(resolveKeyIntents(ctx(), 'KeyC'))).toEqual(['walk', 'toggle-char']);
    expect(kinds(resolveKeyIntents(ctx(), 'KeyM'))).toEqual(['walk', 'toggle-map']);
    expect(kinds(resolveKeyIntents(ctx(), 'KeyN'))).toEqual(['walk', 'toggle-sound']);
  });

  it('城里 Esc：收面板 + 停步 + 停导览（合成一个意图）', () => {
    expect(kinds(resolveKeyIntents(ctx(), 'Escape'))).toEqual(['walk', 'close-panels']);
  });

  it('方向键只记进 keys，由 updatePlayer 读', () => {
    expect(kinds(resolveKeyIntents(ctx(), 'KeyW'))).toEqual(['walk']);
    expect(kinds(resolveKeyIntents(ctx(), 'ArrowUp'))).toEqual(['walk']);
  });

  it('V 开数据厅', () => {
    expect(kinds(resolveKeyIntents(ctx(), 'KeyV'))).toEqual(['walk', 'open-data-hall']);
  });
});
