/**
 * 殿前牌坊 / 数据厅 / 契约概览与刷新调度（P5.2 第三十三片）。
 *
 * <p>不验 three.js 与画布，只钉串起来最容易改坏的四条口径：</p>
 *
 * <ul>
 *   <li>牌坊与厅永远吃同一份 metrics 快照，初始态就要画上；</li>
 *   <li>契约概览有数才覆盖同 key 行，没数回落 metrics，独有殿补进行；</li>
 *   <li>进厅停城池采集、起 30s 厅刷新（页面不可见跳过），出厅原路恢复；</li>
 *   <li>dispose 同时收定时器与四个句柄。</li>
 * </ul>
 */
import { describe, expect, it } from 'vitest';
import type {
  DataHallHandle,
  DataHallOptions,
  HallData,
} from './datahall';
import type { GlyphsHandle } from './glyphs';
import type { HallOverviewHandle, HallOverviewOptions } from './halls';
import type { PalaceSpec } from './layout';
import type {
  GlyphCard,
  WorldMetricsHandle,
  WorldMetricsOptions,
} from './metrics';
import { createCityHalls } from './city-halls';

const PALACES = [
  {
    nodeKey: 'a',
    name: '甲殿',
    sub: '甲',
    route: '/a',
    permission: null,
    x: 0,
    z: 0,
    yaw: 0,
    w: 1,
    d: 1,
    scale: 1,
    roof: 1,
    body: 1,
    collider: { halfX: 1, halfZ: 1 },
    portal: { x: 0, z: 0, color: 0 },
  },
  {
    nodeKey: 'b',
    name: '乙殿',
    sub: '乙',
    route: '/b',
    permission: null,
    x: 1,
    z: 1,
    yaw: 0,
    w: 1,
    d: 1,
    scale: 1,
    roof: 1,
    body: 1,
    collider: { halfX: 1, halfZ: 1 },
    portal: { x: 0, z: 0, color: 0 },
  },
] as PalaceSpec[];

const card = (over: Partial<GlyphCard> & { nodeKey: string }): GlyphCard => ({
  state: 'live',
  metrics: [],
  note: '',
  updatedAt: 0,
  ...over,
});

const row = (nodeKey: string, metrics: HallData['metrics']): HallData => ({
  nodeKey,
  name: `契约-${nodeKey}`,
  sub: nodeKey,
  state: 'live',
  tone: 'good',
  metrics,
  note: '契约',
  updatedAt: 1,
});

function harness(initialCards: GlyphCard[] = []) {
  const log: string[] = [];
  const added: unknown[] = [];
  const glyphUpdates: Map<string, GlyphCard>[] = [];
  const hallPushes: HallData[][] = [];
  const toasts: Array<[string, string]> = [];
  const timers = new Map<number, () => void>();
  let timerSeq = 1;
  let visible = true;
  let timerMs = 0;
  let refreshes = 0;
  let metricsRunning = false;
  let overviewRunning = false;

  const cards = new Map<string, GlyphCard>();
  for (const c of initialCards) cards.set(c.nodeKey, c);

  let metricsOptions: WorldMetricsOptions | null = null;
  let dataHallOptions: DataHallOptions | null = null;
  let dataHallBuilds = 0;
  let overviewOptions: HallOverviewOptions | null = null;

  const glyphs: GlyphsHandle = {
    group: { name: 'bww-glyphs' } as unknown as GlyphsHandle['group'],
    update: (next) => {
      glyphUpdates.push(next);
    },
    relabel: () => {},
    faceOf: () => null,
    dispose: () => log.push('glyphs.dispose'),
  };
  const metricsHandle: WorldMetricsHandle = {
    cards,
    refresh: () => {
      refreshes++;
      return Promise.resolve();
    },
    start: () => {
      metricsRunning = true;
      log.push('metrics.start');
    },
    stop: () => {
      metricsRunning = false;
      log.push('metrics.stop');
    },
    isRunning: () => metricsRunning,
    dispose: () => log.push('metrics.dispose'),
  };
  const hall: DataHallHandle = {
    group: {} as unknown as DataHallHandle['group'],
    open: () => {},
    close: () => {},
    prev: () => {},
    next: () => {},
    isActive: () => false,
    current: () => null,
    setData: (rows) => {
      hallPushes.push(rows);
    },
    handleKey: () => false,
    relabel: () => {},
    faceOf: () => null,
    dispose: () => log.push('hall.dispose'),
  };
  const overview: HallOverviewHandle = {
    halls: new Map(),
    refresh: () => Promise.resolve(),
    start: () => {
      overviewRunning = true;
      log.push('overview.start');
    },
    stop: () => {
      overviewRunning = false;
      log.push('overview.stop');
    },
    isRunning: () => overviewRunning,
    dispose: () => log.push('overview.dispose'),
  };

  const halls = createCityHalls({
    scene: { add: (obj: unknown) => added.push(obj) } as never,
    camera: {} as never,
    domElement: {} as HTMLCanvasElement,
    getFollowPose: () => ({ position: {} as never, target: {} as never }),
    palaces: PALACES,
    mainHall: { nodeKey: 'main', name: '数枢殿', sub: '总控' },
    terrainHeight: () => 0,
    cityName: (nodeKey, fallback) => `${fallback}!${nodeKey}`,
    toast: (title, sub) => toasts.push([title, sub]),
    ct: (text) => `T:${text}`,
    getToken: () => 'token',
    getPermissions: () => [],
    setTimer: (fn, ms) => {
      timerMs = ms;
      const id = timerSeq++;
      timers.set(id, fn);
      return id;
    },
    clearTimer: (id) => {
      timers.delete(id);
      log.push(`clear:${id}`);
    },
    isVisible: () => visible,
    factories: {
      glyphs: (palaces, groundAt) => {
        expect(palaces).toBe(PALACES);
        expect(groundAt).toBeTypeOf('function');
        return glyphs;
      },
      metrics: (palaces, options) => {
        expect(palaces).toBe(PALACES);
        metricsOptions = options;
        return metricsHandle;
      },
      dataHall: (options) => {
        dataHallBuilds++;
        dataHallOptions = options;
        return hall;
      },
      hallOverview: (options) => {
        overviewOptions = options;
        return overview;
      },
    },
  });

  return {
    halls,
    log,
    added,
    glyphUpdates,
    hallPushes,
    toasts,
    timers,
    cards,
    setVisible: (v: boolean) => {
      visible = v;
    },
    timerMs: () => timerMs,
    refreshes: () => refreshes,
    metricsOptions: () => metricsOptions,
    dataHallOptions: () => dataHallOptions,
    dataHallBuilds: () => dataHallBuilds,
    overviewOptions: () => overviewOptions,
  };
}

describe('city-halls 接线', () => {
  it('创建不建厅：快照先攒着，首次开厅才重放给数据厅（殿名走注入的翻译）', () => {
    const c = card({ nodeKey: 'a', metrics: [{ label: '订单', value: '1', tone: 'warn' }] });
    const h = harness([c]);

    expect(h.added).toEqual([h.halls.glyphs.group]);
    expect(h.glyphUpdates).toHaveLength(1);
    expect(h.glyphUpdates[0]).toBe(h.cards);
    /* 懒建：建城那一刻一张面板都没画，那份快照只在重放队列里躺着 */
    expect(h.hallPushes).toHaveLength(0);
    expect(h.halls.hallLazy()).toMatchObject({ built: false, pending: 1 });

    h.halls.dataHall.open(0);
    expect(h.halls.hallLazy()).toMatchObject({ built: true, pending: 0 });
    expect(h.hallPushes).toHaveLength(1);
    expect(h.hallPushes[0]).toEqual([
      {
        nodeKey: 'a',
        name: '甲殿!a',
        sub: '甲',
        state: 'live',
        tone: 'warn',
        metrics: c.metrics,
        note: '',
        updatedAt: 0,
      },
    ]);
  });

  it('没有指标时 tone 跟状态兜底，metrics 更新会重画牌坊并同步数据厅', () => {
    const h = harness([card({ nodeKey: 'a' })]);
    h.halls.dataHall.open(0); // 先建厅：未建时 setData 只进重放队列，测不到同步
    const onChange = h.metricsOptions()?.onChange;
    expect(onChange).toBeTypeOf('function');

    const cases: Array<[GlyphCard['state'], string]> = [
      ['unreachable', 'bad'],
      ['stale', 'warn'],
      ['denied', 'warn'],
      ['live', 'flat'],
    ];
    for (const [state, tone] of cases) {
      h.cards.set('a', card({ nodeKey: 'a', state }));
      onChange?.(h.cards);
      expect(h.hallPushes.at(-1)?.[0].tone).toBe(tone);
    }
    expect(h.glyphUpdates).toHaveLength(1 + cases.length);
  });

  it('契约概览有数才覆盖同 key 行；独有殿补进行；没数回落 metrics', () => {
    const h = harness([card({ nodeKey: 'a', metrics: [{ label: '订单', value: '1' }] })]);
    h.halls.dataHall.open(0);
    const onChange = h.overviewOptions()?.onChange;
    expect(onChange).toBeTypeOf('function');

    onChange?.(new Map([['a', row('a', [{ label: '营收', value: '9' }])], ['b', row('b', [{ label: '营收', value: '8' }])]]));
    const merged = h.hallPushes.at(-1) ?? [];
    expect(merged.map((r) => r.nodeKey)).toEqual(['a', 'b']);
    expect(merged[0].name).toBe('契约-a');
    expect(h.halls.overviewKeys()).toEqual(['a', 'b']);

    // 概览这次没数：同 key 必须回落 metrics（订单），而不是留下空壳
    onChange?.(new Map([['a', row('a', [])]]));
    const fallback = h.hallPushes.at(-1) ?? [];
    expect(fallback[0].metrics).toEqual([{ label: '订单', value: '1' }]);
    expect(fallback[0].name).toBe('甲殿!a');
  });

  it('进厅停城池采集并起 30s 刷新（不可见跳过），出厅原路恢复', () => {
    const h = harness([card({ nodeKey: 'a' })]);
    h.halls.dataHall.open(0); // 建厅的那次调用顺带把 options 交出来
    const engaged = h.dataHallOptions()?.onEngagedChange;
    expect(engaged).toBeTypeOf('function');

    engaged?.('a');
    expect(h.log).toContain('metrics.stop');
    expect(h.log).toContain('overview.start');
    expect(h.refreshes()).toBe(1);
    expect(h.timers.size).toBe(1);
    expect(h.timerMs()).toBe(30_000);
    expect(h.halls.hallRefreshing()).toBe(true);
    expect(h.toasts.at(-1)).toEqual([
      '甲殿!a · T:数据厅',
      'T:← → 切厅 · Esc 出厅 · 30s 自动刷新',
    ]);

    const tick = [...h.timers.values()][0];
    h.setVisible(false);
    tick();
    expect(h.refreshes()).toBe(1);
    h.setVisible(true);
    tick();
    expect(h.refreshes()).toBe(2);

    engaged?.(null);
    expect(h.log).toEqual(
      expect.arrayContaining(['overview.stop', 'metrics.start', 'clear:1']),
    );
    expect(h.timers.size).toBe(0);
    expect(h.halls.hallRefreshing()).toBe(false);
    expect(h.toasts).toHaveLength(1);
  });

  it('dispose 收掉定时器与四个句柄', () => {
    const h = harness([card({ nodeKey: 'a' })]);
    h.halls.dataHall.open(0);
    h.dataHallOptions()?.onEngagedChange?.('a');
    expect(h.timers.size).toBe(1);

    h.halls.dispose();
    expect(h.log).toContain('clear:1');
    expect(h.timers.size).toBe(0);
    expect(h.halls.hallRefreshing()).toBe(false);
    for (const name of [
      'hall.dispose',
      'metrics.dispose',
      'overview.dispose',
      'glyphs.dispose',
    ]) {
      expect(h.log).toContain(name);
    }
  });
});

describe('数据厅懒建', () => {
  const rowOf = (nodeKey: string, value: string): HallData => ({
    nodeKey,
    name: nodeKey,
    sub: nodeKey,
    state: 'live',
    tone: 'flat',
    metrics: [{ label: '订单', value }],
    note: '',
    updatedAt: 0,
  });

  it('未建时除了 open 全是安全空操作：不抛、不建、不回假真值', () => {
    const h = harness([card({ nodeKey: 'a' })]);
    expect(h.dataHallBuilds()).toBe(0);

    expect(h.halls.dataHall.close()).toBeUndefined();
    expect(h.halls.dataHall.prev()).toBeUndefined();
    expect(h.halls.dataHall.next()).toBeUndefined();
    expect(h.halls.dataHall.relabel()).toBeUndefined();
    expect(h.halls.dataHall.isActive()).toBe(false);
    expect(h.halls.dataHall.current()).toBeNull();
    expect(h.halls.dataHall.handleKey('KeyE')).toBe(false);
    expect(h.halls.dataHall.faceOf('kpi', 0)).toBeNull();
    expect(h.dataHallBuilds()).toBe(0);
  });

  it('只建一次：重复 open / 读 group 都不会重建', () => {
    const h = harness([card({ nodeKey: 'a' })]);
    h.halls.dataHall.open(0);
    h.halls.dataHall.open(1);
    void h.halls.dataHall.group;
    expect(h.dataHallBuilds()).toBe(1);
  });

  it('读 group 会建厅（场景里本没有这个组，要它就是要用厅）', () => {
    const h = harness([card({ nodeKey: 'a' })]);
    expect(h.dataHallBuilds()).toBe(0);
    void h.halls.dataHall.group;
    expect(h.dataHallBuilds()).toBe(1);
    expect(h.halls.hallLazy().built).toBe(true);
  });

  it('重放有上限：逛很久才进厅时只重放最近 8 份，但折线仍有多点', () => {
    const h = harness([card({ nodeKey: 'a' })]);
    for (let i = 0; i < 12; i++) {
      h.cards.set('a', card({ nodeKey: 'a' }));
      h.metricsOptions()?.onChange?.(h.cards);
    }
    expect(h.halls.hallLazy()).toMatchObject({ built: false, pending: 8 });
    h.halls.dataHall.open(0);
    expect(h.hallPushes).toHaveLength(8);
    expect(h.halls.hallLazy()).toMatchObject({ built: true, pending: 0 });
  });

  it('dispose 之后再 open 会重新建（句柄不留在半死状态）', () => {
    const h = harness([card({ nodeKey: 'a' })]);
    h.halls.dataHall.setData([rowOf('a', '1')]);
    h.halls.dataHall.open(0);
    expect(h.dataHallBuilds()).toBe(1);
    h.halls.dispose();
    h.halls.dataHall.open(0);
    expect(h.dataHallBuilds()).toBe(2);
  });
});
