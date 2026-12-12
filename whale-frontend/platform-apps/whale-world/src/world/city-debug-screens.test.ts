/**
 * 屏风页与屏上内容调试探针（P5.2 第三十九片）。
 *
 * <p>用例钉四件事：名字与数量不能变（单殿 e2e 按名调用）、不带 id 时仍落到户部、
 * 动作型探针的副作用落在该落的对象上、**舆图/幕布的坐标是世界坐标而不是局部坐标**
 * （那个坑踩过一次：读 `mesh.position` 永远是 0，脚本以为舆图铺在皇城正中）。</p>
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { installScreenProbes } from './city-debug-screens';
import type { ScreenLayerHandle } from './screen';
import type { ScreenPageHandle } from './screenpage';
import type { StageScreenHandle } from './stagescreen';
import type { MapGroundHandle } from './mapground';
import type { OrreryHandle } from './orrery';

const PROBE_NAMES = [
  '__bwwScreenPage',
  '__bwwScreenOpen',
  '__bwwScreenExit',
  '__bwwScreenFadeOff',
  '__bwwScreenSolid',
  '__bwwScreenSolo',
  '__bwwScreenMock',
  '__bwwStageScreen',
  '__bwwMapGround',
  '__bwwOrrery',
];

function harness() {
  const calls: string[] = [];
  const pages = new Map<string, { probe: unknown; mock: unknown }>();

  const pageOf = (id?: string): ScreenPageHandle | null => {
    calls.push(`pageOf:${id ?? '(default)'}`);
    /* 不带 id 时落到户部——S4 老脚本的历史默认值，由 city-screens 维护；
       这里只要确认探针**原样把 undefined 传下去**（不是自己兜个 'hubu'）。 */
    const page = pages.get(id ?? 'hubu');
    if (!page) return null;
    return {
      probe: () => page.probe,
      mock: () => page.mock,
    } as unknown as ScreenPageHandle;
  };

  const screens = {
    get: (id: string) => {
      calls.push(`get:${id}`);
      return id === 'hubu' ? { enter: () => `entered:${id}` } : null;
    },
    exit: () => {
      calls.push('exit');
    },
    setFadeEnabled: (on: boolean) => {
      calls.push(`fade:${on}`);
    },
    stats: () => ({ screens: 12, shadows: 12, backs: 0 }),
    debugSolo: (id: string | null) => {
      calls.push(`solo:${id === null ? 'null' : id}`);
    },
  } as unknown as ScreenLayerHandle;

  let stageScreen: StageScreenHandle | null = null;
  let mapGround: MapGroundHandle | null = null;
  let orrery: OrreryHandle | null = null;

  const target: Record<string, unknown> = { keepMe: true };
  const names = installScreenProbes(target, {
    pageOf,
    screens,
    stageScreen: () => stageScreen,
    mapGround: () => mapGround,
    orrery: () => orrery,
  });

  return {
    target: target as Record<string, (...args: unknown[]) => unknown>,
    names,
    calls,
    pages,
    setStageScreen: (value: StageScreenHandle | null) => {
      stageScreen = value;
    },
    setMapGround: (value: MapGroundHandle | null) => {
      mapGround = value;
    },
    setOrrery: (value: OrreryHandle | null) => {
      orrery = value;
    },
  };
}

describe('屏风探针安装', () => {
  it('挂齐十支探针，名字不变，且不动目标上已有的键', () => {
    const h = harness();
    expect(h.names).toEqual(PROBE_NAMES);
    for (const name of PROBE_NAMES) {
      expect(typeof h.target[name]).toBe('function');
    }
    expect(h.target.keepMe).toBe(true);
  });
});

describe('屏风页', () => {
  it('不带 id 时把 undefined 原样交给分派（默认户部由 city-screens 维护）', () => {
    const h = harness();
    h.pages.set('hubu', { probe: { title: '户部' }, mock: 'mocked' });
    expect(h.target.__bwwScreenPage()).toEqual({ title: '户部' });
    expect(h.calls).toEqual(['pageOf:(default)']);
  });

  it('句柄不存在时返回 null（脚本可以据此判定"这殿还没接"）', () => {
    const h = harness();
    expect(h.target.__bwwScreenPage('kw-gongbu')).toBeNull();
  });

  it('open 转发到屏风层并带回执；未注册的 id 返回 undefined', () => {
    const h = harness();
    expect(h.target.__bwwScreenOpen('hubu')).toBe('entered:hubu');
    expect(h.target.__bwwScreenOpen('nope')).toBeUndefined();
    expect(h.calls).toEqual(['get:hubu', 'get:nope']);
  });

  it('exit / 收放开关 / 实体感计数 / 只留一面，全部转发到屏风层', () => {
    const h = harness();
    h.target.__bwwScreenExit();
    h.target.__bwwScreenFadeOff();
    expect(h.target.__bwwScreenSolid()).toEqual({ screens: 12, shadows: 12, backs: 0 });
    h.target.__bwwScreenSolo('hubu');
    h.target.__bwwScreenSolo(null);
    expect(h.calls).toEqual(['exit', 'fade:false', 'solo:hubu', 'solo:null']);
  });

  it('mock 注入演示数据，与 page 走同一条分派', () => {
    const h = harness();
    h.pages.set('hubu', { probe: {}, mock: 'mocked' });
    expect(h.target.__bwwScreenMock()).toBe('mocked');
    expect(h.calls).toEqual(['pageOf:(default)']);
  });
});

describe('屏上内容', () => {
  it('幕布没建好时返回 null，建好后带出组坐标', () => {
    const h = harness();
    expect(h.target.__bwwStageScreen()).toBeNull();

    const group = new THREE.Group();
    group.position.set(12, 3, -40);
    h.setStageScreen({
      group,
      probe: () => ({ mode: 'video', frames: 42, playing: true }),
    } as unknown as StageScreenHandle);

    expect(h.target.__bwwStageScreen()).toEqual({
      mode: 'video',
      frames: 42,
      playing: true,
      x: 12,
      z: -40,
    });
  });

  it('地面舆图的坐标取世界坐标（网格自己摆平、位置在父组上）', () => {
    const h = harness();
    expect(h.target.__bwwMapGround()).toBeNull();

    const group = new THREE.Group();
    group.position.set(5, 0, -3);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(8, 5.6));
    group.add(mesh);
    group.updateMatrixWorld(true);
    h.setMapGround({
      mesh,
      probe: () => ({ mode: 'live', fences: 3 }),
    } as unknown as MapGroundHandle);

    /* mesh.position 是 (0,0,0)：读它就会得到"舆图铺在皇城正中"的错答案 */
    expect(mesh.position.toArray()).toEqual([0, 0, 0]);
    expect(h.target.__bwwMapGround()).toEqual({ mode: 'live', fences: 3, x: 5, z: -3 });
  });

  it('浑天仪没建好时返回 null，建好后透传探针', () => {
    const h = harness();
    expect(h.target.__bwwOrrery()).toBeNull();
    h.setOrrery({ probe: () => ({ mode: 'empty', points: 0 }) } as unknown as OrreryHandle);
    expect(h.target.__bwwOrrery()).toEqual({ mode: 'empty', points: 0 });
  });
});
