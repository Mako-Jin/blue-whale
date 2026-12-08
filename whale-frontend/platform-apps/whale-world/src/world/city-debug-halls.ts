/**
 * 数据厅与牌坊调试探针（P5.2 第四十片，自 `city.ts` 抽出，纳入类型检查）。
 *
 * <p>九支探针分两半：</p>
 * <ul>
 *   <li><b>数据厅</b>（`__bwwDataHall` / `Open` / `Close` / `Next` / `Prev` / `Face` / `Mock`）：
 *       厅是「墙上一排纹理卡」的展陈，e2e 与截图评审靠它们读厅状态、切厅、导出卡面位图。
 *       `__bwwHallMock` 专门解决"无后端时图表全是『无可比数据』、评审看不到真出图"——
 *       它连喂五份确定数据，让折线积累五个采样点；</li>
 *   <li><b>牌坊</b>（`__bwwGlyphs` / `GlyphFace`）：牌面烤进纹理，远处读不清时只能导出位图看。
 *       状态探针回答"哪个殿拿到了真数、哪个殿降级了"。</li>
 * </ul>
 *
 * <p>两条口径必须留住：<b>演示数据只在 `?debug=1` 下存在</b>，且**只喂数据厅**，不碰牌坊
 * 与正常路径；演示值的单位跟界面语言走（英文界面写 `13.6万` 会显得没收口）。</p>
 *
 * <p><b>不改口径</b>：函数名、参数、返回字段与搬出前逐字一致。</p>
 */

import type { DataHallHandle, HallData } from './datahall';
import type { GlyphCard } from './metrics';
import type { ProbeTarget } from './city-debug-render';

export interface HallProbeDeps {
  /** 数据厅句柄（进厅时才建好，所以要 getter） */
  dataHall: () => DataHallHandle | null;
  /** 城情采集器：牌坊与数据厅共用同一批卡 */
  metrics: { cards: Map<string, GlyphCard>; isRunning: () => boolean };
  /** 厅刷新与契约概览的调度器 */
  halls: {
    hallRefreshing: () => boolean;
    overviewKeys: () => string[];
    /** 数据厅懒建状态（P5.3 第八片）：e2e 要断言"没进厅就没建" */
    hallLazy: () => { built: boolean; ms: number; pending: number };
  };
  /** 契约概览采集器（未接入时为 null） */
  hallOverview: () => { isRunning: () => boolean } | null;
  /** 契约概览接了几个节点（e2e 断言"离厅即停"要知道基数） */
  overviewNodes: number;
  /** 相机高度：进厅时相机会 snap 到厅内机位，脚本据此判断"真的进去了" */
  cameraY: () => number;
  glyphs: { faceOf: (nodeKey: string) => string | null };
  palaceName: (nodeKey: string) => string;
  palaces: readonly { nodeKey: string; sub?: string }[];
  /** 当前界面语言：演示值的单位要跟着走 */
  uiLanguage: () => string;
  /** 演示数据的时间戳（单测里给确定值，免得快照飘） */
  now: () => number;
}

/** 演示数据连喂几次：五份才能让折线积累五个采样点，少了看不出走势 */
const MOCK_FEEDS = 5;
/** 演示营收的起点与每厅/每次递增量（只为让曲线有形状，不是业务口径） */
const MOCK_REVENUE_BASE = 12.4;
const MOCK_REVENUE_PER_HALL = 0.7;
const MOCK_REVENUE_PER_FEED = 0.3;

export function installHallProbes(target: ProbeTarget, deps: HallProbeDeps): string[] {
  const probes: Record<string, unknown> = {
    /* 数据厅状态（S3）：读厅状态 / 开关 / 切厅 / 导出卡面位图（e2e 与截图评审用） */
    __bwwDataHall: () => {
      const dataHall = deps.dataHall();
      const lazy = deps.halls.hallLazy();
      return {
        active: Boolean(dataHall?.isActive()),
        current: dataHall?.current() ?? null,
        hallCount: deps.metrics.cards.size,
        refreshing: deps.metrics.isRunning(),
        hallRefresh: deps.halls.hallRefreshing(),
        cameraY: Number(deps.cameraY().toFixed(1)),
        // S4 契约概览：接了哪些节点、采集器是否在跑（e2e 断言"离厅即停"）
        overviewNodes: deps.overviewNodes,
        overviewRunning: deps.hallOverview()?.isRunning() ?? false,
        overviewHalls: deps.halls.overviewKeys(),
        /* 懒建（P5.3 第八片）：`hallBuilt=false` 时场景里没有 `bww-datahall` 这个组，
           资产报表也因此读不到那几兆。`hallBuildMs` 是进厅那一刻付出的同步建造成本。 */
        hallBuilt: lazy.built,
        hallBuildMs: lazy.ms,
        hallPending: lazy.pending,
      };
    },
    __bwwHallOpen: (index?: number) => deps.dataHall()?.open(index ?? 0),
    __bwwHallClose: () => deps.dataHall()?.close(),
    __bwwHallNext: () => deps.dataHall()?.next(),
    __bwwHallPrev: () => deps.dataHall()?.prev(),
    __bwwHallFace: (kind: string, index?: number) => deps.dataHall()?.faceOf(kind, index) ?? null,
    /* 演示数据：无后端/无权限时图表全是"无可比数据"，评审看不到真出图。
       这里注入一份确定的假数据（只在 ?debug=1 下存在、只喂数据厅、不碰牌坊与正常路径），
       连喂 5 次让折线积累 5 个采样点，便于截图评审 KPI/曲线/柱/环在"有数"时的样子。 */
    __bwwHallMock: () => {
      const dataHall = deps.dataHall();
      const keys = [...deps.metrics.cards.keys()];
      // 连喂 5 次，每次微增主指标，让折线积累 5 个真实采样点
      for (let feed = 0; feed < MOCK_FEEDS; feed++) {
        const demo: HallData[] = [];
        for (let index = 0; index < keys.length; index++) {
          const key = keys[index];
          const revenue =
            MOCK_REVENUE_BASE + index * MOCK_REVENUE_PER_HALL + feed * MOCK_REVENUE_PER_FEED;
          demo.push({
            nodeKey: key,
            name: deps.palaceName(key),
            sub: deps.palaces.find((palace) => palace.nodeKey === key)?.sub ?? key,
            state: 'live',
            tone: index === 2 ? 'warn' : 'good',
            note: '演示数据',
            updatedAt: deps.now(),
            metrics: [
              // 演示值也按语言给单位：截图评审时「13.6万」会让英文界面显得没收口
              {
                label: '营收',
                value:
                  deps.uiLanguage() === 'en-US'
                    ? `${Math.round(revenue * 10)}K`
                    : `${revenue.toFixed(1)}万`,
                tone: 'good',
              },
              { label: '订单', value: `${2840 + index * 137}`, tone: 'flat' },
              { label: '预警', value: `${index % 3}`, tone: index % 3 > 0 ? 'warn' : 'good' },
              { label: '达成', value: `${(88 + index).toFixed(1)}%`, tone: 'good' },
            ],
          });
        }
        dataHall?.setData(demo);
      }
    },
    /* 牌坊状态：给 e2e 断言"哪个殿拿到了真数、哪个殿降级了" */
    __bwwGlyphs: () =>
      [...deps.metrics.cards.values()].map((card) => ({
        nodeKey: card.nodeKey,
        state: card.state,
        note: card.note,
        metrics: card.metrics.map((metric) => `${metric.label}=${metric.value}`),
      })),
    /* 导出牌面位图：牌立着但远处读不清时，直接看画出来的那张图 */
    __bwwGlyphFace: (nodeKey: string) => deps.glyphs.faceOf(nodeKey),
  };

  for (const [name, probe] of Object.entries(probes)) {
    target[name] = probe;
  }
  return Object.keys(probes);
}
