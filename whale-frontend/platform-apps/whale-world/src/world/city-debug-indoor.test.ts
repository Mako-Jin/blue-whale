/**
 * 殿内进出调试探针（P5.2 第四十三片）。
 *
 * <p>用例钉四条：名字与数量不能变（殿内冒烟按名调用）、只在殿内才允许定点（城内 warp
 * 会把角色拉到地面下 400 米）、入殿的默认值（最近的殿 → 第一座）、以及「看不见屏风」
 * 时排障三件套（rect / opacity / face）必须真的被读出来。</p>
 */
import { describe, expect, it } from 'vitest';
import { installIndoorProbes } from './city-debug-indoor';
import type { HallEntry } from './city-hall-entries';
import type { IndoorSessionHandle } from './city-indoor-session';
import type { ScreenHandle } from './screen';

const PROBE_NAMES = [
  '__bwwIndoor',
  '__bwwIndoorWarp',
  '__bwwHalls',
  '__bwwEnterHall',
  '__bwwExitHall',
];

function entry(nodeKey: string, x = 0, z = 0): HallEntry {
  return { nodeKey, name: nodeKey, x, z } as HallEntry;
}

function harness(given: HallEntry[] = [entry('hall-main', 0, 0), entry('hall-side', 40, 40)]) {
  const calls: string[] = [];
  const entries = given;

  const player = {
    pos: {
      x: 0,
      y: 0,
      z: 0,
      set(x: number, y: number, z: number) {
        this.x = x;
        this.y = y;
        this.z = z;
        calls.push(`pos:${x},${y},${z}`);
      },
    },
    speed: 3,
  };

  let active = true;
  let screen: ScreenHandle | null = null;

  const timing = {
    nodeKey: 'hall-main',
    fadeMs: 420,
    presentMs: 12,
    screenMs: 4,
    workMs: 16,
    totalMs: 436,
  };

  const session = {
    active: () => active,
    busy: () => false,
    nodeKey: () => (active ? 'hall-main' : null),
    screen: () => screen,
    timing: () => timing,
  } as Pick<IndoorSessionHandle, 'active' | 'busy' | 'nodeKey' | 'screen' | 'timing'>;

  const target: Record<string, unknown> = { keepMe: true };
  const names = installIndoorProbes(target, {
    session,
    hallEntries: entries,
    interiorOriginY: 400,
    screenStats: () => ({ list: [{ id: 'hubu-screen' }, { id: 'other' }] }),
    player,
    snapCamera: () => calls.push('snap'),
    enterHall: (e) => calls.push(`enter:${e.nodeKey}`),
    exitHall: () => calls.push('exit'),
    entryNear: (x, z) => {
      calls.push(`near:${x},${z}`);
      return null;
    },
    computedDisplay: () => 'block',
  });

  return {
    target: target as Record<string, (...args: unknown[]) => unknown>,
    names,
    calls,
    player,
    setActive: (value: boolean) => {
      active = value;
    },
    setScreen: (value: ScreenHandle | null) => {
      screen = value;
    },
  };
}

/** 屏风替身：只要 `id` / `el` 两个字段是真的 */
function fakeScreen(id: string, face: string): ScreenHandle {
  return {
    id,
    el: {
      style: { opacity: '0.85' },
      dataset: { face },
      getBoundingClientRect: () => ({ x: 120.4, y: 66.6, width: 640.2, height: 360.9 }),
    },
  } as unknown as ScreenHandle;
}

describe('殿内探针安装', () => {
  it('挂齐五支探针，名字不变，且不动目标上已有的键', () => {
    const h = harness();
    expect(h.names).toEqual(PROBE_NAMES);
    for (const name of PROBE_NAMES) {
      expect(typeof h.target[name]).toBe('function');
    }
    expect(h.target.keepMe).toBe(true);
  });
});

describe('__bwwIndoor', () => {
  it('没搬屏风时 screenDetail 为 null，但会话与玩家坐标照报', () => {
    const h = harness();
    h.player.pos.x = 12.345;
    h.player.pos.y = 400;
    h.player.pos.z = -6.789;
    expect(h.target.__bwwIndoor()).toEqual({
      active: true,
      busy: false,
      nodeKey: 'hall-main',
      entries: 2,
      screenId: null,
      /* 进殿分段原样转发：e2e 靠它区分「遮罩 420ms」与「真活」（P5.3 第十三片） */
      timing: {
        nodeKey: 'hall-main',
        fadeMs: 420,
        presentMs: 12,
        screenMs: 4,
        workMs: 16,
        totalMs: 436,
      },
      screenDetail: null,
      player: { x: 12.35, y: 400, z: -6.79 },
    });
  });

  it('屏风搬进来后给出排障三件套：DOM 矩形、透明度、正反面', () => {
    const h = harness();
    h.setScreen(fakeScreen('hubu-screen', 'back'));
    const detail = (h.target.__bwwIndoor() as { screenDetail: Record<string, unknown> })
      .screenDetail;
    expect(detail).toEqual({
      // stat 从实体感计数里按 id 找，找不到才是 null
      stat: { id: 'hubu-screen' },
      opacity: '0.85',
      face: 'back',
      display: 'block',
      rect: { x: 120, y: 67, w: 640, h: 361 },
    });
  });

  it('屏风 id 不在计数表里时 stat 为 null（仍是"搬进来了但没实体感"）', () => {
    const h = harness();
    h.setScreen(fakeScreen('ghost', 'front'));
    const detail = (h.target.__bwwIndoor() as { screenDetail: { stat: unknown } }).screenDetail;
    expect(detail.stat).toBeNull();
  });
});

describe('__bwwHalls', () => {
  it('给出殿门槛目录：nodeKey / 站位 / 屏风（e2e 逐殿巡检靠它，不硬编码清单）', () => {
    const h = harness([entry('hubu-hall', 12.345, -6.789), entry('hall-side', 40, 40)]);
    expect(h.target.__bwwHalls()).toEqual([
      // 屏风列读的是登记表（SCREEN_HALL）而不是"这座殿有没有真建屏风"：
      // 登记了却没建出来，正是 e2e 要抓的那条（期望 X，实际 null）
      { nodeKey: 'hubu-hall', name: 'hubu-hall', x: 12.35, z: -6.79, screenId: 'hubu-erp' },
      { nodeKey: 'hall-side', name: 'hall-side', x: 40, z: 40, screenId: null },
    ]);
  });
});

describe('__bwwIndoorWarp', () => {
  it('殿内定点落在厅那一层，并归零速度、摆正相机', () => {
    const h = harness();
    expect(h.target.__bwwIndoorWarp(5, 7)).toBe(true);
    expect(h.calls).toEqual(['pos:5,400,7', 'snap']);
    expect(h.player.speed).toBe(0);
  });

  it('不在殿内时拒绝（城内用 __bwwWarp，y=0 会掉到地面下 400 米）', () => {
    const h = harness();
    h.setActive(false);
    expect(h.target.__bwwIndoorWarp(5, 7)).toBe(false);
    expect(h.calls).toEqual([]);
  });
});

describe('__bwwEnterHall', () => {
  it('给了 nodeKey 就进那一座，不查最近', () => {
    const h = harness();
    expect(h.target.__bwwEnterHall('hall-side')).toBe(true);
    expect(h.calls).toEqual(['enter:hall-side']);
  });

  it('不给 nodeKey 时问"最近的殿"，问到就用它', () => {
    const h = harness();
    h.player.pos.x = 40;
    h.player.pos.z = 40;
    h.target.__bwwEnterHall();
    // entryNear 替身返回 null，于是退到第一座
    expect(h.calls).toEqual(['near:40,40', 'enter:hall-main']);
  });
});

describe('__bwwExitHall', () => {
  it('原样转发退出', () => {
    const h = harness();
    h.target.__bwwExitHall();
    expect(h.calls).toEqual(['exit']);
  });
});
