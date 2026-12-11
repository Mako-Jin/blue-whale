/**
 * 南郊农庄的整条链路（从 `city.ts` 整块搬出）。
 *
 * <p>为什么拆出来：农庄几何装配、服务端状态同步（SSE + 15 秒对账 + 旧存档一次性
 * 导入）、邻居参观、农事动作与院门木牌面板共用同一份可变状态（在线态 / 版本号 /
 * 参观快照），散在 3000 行的主场景里读不出边界，也把 `city.ts` 顶过了技术债行数门禁。
 * 搬出来后整块逻辑可以单独读、单独改。</p>
 *
 * <p>依赖一律从 `options` 注入（登录令牌、世界季候、本地存档、提示条、走近提示的
 * 农事槽位与委托回执），本模块不 import `city.ts`，避免循环依赖。行为与搬出前
 * 逐行一致：只是把闭包捕获改成了参数注入。</p>
 */

import * as THREE from 'three';
import { ct, ctf } from './city-terms';
import { createFarm, type Farm } from './farm';
import { allCrops, cropOf, cropForSeason } from './farm-crops';
import { FARM } from './farm-layout';
import {
  growthOf,
  harvestPlot,
  plantPlot,
  plotActionOf,
  waterPlot,
  type PlotState,
} from './farm-plots';
import {
  FARM_IMPORT_KEY,
  hasFarmProgress,
  loadFarm,
  recordHarvest,
  saveFarm,
  type FarmStore,
  type FarmStorage,
} from './farm-save';
import {
  FarmApiError,
  applyCropCatalog,
  fetchFarmNeighbors,
  fetchFarmState,
  fetchPlayerFarm,
  harvestPlotRemote,
  helpWaterNeighbor,
  importFarmState,
  plantCrop as plantCropRemote,
  stealFromNeighbor,
  streamFarmEvents,
  toFarmStore,
  toPlotStates,
  waterPlotRemote,
  type FarmImportPayload,
  type FarmServerPublicState,
  type FarmServerState,
} from './farm-api';
import { visitActionOf, visitHintOf } from './farm-visit';
import { mountFarmVisitPanel, type FarmVisitPanelHandle } from './farm-visit-panel';
import { plaqueTexture } from './textures';

/** 参观中的邻居农庄（null 表示在自家）；自己的存档始终独立保留 */
interface VisitState {
  playerId: number;
  season: number;
  version: number;
  plots: PlotState[];
}

export interface FarmControllerOptions {
  /** 场景：农庄几何（静态件 + 作物实例）挂这里 */
  scene: THREE.Scene;
  /** 祖先节点：院门木牌面板与参观横幅挂这里 */
  host: HTMLElement;
  /** 本地存档（农事进度 / 迁移标记）；隐私模式下为 null，玩法仍能玩一局 */
  storage: FarmStorage | null;
  /** 读登录令牌：null 表示游客或离线，全程走本地存档 */
  getToken: () => string | null;
  /** 世界季候（游客模式的播种口径，以及农庄起手苗情） */
  worldSeason: () => number;
  /** 玩家位置：木牌面板走远自动合上要用 */
  playerPos: () => { x: number; z: number };
  /** 走近提示条上的农事槽位：此刻瞄准的菜畦下标 */
  farmHintIndex: () => number | null;
  /** 农事事件推进委托链（播种 → 浇水 → 收获） */
  applyQuestFarm: (action: 'plant' | 'water' | 'harvest') => void;
  /** 提示条 */
  toast: (title: string, sub?: string) => void;
}

export interface FarmControllerHandle {
  /** 农庄几何句柄：碰撞块、匾额懒建与苗情刷新都从这里取 */
  farm: Farm;
  /** 院门木牌面板：按键开合与面板刷新在调用方 */
  panel: FarmVisitPanelHandle;
  /** 每帧推进：面板走远合上 + 每秒刷苗情 + 每 15 秒与服务端对账 */
  tick: (dt: number) => void;
  /** 拉取服务端农场（登录后起手一次，失败静默回落本地存档） */
  sync: (quiet: boolean) => Promise<void>;
  /** 回到前台补拉：自家农庄 + 参观中的邻居家 */
  refresh: () => void;
  /** 菜畦提示（提示条的 farmHint 槽） */
  hintOf: (index: number) => { title: string; action: string } | null;
  /** 农事 E：登录态走服务端权威，游客/离线走本地存档 */
  act: () => Promise<void>;
  /** 拆除：农庄几何 → SSE 中止 → 面板 */
  dispose: () => void;
}

/**
 * 农庄控制器。
 *
 * <p>状态（在线态 / 版本号 / 季候 / 参观快照 / 忙标 / SSE 中止器）全部收在这里，
 * 对外只暴露「按键要调的三下」（开合面板 / 农事 E / 提示文案）与逐帧 tick。</p>
 */
export function createFarmController(options: FarmControllerOptions): FarmControllerHandle {
  const { scene, host, storage, getToken, worldSeason, playerPos, farmHintIndex, applyQuestFarm } =
    options;
  const toast = options.toast;

  const farmStore: FarmStore = loadFarm(storage);
  /* 登录态下农场以服务端为权威；游客/离线继续走本地存档，功能不退化。 */
  let farmOnline = false;
  let farmVersion = 1;
  let farmSeason = worldSeason();
  let farmSyncBusy = false;
  let farmPollTicks = 0;
  let visit: VisitState | null = null;
  let visitSyncBusy = false;
  /** SSE 长连接中止器：登录态下同一时刻只保留一条 */
  let farmEventsAbort: AbortController | null = null;
  const farm = createFarm({
    sign: (name) =>
      new THREE.MeshBasicMaterial({
        map: plaqueTexture(name),
        toneMapped: false,
        side: THREE.DoubleSide,
      }),
  });
  scene.add(farm.group);
  farm.update(farmStore.plots, Date.now(), worldSeason());

  /** 当前生效季节：登录态用服务端季节，游客用世界季节 */
  function currentSeason(): number {
    return farmOnline ? farmSeason : worldSeason();
  }

  /** 把服务端状态套用到渲染与本地缓存（登录后服务端是唯一权威） */
  function applyServerFarm(state: FarmServerState): void {
    farmOnline = true;
    // 后端 Long 序列化为字符串，版本号显式转 number 后再参与请求
    farmVersion = Number(state.stateVersion);
    farmSeason = Number(state.season);
    applyCropCatalog(state.crops);
    const next = toFarmStore(state);
    farmStore.plots = next.plots;
    farmStore.granary = next.granary;
    farmStore.album = next.album;
    // 参观中自己的 SSE / 轮询照常推进版本与粮仓，但画面仍停留在邻居家，
    // 回家时再统一重绘（见 goHome）。
    if (!visit) farm.update(farmStore.plots, Date.now(), currentSeason());
    // 首次拿到服务端状态后建立 SSE；重连/失败由轮询兜底
    startFarmEvents();
  }

  /** 服务端农场是否仍是一张白纸（可接收本地旧存档） */
  function isServerPristine(state: FarmServerState): boolean {
    return (
      Number(state.stateVersion) === 1 &&
      state.plots.every((plot) => !plot.cropCode) &&
      Object.keys(state.granary ?? {}).length === 0 &&
      (state.album ?? []).length === 0
    );
  }

  /** 把本地 bww-farm 存档整理成一次性导入请求；没有进度返回 null */
  function legacyImportPayload(state: FarmServerState): FarmImportPayload | null {
    if (!hasFarmProgress(farmStore)) return null;
    const plots: FarmImportPayload['plots'] = [];
    for (let i = 0; i < farmStore.plots.length; i += 1) {
      const plot = farmStore.plots[i];
      if (!plot.cropId) continue;
      plots.push({
        index: i,
        cropCode: plot.cropId,
        plantedAt: plot.plantedAt || Date.now(),
        watered: plot.wateredAt != null,
      });
    }
    return {
      expectedVersion: Number(state.stateVersion),
      plots,
      granary: { ...farmStore.granary },
      album: [...farmStore.album],
    };
  }

  /**
   * 首次登录把本地农事进度一次性迁移到服务端。
   *
   * <p>只在服务端空白、本地有进度且未迁移过时触发；失败不写标记，下一轮轮询重试。
   * 服务端会忽略未知作物与非法下标，并把本地时间按服务端季节折算，避免改本地时钟催熟。</p>
   */
  async function maybeImportLegacy(
    token: string,
    state: FarmServerState,
    quiet: boolean,
  ): Promise<FarmServerState> {
    if (storage?.getItem(FARM_IMPORT_KEY)) return state;
    if (!isServerPristine(state)) {
      storage?.setItem(FARM_IMPORT_KEY, '1');
      return state;
    }
    const payload = legacyImportPayload(state);
    if (!payload) {
      storage?.setItem(FARM_IMPORT_KEY, '1');
      return state;
    }
    try {
      const imported = await importFarmState(token, payload);
      storage?.setItem(FARM_IMPORT_KEY, '1');
      if (!quiet) toast(ct('农庄已上云'), ct('本地农事进度已同步到服务端'));
      return imported;
    } catch {
      // 导入失败（网络或并发首登）时重拉一次，避免把空白状态当成权威
      try {
        return await fetchFarmState(token);
      } catch {
        return state;
      }
    }
  }

  /** 拉取服务端农场；无令牌或正在拉取时跳过，失败静默回退本地存档 */
  async function syncFarmFromServer(quiet: boolean): Promise<void> {
    const token = getToken();
    if (!token || farmSyncBusy) return;
    farmSyncBusy = true;
    try {
      const fetched = await fetchFarmState(token);
      const state = await maybeImportLegacy(token, fetched, quiet);
      applyServerFarm(state);
    } catch {
      if (!quiet) toast(ct('农庄'), ct('暂时连不上农庄服务，先按本地存档继续'));
    } finally {
      farmSyncBusy = false;
    }
  }

  /**
   * 建立农庄 SSE 长连接：事件版本领先时重拉最新状态。
   *
   * <p>断线（或后端未启用 SSE）3 秒后重连；15 秒轮询与聚焦补拉仍然保留，
   * 长连接只是把「别人改了农场」的感知延迟从最多 15 秒降到一次推送。</p>
   */
  function startFarmEvents(): void {
    if (farmEventsAbort) return;
    const token = getToken();
    if (!token) return;
    const controller = new AbortController();
    farmEventsAbort = controller;
    void (async () => {
      while (!controller.signal.aborted) {
        try {
          await streamFarmEvents(
            token,
            (version) => {
              if (version > farmVersion) void syncFarmFromServer(true);
            },
            controller.signal,
          );
        } catch {
          // 断线或服务端未开 SSE：交给退避重连，轮询继续兜底
        }
        if (controller.signal.aborted) break;
        await new Promise((resolve) => setTimeout(resolve, 3_000));
      }
      if (farmEventsAbort === controller) farmEventsAbort = null;
    })();
  }

  /** 参观状态套用到画面（围观数据只读，不回写自家存档） */
  function applyVisitState(state: FarmServerPublicState): void {
    visit = {
      playerId: Number(state.playerId),
      season: Number(state.season),
      version: Number(state.stateVersion),
      plots: toPlotStates(state.plots),
    };
    applyCropCatalog(state.crops);
    farm.update(visit.plots, Date.now(), visit.season);
    farmPanel.setVisiting(visit.playerId);
  }

  /** 重拉当前邻居的农庄（版本冲突 / 轮询 / 回到前台） */
  async function refreshVisit(playerId: number, quiet = true): Promise<void> {
    const token = getToken();
    if (!token || visitSyncBusy) return;
    visitSyncBusy = true;
    try {
      const state = await fetchPlayerFarm(token, playerId);
      if (visit && visit.playerId === playerId) applyVisitState(state);
    } catch {
      if (!quiet) toast(ct('参观的农庄'), ct('暂时连不上，稍后再试'));
    } finally {
      visitSyncBusy = false;
    }
  }

  /** 进入邻居农庄参观；无登录态时不显示入口 */
  async function enterVisit(playerId: number): Promise<void> {
    const token = getToken();
    if (!token) {
      toast(ct('需要登录'), ct('登录后才能去邻居家'));
      return;
    }
    if (!farmOnline) {
      toast(ct('农庄还在加载'), ct('稍等片刻再去邻居家'));
      return;
    }
    try {
      const state = await fetchPlayerFarm(token, playerId);
      applyVisitState(state);
      farmPanel.close();
      toast(
        ctf('来到邻居 #{id} 的农庄', { id: playerId }),
        ct('成熟的菜可以偷一份，生长中的可以帮忙浇水'),
      );
    } catch (error) {
      const message = error instanceof FarmApiError ? error.message : ct('邻居农庄暂时打不开');
      toast(ct('去不了邻居家'), message);
    }
  }

  /** 回家：恢复自家画面并补拉一次，避免参观期间错过自家变化 */
  function goHome(): void {
    if (!visit) return;
    visit = null;
    farmPanel.setVisiting(null);
    farm.update(farmStore.plots, Date.now(), currentSeason());
    toast(ct('回到自家农庄'), '');
    void syncFarmFromServer(true);
  }

  /** 木牌面板打开：刷新粮仓 / 农事册摘要，并异步拉邻居列表 */
  async function loadFarmPanel(): Promise<void> {
    farmPanel.setLedger(farmLedgerText());
    if (visit) {
      farmPanel.setVisiting(visit.playerId);
      return;
    }
    const token = getToken();
    if (!token) {
      farmPanel.setNeighbors([], ct('登录后才能拜访邻居'));
      return;
    }
    if (!farmOnline) {
      farmPanel.setNeighbors([], ct('农庄还在加载，稍后再试'));
      return;
    }
    farmPanel.setLoading();
    try {
      const neighbors = await fetchFarmNeighbors(token);
      const ids = neighbors
        .map((item) => Number(item.playerId))
        .filter((id) => Number.isFinite(id) && id > 0);
      farmPanel.setNeighbors(ids, ct('附近还没有其他农庄'));
    } catch {
      farmPanel.setNeighbors([], ct('邻居列表暂时取不到'));
    }
  }

  /** 参观时按 E：帮浇 / 偷菜 / 空地与已帮浇只给提示 */
  async function handleVisitAct(index: number): Promise<void> {
    const current = visit;
    if (!current) return;
    const token = getToken();
    if (!token) return;
    const plot = current.plots[index];
    if (!plot) return;
    const action = visitActionOf(plot, Date.now(), current.season);
    try {
      if (action === 'water') {
        const state = await helpWaterNeighbor(token, current.playerId, index, current.version);
        applyVisitState(state);
        toast(ct('帮邻居浇过水了'), ct('这一畦会早一点熟'));
      } else if (action === 'steal') {
        const result = await stealFromNeighbor(token, current.playerId, index, current.version);
        applyVisitState(result.state);
        const crop = cropOf(result.cropCode);
        toast(
          ctf('偷到{crop} ×{n}', {
            crop: crop ? ct(crop.zh) : ct(result.cropCode),
            n: Number(result.amount) || 1,
          }),
          ct('已悄悄放进自家粮仓'),
        );
        // 自家粮仓已变化，补拉一次；参观画面不会被覆盖（applyServerFarm 已守卫）
        void syncFarmFromServer(true);
      } else if (action === 'look') {
        toast(ct('空菜畦'), ct('别人家的地，别乱种'));
      } else {
        const crop = cropOf(plot.cropId);
        toast(crop ? ct(crop.zh) : ct('菜畦'), ct('已经帮浇过了，等它熟'));
      }
    } catch (error) {
      if (error instanceof FarmApiError && error.code === 41901) {
        await refreshVisit(current.playerId);
        toast(ct('邻居的农庄刚被更新过'), ct('已为你刷新，再按一次 E'));
        return;
      }
      const message = error instanceof FarmApiError ? error.message : ct('农庄服务暂时不可用');
      toast(ct('农事未成'), message);
    }
  }

  /** 菜畦提示：参观时按邻居的只读状态，自家按本地 / 服务端状态 */
  function farmHintOf(index: number): { title: string; action: string } | null {
    if (visit) return visitHintOf(visit.plots[index], Date.now(), visit.season);
    const plot = farmStore.plots[index];
    if (!plot) return null;
    const now = Date.now();
    const action = plotActionOf(plot, now, currentSeason());
    const crop = cropOf(plot.cropId);
    const verb =
      action === 'plant'
        ? ct('播种')
        : action === 'water'
          ? ct('浇水')
          : action === 'harvest'
            ? ct('收获')
            : ct('等它长');
    return { title: crop ? ct(crop.zh) : ct('菜畦'), action: verb };
  }

  /** 本地存档模式下的农事动作（游客 / 离线） */
  function handleFarmActLocal(index: number, plot: PlotState): void {
    const now = Date.now();
    const action = plotActionOf(plot, now, worldSeason());
    let done: 'plant' | 'water' | 'harvest' | null = null;
    /* 农事回执先攒着，等委托事件推完再弹：否则「委托 · …」会把
       「收获萝卜 ×2」这类直接结果顶掉，玩家看不到自己刚收了多少。 */
    let feedback: { title: string; sub: string } | null = null;
    if (action === 'plant') {
      const crop = cropForSeason(worldSeason());
      farmStore.plots[index] = plantPlot(plot, crop.id, now);
      feedback = {
        title: ctf('播下{crop}', { crop: ct(crop.zh) }),
        sub: ct('按 E 浇水，会早一点熟'),
      };
      done = 'plant';
    } else if (action === 'water') {
      farmStore.plots[index] = waterPlot(plot, now, worldSeason());
      feedback = { title: ct('浇过水了'), sub: ct('这一畦会早一点熟') };
      done = 'water';
    } else if (action === 'harvest') {
      const result = harvestPlot(plot, now, worldSeason());
      if (!result) return;
      farmStore.plots[index] = result.plot;
      const first = recordHarvest(farmStore, result.crop.id, result.amount);
      feedback = {
        title: ctf('收获{crop} ×{n}', { crop: ct(result.crop.zh), n: result.amount }),
        sub: first ? ct('新作物已记入农事册') : ct('已收入农庄粮仓'),
      };
      done = 'harvest';
    } else {
      const crop = cropOf(plot.cropId);
      const growth = growthOf(plot, now, worldSeason());
      feedback = {
        title: crop ? ct(crop.zh) : ct('菜畦'),
        sub: growth.paused ? ct('这一季不长，等换季吧') : ct('还在长，等它熟'),
      };
    }
    saveFarm(storage, farmStore);
    farm.update(farmStore.plots, now, worldSeason());
    // 农事事件推进委托链（播种 → 浇水 → 收获）；未接委托时状态机不动
    if (done) applyQuestFarm(done);
    if (feedback) toast(feedback.title, feedback.sub);
  }

  /** 农事 E：登录态走服务端权威，游客/离线走本地存档 */
  async function handleFarmAct(): Promise<void> {
    const index = farmHintIndex();
    if (index === null) return;
    // 参观中所有菜畦动作作用于邻居家，绝不写自家存档
    if (visit) {
      await handleVisitAct(index);
      return;
    }
    const plot = farmStore.plots[index];
    if (!plot) return;
    const token = getToken();
    if (!token || !farmOnline) {
      handleFarmActLocal(index, plot);
      return;
    }
    const season = currentSeason();
    const now = Date.now();
    const action = plotActionOf(plot, now, season);
    let done: 'plant' | 'water' | 'harvest' | null = null;
    let feedback: { title: string; sub: string } | null = null;
    try {
      if (action === 'plant') {
        const crop = cropForSeason(season);
        const state = await plantCropRemote(token, index, crop.id, farmVersion);
        applyServerFarm(state);
        feedback = {
          title: ctf('播下{crop}', { crop: ct(crop.zh) }),
          sub: ct('按 E 浇水，会早一点熟'),
        };
        done = 'plant';
      } else if (action === 'water') {
        const state = await waterPlotRemote(token, index, farmVersion);
        applyServerFarm(state);
        feedback = { title: ct('浇过水了'), sub: ct('这一畦会早一点熟') };
        done = 'water';
      } else if (action === 'harvest') {
        const result = await harvestPlotRemote(token, index, farmVersion);
        applyServerFarm(result.state);
        const crop = cropOf(result.cropCode);
        feedback = {
          title: ctf('收获{crop} ×{n}', {
            crop: crop ? ct(crop.zh) : ct(result.cropCode),
            n: result.amount,
          }),
          sub: result.firstTime ? ct('新作物已记入农事册') : ct('已收入农庄粮仓'),
        };
        done = 'harvest';
      } else {
        const crop = cropOf(plot.cropId);
        const growth = growthOf(plot, now, season);
        feedback = {
          title: crop ? ct(crop.zh) : ct('菜畦'),
          sub: growth.paused ? ct('这一季不长，等换季吧') : ct('还在长，等它熟'),
        };
      }
    } catch (error) {
      if (error instanceof FarmApiError && error.code === 41901) {
        await syncFarmFromServer(true);
        toast(ct('这块地刚被更新过'), ct('已为你刷新农庄，再按一次 E'));
        return;
      }
      const message = error instanceof FarmApiError ? error.message : ct('农庄服务暂时不可用');
      toast(ct('农事未成'), message);
      return;
    }
    // 农事事件推进委托链（播种 → 浇水 → 收获）；未接委托时状态机不动
    if (done) applyQuestFarm(done);
    if (feedback) toast(feedback.title, feedback.sub);
  }

  /** 农事册木牌：粮仓有货就报清单，没开张就明说还空着 */
  function farmLedgerText(): string {
    const parts: string[] = [];
    const crops = allCrops();
    for (const crop of crops) {
      const count = farmStore.granary[crop.id] ?? 0;
      if (count > 0) parts.push(`${ct(crop.zh)} ×${count}`);
    }
    if (parts.length === 0) return ct('农事册还空着，收一茬就记一笔。');
    return ctf('粮仓：{list} · 农事册 {n}/{total}', {
      list: parts.join(' · '),
      n: farmStore.album.length,
      total: crops.length,
    });
  }

  /* 院门内侧木牌：查看粮仓 / 农事册，并从这里去邻居家（P4） */
  const farmPanel = mountFarmVisitPanel(host, {
    x: FARM.board.x,
    z: FARM.board.z,
    onOpen: () => void loadFarmPanel(),
    onVisit: (playerId) => void enterVisit(playerId),
    onHome: () => goHome(),
  });

  /** 农庄苗情秒级刷新：实例矩阵与颜色不必每帧上传 */
  let farmTick = 0;

  function tick(dt: number): void {
    farmPanel.tick(playerPos().x, playerPos().z);
    // 农庄苗情每秒刷一次；参观中刷新的是邻居家的只读快照
    farmTick += dt;
    if (farmTick >= 1) {
      farmTick = 0;
      farm.update(
        visit ? visit.plots : farmStore.plots,
        Date.now(),
        visit ? visit.season : currentSeason(),
      );
      // 每 15 秒与服务端对一次状态（无令牌时自动跳过）；参观中自己的农场照常同步，
      // 邻居家的农庄另外补拉，避免主人家里刚变过、访客还在旧画面里点。
      farmPollTicks += 1;
      if (farmPollTicks >= 15) {
        farmPollTicks = 0;
        void syncFarmFromServer(true);
        if (visit) void refreshVisit(visit.playerId);
      }
    }
  }

  function refresh(): void {
    void syncFarmFromServer(true);
    if (visit) void refreshVisit(visit.playerId);
  }

  function dispose(): void {
    farm.dispose();
    farmEventsAbort?.abort();
    farmEventsAbort = null;
    farmPanel.dispose();
  }

  // 有登录令牌就异步拉一次服务端农场；失败时静默回退本地存档
  void syncFarmFromServer(true);

  return {
    farm,
    panel: farmPanel,
    tick,
    sync: syncFarmFromServer,
    refresh,
    hintOf: farmHintOf,
    act: handleFarmAct,
    dispose,
  };
}
