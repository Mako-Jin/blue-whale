/**
 * 殿前牌坊 / 数据厅 / 契约概览与刷新调度（P5.2 第三十三片）。
 *
 * <p>这四处原先连成一串写在 `city.ts` 的闭包里，拆开后仍然必须放在同一个模块——
 * 它们共享同一套「什么时候刷、刷哪一套」的口径：</p>
 *
 * <ul>
 *   <li>城中每 60 秒采集一次城情（`metrics`），牌坊与数据厅吃同一份 `GlyphCard`；</li>
 *   <li>进厅后城池采集必须停掉，改由本模块每 30 秒刷一次，否则 8 路接口被刷两遍；</li>
 *   <li>出厅恢复城情采集，契约概览（`hallOverview`）只在厅里轮询；</li>
 *   <li>契约概览有数才覆盖同 key 的 metrics 行；没数就回落，不能把厅变成空壳。</li>
 * </ul>
 *
 * <p>定时器与「页面是否可见」都走注入：单测在 node 环境里能直接拨表，
 * 不需要 jsdom。场景 / 相机 / 画布同样注入，本模块不碰 DOM。</p>
 */
import type * as THREE from 'three';
import { createGlyphs, type GlyphsHandle } from './glyphs';
import {
  createWorldMetrics,
  type GlyphCard,
  type GlyphTone,
  type WorldMetricsHandle,
  type WorldMetricsOptions,
} from './metrics';
import {
  createDataHall,
  type DataHallHandle,
  type DataHallOptions,
  type HallData,
} from './datahall';
import { createHallOverview, type HallOverviewHandle, type HallOverviewOptions } from './halls';
import type { PalaceSpec } from './layout';

export interface CityHallsDeps {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  /** 数据厅点击检测用的画布 */
  domElement: HTMLCanvasElement;
  /** 出厅时相机要回到的跟随位姿 */
  getFollowPose: () => { position: THREE.Vector3; target: THREE.Vector3 };
  palaces: PalaceSpec[];
  mainHall: { nodeKey: string; name: string; sub: string };
  terrainHeight: (x: number, z: number) => number;
  /** 殿名翻译（nodeKey → 当前语言殿名） */
  cityName: (nodeKey: string, fallback: string) => string;
  /** 进出厅提示 */
  toast: (title: string, sub: string) => void;
  /** 词条翻译（提示文案用） */
  ct: (text: string) => string;
  getToken: () => string | null;
  getPermissions?: () => string[] | null;
  /** 定时器；单测可注入假表 */
  setTimer?: (fn: () => void, ms: number) => number;
  clearTimer?: (id: number) => void;
  /** 页面是否可见；不可见时跳过本轮刷新 */
  isVisible?: () => boolean;
  /** 建模块工厂，单测可替换 */
  factories?: {
    glyphs?: (palaces: PalaceSpec[], groundAt: (x: number, z: number) => number) => GlyphsHandle;
    metrics?: (palaces: PalaceSpec[], options: WorldMetricsOptions) => WorldMetricsHandle;
    dataHall?: (options: DataHallOptions) => DataHallHandle;
    hallOverview?: (options: HallOverviewOptions) => HallOverviewHandle | null;
  };
}

export interface CityHallsHandle {
  glyphs: GlyphsHandle;
  metrics: WorldMetricsHandle;
  dataHall: DataHallHandle;
  /** 一个殿都没接契约时为空 */
  hallOverview: HallOverviewHandle | null;
  /** nodeKey → 当前语言殿名（演示数据等下游复用） */
  palaceName: (nodeKey: string) => string;
  /** 当前厅数据投影（契约概览已合并） */
  hallData: () => HallData[];
  /** 30 秒厅刷新是否在跑 */
  hallRefreshing: () => boolean;
  /** 数据厅懒建状态：建了没 / 建一次多久 / 还攒着几份数据（e2e 与预算诊断用） */
  hallLazy: () => LazyHallStats;
  /** 契约概览已采集到的 nodeKey */
  overviewKeys: () => string[];
  dispose: () => void;
}

/** 厅刷新间隔：进厅后城池那套 60 秒定时器必须让位，同一批接口不能刷两遍 */
const HALL_REFRESH_MS = 30_000;

/**
 * 未建厅时最多攒几份数据（P5.3 第八片）。
 *
 * <p>为什么不是"只留最后一份"：`setData` 不只是刷数值，它还在内部累积折线的时间序列
 * （`history`，上限 24 点）。只留最后一份等于把折线压成单点，进厅看到的曲线是平的。
 * 为什么又要有上限：玩家可能逛半小时才进厅，攒下三十几份数据，建厅时要重放三十几次
 * 全量重绘，纯属自找卡顿。8 份已经够折线有形状，也与 `__bwwHallMock` 连喂 5 次的口径相容。</p>
 */
const HALL_REPLAY_LIMIT = 8;

export interface LazyHallStats {
  /** 是否已经真的建出来了 */
  built: boolean;
  /** 建一次花了多少毫秒（同步建，会计入进厅那一刻的掉帧） */
  ms: number;
  /** 攒着还没重放的份数（建好之后恒为 0） */
  pending: number;
}
/**
 * 数据厅懒建包装。
 *
 * <p>数据厅是「驻留在 y=400、`visible=false` 的自包含厅堂」，建它要画 7 张 Canvas 面板
 * （每张都是一次 2D 绘制 + 一次上传）并造几十个 box——**玩家不按 E 就永远看不到**。
 * 每天城主进来头一件事也不是看数据厅，所以这部分建模时间与 4.46MB 纹理本来就不该
 * 花在首屏上（`interactiveMs` 的目标线是 3,000ms）。</p>
 *
 * <p>三条口径别破：</p>
 * <ol>
 *   <li>`setData` **不触发**构建——它是 60 秒一次的定时刷新，若它一建厅，懒建就白做了；</li>
 *   <li>除 `open()` 外的操作在未建时都是**安全的空操作**，调用方不必先问"建了没"；</li>
 *   <li>`group` 是 getter：真读它才建厅。数据厅自己 `scene.add(group)`，所以场景里
 *       不会出现"占位空组"这种东西，未建时场景里干脆没有这个组。</li>
 * </ol>
 */
function createLazyDataHall(
  build: (options: DataHallOptions) => DataHallHandle,
  options: DataHallOptions,
): { handle: DataHallHandle; stats: () => LazyHallStats } {
  let inner: DataHallHandle | null = null;
  let buildMs = 0;
  const replay: HallData[][] = [];

  const ensure = (): DataHallHandle => {
    if (inner) return inner;
    const started = performance.now();
    inner = build(options);
    buildMs = performance.now() - started;
    // 攒下的数据按序重放：折线的历史采样点是靠"被喂了几次"攒出来的，少喂就没走势
    for (const rows of replay) inner.setData(rows);
    replay.length = 0;
    return inner;
  };

  const handle: DataHallHandle = {
    get group() {
      return ensure().group;
    },
    open: (index) => ensure().open(index),
    close: () => inner?.close(),
    prev: () => inner?.prev(),
    next: () => inner?.next(),
    isActive: () => inner?.isActive() ?? false,
    current: () => inner?.current() ?? null,
    setData: (rows) => {
      if (inner) {
        inner.setData(rows);
        return;
      }
      replay.push(rows);
      if (replay.length > HALL_REPLAY_LIMIT) replay.shift();
    },
    handleKey: (code) => inner?.handleKey(code) ?? false,
    relabel: () => inner?.relabel(),
    faceOf: (kind, index) => inner?.faceOf(kind, index) ?? null,
    dispose: () => {
      inner?.dispose();
      inner = null;
      replay.length = 0;
    },
  };

  return {
    handle,
    stats: () => ({ built: inner !== null, ms: Math.round(buildMs), pending: replay.length }),
  };
}

export function createCityHalls(deps: CityHallsDeps): CityHallsHandle {
  const buildGlyphs = deps.factories?.glyphs ?? createGlyphs;
  const buildMetrics = deps.factories?.metrics ?? createWorldMetrics;
  const buildDataHall = deps.factories?.dataHall ?? createDataHall;
  const buildOverview = deps.factories?.hallOverview ?? createHallOverview;
  const setTimer = deps.setTimer ?? ((fn, ms) => window.setInterval(fn, ms));
  const clearTimer = deps.clearTimer ?? ((id) => window.clearInterval(id));
  const isVisible = deps.isVisible ?? (() => document.visibilityState === 'visible');
  const { palaces } = deps;

  /* ---- 殿前牌坊：八殿各挂一块，写该殿所辖系统的实况 ---- */
  const glyphs = buildGlyphs(palaces, deps.terrainHeight);
  deps.scene.add(glyphs.group);

  /* ---- 数据厅（S3）：只读数据走 WebGL 层，数据全部来自上面这套 metrics 采集 ----
     把 GlyphCard 映射成厅配置。tone 取该牌所有指标里最"严重"的一档（bad>warn>good>flat），
     没有指标时跟状态走——这样厅名匾下的状态灯与该殿牌坊永远同色。 */
  let dataHall: DataHallHandle | null = null;
  const hallTone = (card: GlyphCard): GlyphTone => {
    const order = { flat: 0, good: 1, warn: 2, bad: 3 };
    let tone: GlyphTone = 'flat';
    for (const m of card.metrics) {
      if (order[m.tone ?? 'flat'] > order[tone]) tone = m.tone ?? 'flat';
    }
    if (card.metrics.length === 0) {
      if (card.state === 'unreachable') tone = 'bad';
      else if (card.state === 'stale' || card.state === 'denied') tone = 'warn';
    }
    return tone;
  };
  const palaceName = (nodeKey: string) => {
    const palace = palaces.find((p) => p.nodeKey === nodeKey);
    return deps.cityName(nodeKey, palace?.name ?? nodeKey);
  };
  /* 契约概览（S4）覆盖：只替换登记在 OVERVIEW_HALLS 里的殿，其余仍是 S3 的 metrics 口径。
     概览没数时不覆盖——回落 metrics，而不是把厅变成空壳（宁可显示旧口径的真数）。 */
  const overviewHallData = new Map<string, HallData>();
  const mapHallData = (): HallData[] => {
    const rows = [...metrics.cards.values()].map((card) => {
      const row = {
        nodeKey: card.nodeKey,
        name: palaceName(card.nodeKey),
        sub: palaces.find((p) => p.nodeKey === card.nodeKey)?.sub ?? card.nodeKey,
        state: card.state,
        tone: hallTone(card),
        metrics: card.metrics,
        note: card.note,
        updatedAt: card.updatedAt,
      };
      const overview = overviewHallData.get(card.nodeKey);
      return overview && overview.metrics.length > 0 ? overview : row;
    });
    // 已接入契约但 metrics 里没有对应探针的殿：补进去，否则那座厅永远打不开
    const known = new Set(rows.map((row) => row.nodeKey));
    overviewHallData.forEach((hall, nodeKey) => {
      if (!known.has(nodeKey) && hall.metrics.length > 0) {
        rows.push(hall);
      }
    });
    return rows;
  };

  /** 进出厅的操作提示：用现成 toast，不新增 DOM（守住 bww-* 契约） */
  const renderHallHint = (nodeKey: string | null) => {
    if (nodeKey === null) return;
    const hallName = palaceName(nodeKey);
    deps.toast(`${hallName} · ${deps.ct('数据厅')}`, deps.ct('← → 切厅 · Esc 出厅 · 30s 自动刷新'));
  };

  const metrics = buildMetrics(palaces, {
    // 与问话共用同一套令牌/权限来源；debug 注入的令牌也让牌坊受益
    getToken: deps.getToken,
    getPermissions: deps.getPermissions,
    onChange: (cards) => {
      glyphs.update(cards);
      // 厅开着时同步它的数据；没开也喂，省得进厅那一刻才第一次画
      dataHall?.setData(mapHallData());
    },
  });
  // 先把"问询中/上次 xx:xx"的初始态画上去：牌子一开始就该是块牌子，而不是空白木板
  glyphs.update(metrics.cards);

  /* 数据厅刷新调度（T3.6）：进厅停掉城池那套 60s 定时器，改由这里 30s 刷一次；
     离厅恢复城池采集。两套定时器不能同时跑，否则 8 路接口被刷两遍。 */
  let hallRefreshTimer: number | null = null;
  const stopHallRefresh = () => {
    if (hallRefreshTimer !== null) {
      clearTimer(hallRefreshTimer);
      hallRefreshTimer = null;
    }
  };
  const startHallRefresh = () => {
    stopHallRefresh();
    void metrics.refresh();
    hallRefreshTimer = setTimer(() => {
      if (!isVisible()) return;
      void metrics.refresh();
    }, HALL_REFRESH_MS);
  };
  const onHallEngaged = (nodeKey: string | null) => {
    if (nodeKey === null) {
      stopHallRefresh();
      hallOverview?.stop(); // 出厅：契约概览不再轮询（它的数据只在厅里用）
      metrics.start(); // 回城恢复 60s 城情采集
    } else {
      metrics.stop(); // 进厅：城池采集让位
      hallOverview?.start(); // 进厅：契约概览接管已接入的殿
      startHallRefresh();
    }
    renderHallHint(nodeKey);
  };

  /* 懒建（P5.3 第八片）：这里只拿一个代理，真正的厅等第一次 `open()` 才建。
     首屏因此少画 7 张面板、少上传 4.46MB 纹理，`bww-datahall` 也不在场景里。
     `setData` 只进重放队列，不会把懒建变成"定时刷新顺手建厅"。 */
  const lazyHall = createLazyDataHall(buildDataHall, {
    scene: deps.scene,
    camera: deps.camera,
    domElement: deps.domElement,
    getFollowPose: deps.getFollowPose,
    onEngagedChange: onHallEngaged,
  });
  const hall = lazyHall.handle;
  dataHall = hall;
  hall.setData(mapHallData());

  /* 契约概览采集（S4）：与城池采集共用令牌/权限来源，只覆盖已接入的殿。
     进出厅时与 metrics 交替启停，避免同一批数字被刷两遍。 */
  const hallOverview = buildOverview({
    palaces,
    mainHall: deps.mainHall,
    getToken: deps.getToken,
    getPermissions: deps.getPermissions,
    onChange: (halls) => {
      halls.forEach((h, nodeKey) => overviewHallData.set(nodeKey, h));
      dataHall?.setData(mapHallData());
    },
  });

  return {
    glyphs,
    metrics,
    dataHall: hall,
    hallOverview,
    palaceName,
    hallData: mapHallData,
    hallRefreshing: () => hallRefreshTimer !== null,
    hallLazy: lazyHall.stats,
    overviewKeys: () => [...overviewHallData.keys()],
    dispose() {
      stopHallRefresh();
      hall.dispose();
      metrics.dispose();
      hallOverview?.dispose();
      glyphs.dispose();
    },
  };
}
