/**
 * 走位 / 地标 / 城图 / 寻路调试探针（P5.2 第四十二片）。
 *
 * <p>用例钉四条踩过的坑：传送要先掐自动行走、最近门楼用**此刻**坐标现算（不是缓存）、
 * 格网判定与碰撞命中是两件事（`grid:true` + `hits` 非空 = 卡角）、标记钉住与释放。</p>
 */
import { describe, expect, it } from 'vitest';
import { installRoamProbes } from './city-debug-roam';
import type { Blocker } from './collision';
import type { GateTowerSpec } from './landmarks';
import type { CityMinimapHandle } from './city-minimap';
import type { WalkMarker } from './walk-marker';

const PROBE_NAMES = [
  '__bwwWarp',
  '__bwwFreeRoam',
  '__bwwLandmarks',
  '__bwwMinimap',
  '__bwwNav',
  '__bwwPath',
  '__bwwWalkTo',
  '__bwwMarker',
  '__bwwMarkerShow',
  '__bwwMarkerRelease',
];

const GATE: GateTowerSpec = {
  nodeKey: 'gate-nanxun',
  name: '南薰門',
  short: '正南 · 御道入口',
  duty: '通道，不是殿',
  tier: 'outer',
  x: 0,
  z: 150,
  yawDeg: 0,
  gateHalf: 8.5,
  landmark: true,
};

function harness() {
  const calls: string[] = [];
  const player = {
    pos: {
      x: 0,
      z: 0,
      set(x: number, y: number, z: number) {
        this.x = x;
        this.z = z;
        calls.push(`pos:${x},${y},${z}`);
      },
    },
    speed: 4.2,
  };

  let held = false;
  const marker = {
    state: () => ({ visible: held, x: 1, z: 2, fade: held ? 1 : 0, opacity: held ? 1 : 0 }),
    hold: (on: boolean) => {
      held = on;
      calls.push(`hold:${on}`);
    },
    show: () => undefined,
  } as unknown as WalkMarker;

  let geometry: ReturnType<CityMinimapHandle['geometry']> = null;
  let autoWalkIndex = 0;
  const autoWalk = {
    active: true,
    index: 0,
    points: [
      { x: 1, z: 1 },
      { x: 2, z: 2 },
    ],
    goal: { x: 10.123, z: -4.567 },
  };

  const blockers: Blocker[] = [
    // 轴对齐的墙：中心 (0,0)，半宽 2×1
    { x: 0, z: 0, hx: 2, hz: 1, kind: 'wall' },
    // 旋转 45° 的墙：中心 (20,0)
    { x: 20, z: 0, hx: 1, hz: 1, kind: 'hall', yaw: Math.PI / 4 },
  ];

  const target: Record<string, unknown> = { keepMe: true };
  const names = installRoamProbes(target, {
    player,
    cancelAutoWalk: () => calls.push('cancel'),
    freeRoam: (on) => calls.push(`roam:${on}`),
    gates: [GATE],
    nearestGate: (x, z) => {
      const distance = Math.hypot(x - GATE.x, z - GATE.z);
      return distance <= 30 ? { spec: GATE, distance } : null;
    },
    hintEl: () => ({
      classList: { contains: (token: string) => token === 'bww-show' },
      textContent: '  南薰門\n 正南 · 御道入口 ',
    }),
    panelEl: () => ({ classList: { contains: (token: string) => token === 'bww-open' } }),
    minimap: {
      geometry: () => geometry,
      visible: () => true,
    },
    nav: { walkable: (x, z) => Math.abs(x) < 5 && Math.abs(z) < 5 },
    blockers,
    autoWalk,
    setWalkTarget: (x, z) => {
      calls.push(`walk:${x},${z}`);
      return true;
    },
    marker,
    showMarker: (x, z) => calls.push(`show:${x},${z}`),
  });

  return {
    target: target as Record<string, (...args: unknown[]) => unknown>,
    names,
    calls,
    player,
    setGeometry: (value: ReturnType<CityMinimapHandle['geometry']>) => {
      geometry = value;
    },
    setAutoWalkIndex: (value: number) => {
      autoWalkIndex = value;
      autoWalk.index = value;
    },
    get autoWalkIndex() {
      return autoWalkIndex;
    },
  };
}

describe('走位探针安装', () => {
  it('挂齐十支探针，名字不变，且不动目标上已有的键', () => {
    const h = harness();
    expect(h.names).toEqual(PROBE_NAMES);
    for (const name of PROBE_NAMES) {
      expect(typeof h.target[name]).toBe('function');
    }
    expect(h.target.keepMe).toBe(true);
  });
});

describe('__bwwWarp', () => {
  it('先掐掉自动行走再挪位，并把速度归零（否则会朝旧目标倒着走回去）', () => {
    const h = harness();
    h.target.__bwwWarp(12, -8);
    expect(h.calls).toEqual(['cancel', 'pos:12,0,-8']);
    expect(h.player.speed).toBe(0);
    expect([h.player.pos.x, h.player.pos.z]).toEqual([12, -8]);
  });
});

describe('__bwwFreeRoam', () => {
  it('把真值转成布尔再下传（截图脚本会传 1 / "true"）', () => {
    const h = harness();
    h.target.__bwwFreeRoam(1 as unknown as boolean);
    h.target.__bwwFreeRoam(0 as unknown as boolean);
    expect(h.calls).toEqual(['roam:true', 'roam:false']);
  });
});

describe('__bwwLandmarks', () => {
  it('地标表按规格展开，提示条文案折成一行', () => {
    const h = harness();
    const reply = h.target.__bwwLandmarks() as {
      gates: unknown[];
      hint: { shown: boolean; text: string };
      panelOpen: boolean;
    };
    expect(reply.gates).toEqual([
      {
        nodeKey: 'gate-nanxun',
        name: '南薰門',
        tier: 'outer',
        landmark: true,
        x: 0,
        z: 150,
        gateHalf: 8.5,
      },
    ]);
    expect(reply.hint).toEqual({ shown: true, text: '南薰門 正南 · 御道入口' });
    expect(reply.panelOpen).toBe(true);
  });

  it('"最近门楼"用玩家此刻坐标现算，不用每帧缓存', () => {
    const h = harness();
    // 起点 (0,0) 离门 150 米，超出 30 米半径
    expect((h.target.__bwwLandmarks() as { near: unknown }).near).toBeNull();
    // 传送到门跟前（不跑主循环），立刻就能认出来
    h.target.__bwwWarp(0, 140);
    expect((h.target.__bwwLandmarks() as { near: unknown }).near).toEqual({
      nodeKey: 'gate-nanxun',
      name: '南薰門',
      distance: 10,
    });
  });
});

describe('__bwwMinimap', () => {
  it('没有画布时只报可见性，有画布时把派生尺度摊平', () => {
    const h = harness();
    expect(h.target.__bwwMinimap()).toEqual({ visible: true });
    h.setGeometry({ width: 180, height: 180, scale: 0.42, innerRing: 60 } as never);
    expect(h.target.__bwwMinimap()).toEqual({
      width: 180,
      height: 180,
      scale: 0.42,
      innerRing: 60,
      visible: true,
    });
  });
});

describe('__bwwNav', () => {
  it('格网放行但压到碰撞盒时给出命中项（角落里"人推不进去"的那类格）', () => {
    const h = harness();
    // (1.5, 0) 在墙内（半宽 2 + 余量），格网也放行——正是要报的格子
    const inside = h.target.__bwwNav(1.5, 0) as { grid: boolean; hits: string[] };
    expect(inside.grid).toBe(true);
    expect(inside.hits).toEqual(['0:wall@0.0,0.0']);
  });

  it('格网不认的坐标照样给出命中列表（两者独立）', () => {
    const h = harness();
    const outside = h.target.__bwwNav(30, 0) as { grid: boolean; hits: string[] };
    expect(outside.grid).toBe(false);
    expect(outside.hits).toEqual([]);
  });

  it('旋转盒按真实朝向判：45° 的墙在轴向 1.98 米处仍算命中（不转的话早就出去了）', () => {
    const h = harness();
    /* 盒子中心 (20,0)、半宽 1×1、yaw=45°。点 (20,1.98) 换算到盒子局部是 (1.4,1.4)，
       加上 0.55 余量仍在盒内；若按轴对齐判（半深 1+0.55=1.55），1.98 就已经出去了。
       这条口径对应"斜着摆的院墙绕不过去"的真实现象。 */
    const rotated = h.target.__bwwNav(20, 1.98) as { hits: string[] };
    expect(rotated.hits).toEqual(['1:hall@20.0,0.0']);
    // 再远一点（局部 1.7 > 1.55）就出去了
    const outside = h.target.__bwwNav(20, 2.4) as { hits: string[] };
    expect(outside.hits).toEqual([]);
  });
});

describe('__bwwPath / __bwwWalkTo', () => {
  it('报出目标、进度与下一个路点；走完时 next 为 null', () => {
    const h = harness();
    expect(h.target.__bwwPath()).toMatchObject({
      active: true,
      index: 0,
      total: 2,
      goalX: 10.12,
      goalZ: -4.57,
      nextX: 1,
      nextZ: 1,
    });
    h.setAutoWalkIndex(2);
    expect(h.target.__bwwPath()).toMatchObject({ nextX: null, nextZ: null });
  });

  it('设目标原样转发，回执原样带回', () => {
    const h = harness();
    expect(h.target.__bwwWalkTo(3, 4)).toBe(true);
    expect(h.calls).toEqual(['walk:3,4']);
  });
});

describe('__bwwMarker', () => {
  it('读状态 / 钉住 / 释放', () => {
    const h = harness();
    expect((h.target.__bwwMarker() as { visible: boolean }).visible).toBe(false);
    expect(h.target.__bwwMarkerShow(7, 9)).toBe(true);
    expect(h.calls).toEqual(['show:7,9', 'hold:true']);
    expect((h.target.__bwwMarker() as { visible: boolean }).visible).toBe(true);
    h.target.__bwwMarkerRelease();
    expect(h.calls).toEqual(['show:7,9', 'hold:true', 'hold:false']);
  });
});
