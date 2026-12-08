/**
 * 数据厅与牌坊调试探针（P5.2 第四十片）。
 *
 * <p>用例钉三件事：名字与数量不能变（裁决厅/牌坊的脚本按名调用）、厅动作的副作用落在
 * 该落的对象上、**演示数据只喂数据厅且单位跟语言走**（英文界面写「13.6万」会被截图评审
 * 一眼看出没收口）。</p>
 */
import { describe, expect, it } from 'vitest';
import { installHallProbes } from './city-debug-halls';
import type { DataHallHandle, HallData } from './datahall';
import type { GlyphCard } from './metrics';

const PROBE_NAMES = [
  '__bwwDataHall',
  '__bwwHallOpen',
  '__bwwHallClose',
  '__bwwHallNext',
  '__bwwHallPrev',
  '__bwwHallFace',
  '__bwwHallMock',
  '__bwwGlyphs',
  '__bwwGlyphFace',
];

function card(nodeKey: string, note = '刷新于 10:24'): GlyphCard {
  return {
    nodeKey,
    state: 'live',
    note,
    updatedAt: 1,
    metrics: [{ label: '营收', value: '12.4万', tone: 'good' }],
  };
}

function harness() {
  const calls: string[] = [];
  const cards = new Map<string, GlyphCard>([
    ['hubu', card('hubu')],
    ['shuzhu', card('shuzhu', '无此殿凭据')],
    ['shumi', card('shumi')],
  ]);

  const hallData: HallData[][] = [];
  const dataHall = {
    open: (index?: number) => {
      calls.push(`open:${index ?? '-'}`);
    },
    close: () => {
      calls.push('close');
    },
    next: () => {
      calls.push('next');
    },
    prev: () => {
      calls.push('prev');
    },
    isActive: () => true,
    current: () => ({ index: 0, nodeKey: 'hubu', name: '户部', sub: '钱粮' }),
    setData: (hall: HallData[]) => {
      hallData.push(hall);
    },
    faceOf: (kind: string, index?: number) => `png:${kind}:${index ?? 0}`,
  } as unknown as DataHallHandle;

  let overviewRunning = true;
  let language = 'zh-CN';
  let hallBuilt = true;

  const target: Record<string, unknown> = { keepMe: true };
  const names = installHallProbes(target, {
    dataHall: () => dataHall,
    metrics: { cards, isRunning: () => true },
    halls: {
      hallRefreshing: () => false,
      overviewKeys: () => ['hubu', 'shumi'],
      hallLazy: () => ({ built: hallBuilt, ms: 12, pending: 0 }),
    },
    hallOverview: () => ({ isRunning: () => overviewRunning }),
    overviewNodes: 3,
    cameraY: () => 6.24,
    glyphs: { faceOf: (key) => `face:${key}` },
    palaceName: (key) => `殿:${key}`,
    palaces: [{ nodeKey: 'hubu', sub: '钱粮' }],
    uiLanguage: () => language,
    now: () => 1_700_000_000_000,
  });

  return {
    target: target as Record<string, (...args: unknown[]) => unknown>,
    names,
    calls,
    cards,
    get hallData() {
      return hallData;
    },
    setHallBuilt: (v: boolean) => {
      hallBuilt = v;
    },
    setOverviewRunning: (value: boolean) => {
      overviewRunning = value;
    },
    setLanguage: (value: string) => {
      language = value;
    },
  };
}

describe('数据厅探针安装', () => {
  it('挂齐九支探针，名字不变，且不动目标上已有的键', () => {
    const h = harness();
    expect(h.names).toEqual(PROBE_NAMES);
    for (const name of PROBE_NAMES) {
      expect(typeof h.target[name]).toBe('function');
    }
    expect(h.target.keepMe).toBe(true);
  });

  it('厅状态读出厅数、刷新中、契约概览与相机高度', () => {
    const h = harness();
    expect(h.target.__bwwDataHall()).toEqual({
      active: true,
      current: { index: 0, nodeKey: 'hubu', name: '户部', sub: '钱粮' },
      hallCount: 3,
      refreshing: true,
      hallRefresh: false,
      cameraY: 6.2,
      overviewNodes: 3,
      overviewRunning: true,
      overviewHalls: ['hubu', 'shumi'],
      hallBuilt: true,
      hallBuildMs: 12,
      hallPending: 0,
    });
    h.setOverviewRunning(false);
    expect((h.target.__bwwDataHall() as { overviewRunning: boolean }).overviewRunning).toBe(false);
    /* 懒建要被看见：三层读数一起进回执，e2e 才能断言"没进厅就没建" */
    h.setHallBuilt(false);
    const lazy = h.target.__bwwDataHall() as { hallBuilt: boolean; hallPending: number };
    expect(lazy.hallBuilt).toBe(false);
    expect(lazy.hallPending).toBe(0);
  });
});

describe('厅动作', () => {
  it('open 不带下标时开第一个厅，带下标时原样传下去', () => {
    const h = harness();
    h.target.__bwwHallOpen();
    h.target.__bwwHallOpen(2);
    expect(h.calls).toEqual(['open:0', 'open:2']);
  });

  it('close / next / prev / face 全部转发到厅句柄', () => {
    const h = harness();
    h.target.__bwwHallClose();
    h.target.__bwwHallNext();
    h.target.__bwwHallPrev();
    expect(h.target.__bwwHallFace('kpi')).toBe('png:kpi:0');
    expect(h.target.__bwwHallFace('kpi', 3)).toBe('png:kpi:3');
    expect(h.calls).toEqual(['close', 'next', 'prev']);
  });
});

describe('__bwwHallMock', () => {
  it('连喂五次，每次覆盖全部殿，主指标递增（让折线有五个采样点）', () => {
    const h = harness();
    h.target.__bwwHallMock();
    expect(h.hallData).toHaveLength(5);
    /* 每次喂的厅数与采集器里的牌数一致，不多不少 */
    expect(h.hallData[0].map((hall) => hall.nodeKey)).toEqual(['hubu', 'shuzhu', 'shumi']);
    expect(h.hallData[0][0].metrics[0].value).toBe('12.4万');
    expect(h.hallData[4][0].metrics[0].value).toBe('13.6万');
    /* 时间戳走注入的时钟，不是现场取的 Date.now() */
    expect(h.hallData[4][0].updatedAt).toBe(1_700_000_000_000);
    expect(h.hallData[4][0].note).toBe('演示数据');
  });

  it('演示值单位跟界面语言走（英文界面不能出现「万」）', () => {
    const h = harness();
    h.setLanguage('en-US');
    h.target.__bwwHallMock();
    const revenue = h.hallData[0][0].metrics[0].value;
    expect(revenue.endsWith('K')).toBe(true);
    expect(revenue.includes('万')).toBe(false);
  });
});

describe('牌坊', () => {
  it('状态按采集器里的牌逐块报出（含降级说明）', () => {
    const h = harness();
    expect(h.target.__bwwGlyphs()).toEqual([
      { nodeKey: 'hubu', state: 'live', note: '刷新于 10:24', metrics: ['营收=12.4万'] },
      { nodeKey: 'shuzhu', state: 'live', note: '无此殿凭据', metrics: ['营收=12.4万'] },
      { nodeKey: 'shumi', state: 'live', note: '刷新于 10:24', metrics: ['营收=12.4万'] },
    ]);
  });

  it('牌面位图按 nodeKey 导出', () => {
    const h = harness();
    expect(h.target.__bwwGlyphFace('hubu')).toBe('face:hubu');
  });
});
