/**
 * 小鲸宝行为层（P5.2 第二十八片）。
 *
 * <p>跟随 / 带路的几何在 whale-pet.ts 里逐条覆盖，这里只钉行为口径：导览时按
 * guide 的 signal 播讲解词并刷新 HUD、第一人称隐身但导览例外、闲聊有计时与
 * 0.7 命中率、导览中不闲聊。</p>
 */
import { describe, expect, it } from 'vitest';
import type { GuideHandle, GuideTick } from './guide';
import { ct } from './city-terms';
import { whaleChatDelay, whaleIdlePose } from './whale-pet';
import {
  WHALE_CHAT_CHANCE,
  WHALE_FIRST_CHAT_GAP,
  WHALE_LINES,
  createCityWhale,
  type CityWhaleDeps,
} from './city-whale';

function harness(overrides: Partial<CityWhaleDeps> = {}) {
  const said: string[] = [];
  const toasts: Array<{ title: string }> = [];
  let hudRefreshes = 0;
  let guiding = false;
  let tick: GuideTick | null = null;
  const guideCalls: Array<number[]> = [];
  const randoms: number[] = [];
  let viewMode: 'first' | 'third' = 'third';
  let time = 0;

  const whale = {
    position: {
      x: 0,
      y: 0,
      z: 0,
      set(x: number, y: number, z: number) {
        whale.position.x = x;
        whale.position.y = y;
        whale.position.z = z;
      },
    },
    rotation: { x: 0, y: 0, z: 0 },
    visible: true,
  };
  const tail = { rotation: { x: 0 } };

  const guide = {
    isActive: () => guiding,
    update: (px: number, pz: number, wx: number, wz: number) => {
      guideCalls.push([px, pz, wx, wz]);
      return tick as GuideTick;
    },
    start: () => '',
    stop: () => {},
    status: () => ({}) as never,
  } as unknown as GuideHandle;

  const whaleLayer = createCityWhale({
    guide,
    whaleSay: (text) => said.push(text),
    renderGuideHud: () => {
      hudRefreshes += 1;
    },
    toast: (title) => toasts.push({ title }),
    player: { pos: { x: 3, y: 0, z: 4 }, yaw: 0 },
    whale,
    tail,
    viewMode: () => viewMode,
    time: () => time,
    random: () => (randoms.length ? (randoms.shift() as number) : 0.5),
    ...overrides,
  });

  return {
    whaleLayer,
    whale,
    tail,
    said,
    toasts,
    guideCalls,
    randoms,
    hudRefreshes: () => hudRefreshes,
    setGuiding: (v: boolean) => {
      guiding = v;
    },
    setTick: (v: GuideTick | null) => {
      tick = v;
    },
    setView: (v: 'first' | 'third') => {
      viewMode = v;
    },
    setTime: (v: number) => {
      time = v;
    },
  };
}

function tickAt(
  stopLine: string,
  kind: 'arrive' | 'done',
  target: { x: number; z: number } | null,
): GuideTick {
  return {
    target,
    signal: {
      kind,
      index: 0,
      stop: { nodeKey: 'hubu', name: '户部', line: stopLine, x: 0, z: 0 },
    },
    status: {} as never,
  };
}

describe('city-whale 导览', () => {
  it('导览时按 signal 播讲解词并刷新 HUD；走完补一条结束提示', () => {
    const h = harness();
    h.setGuiding(true);
    h.setTick(tickAt('这是户部的讲解词。', 'arrive', { x: 10, z: 10 }));
    h.whaleLayer.update(0.016);

    expect(h.guideCalls[0]).toEqual([3, 4, 0, 0]);
    expect(h.said).toEqual(['这是户部的讲解词。']);
    expect(h.hudRefreshes()).toBe(1);
    expect(h.toasts).toHaveLength(0);

    h.setTick(tickAt('最后一站。', 'done', null));
    h.whaleLayer.update(0.016);
    expect(h.toasts).toHaveLength(1);
    expect(h.toasts[0].title).not.toBe('');
  });

  it('导览中不闲聊：推进很久也只有一次讲解词', () => {
    const h = harness();
    h.setGuiding(true);
    h.setTick(tickAt('讲解。', 'arrive', { x: 50, z: 50 }));
    h.whaleLayer.update(0.016);
    // 真 guide 的 signal 只在该帧出现一次，之后为 null
    h.setTick({ target: { x: 50, z: 50 }, signal: null, status: {} as never });
    for (let i = 0; i < 100; i++) h.whaleLayer.update(0.5);
    expect(h.said).toEqual(['讲解。']);
  });

  it('不导览时不推演 guide', () => {
    const h = harness();
    h.whaleLayer.update(0.016);
    expect(h.guideCalls).toHaveLength(0);
  });
});

describe('city-whale 可见性与姿态', () => {
  it('第一人称隐身，第三人称可见；导览时即使第一人称也留着', () => {
    const h = harness();
    h.setView('first');
    h.whaleLayer.update(0.016);
    expect(h.whale.visible).toBe(false);

    h.setView('third');
    h.whaleLayer.update(0.016);
    expect(h.whale.visible).toBe(true);

    h.setView('first');
    h.setGuiding(true);
    h.setTick(tickAt('讲解。', 'arrive', null));
    h.whaleLayer.update(0.016);
    expect(h.whale.visible).toBe(true);
  });

  it('摆尾与浮动取自 whaleIdlePose(时间)', () => {
    const h = harness();
    h.setTime(12.5);
    h.whaleLayer.update(0.016);
    const idle = whaleIdlePose(12.5);
    expect(h.tail.rotation.x).toBeCloseTo(idle.tail, 9);
    expect(h.whale.rotation.z).toBeCloseTo(idle.roll, 9);
    expect(h.whale.rotation.x).toBeCloseTo(idle.pitch, 9);
  });
});

describe('city-whale 闲聊', () => {
  it('到点且命中概率时说一句，计时重置为 whaleChatDelay(随机)', () => {
    const h = harness();
    h.randoms.push(0.99, 0.1, 0);
    // 先过掉首次等待（6 秒）
    h.whaleLayer.update(WHALE_FIRST_CHAT_GAP + 0.1);

    expect(h.said).toEqual([ct(WHALE_LINES[0])]);
    expect(whaleChatDelay(0.99)).toBeGreaterThan(0);
  });

  it('命中率之外保持沉默，但仍然重置计时', () => {
    const h = harness();
    h.randoms.push(0.5, 0.95);
    h.whaleLayer.update(WHALE_FIRST_CHAT_GAP + 0.1);
    expect(h.said).toHaveLength(0);

    // 第二次到点：这次命中
    h.randoms.push(0.5, 0.1, 0);
    h.whaleLayer.update(whaleChatDelay(0.5) + 0.1);
    expect(h.said).toEqual([ct(WHALE_LINES[0])]);
    expect(WHALE_CHAT_CHANCE).toBe(0.7);
  });
});
