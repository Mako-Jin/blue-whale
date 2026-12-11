/* ==========================================================================
 * 蓝鲸城 BlueWhale City — 3D 主场景（P0）
 * 由 tmp/preview-3d/app.js 原型机械转换而来：
 *  - three.js r169，ESM 依赖（不再是内联单文件）
 *  - DOM id / class 全部带 bww- 前缀，避免与基座及其他子应用冲突
 *  - 生命周期化：createWorld(host, opts) 返回 dispose()，供 React 卸载回收
 *  - 传送面板新增「进入」按钮：qiankun 内 pushState 跳转对应 2D 子应用
 * P1 增补：
 *  - 角色系统（avatar.ts / profile.ts / charpanel.ts）：参数化捏脸 + 照片取色
 *  - NPC 生态（npc.ts）与多人同屏骨架（net.ts，本地模拟，P2 换 whale-service-im 帧协议）
 *  - 城图小地图（minimap.ts）
 * P2 地形：城外按「虚拟都城（圣京）分层制作参考」规格重塑 —— 南岭主脉 / 东山丘陵
 * （东关垭口）/ 冲积平原田块 / 北江江湾 / 三条北向支流 / 滩湿地（详见 §1 注释）。
 * P5.2 拆分收官（2026-12-08）：子系统已分片抽到 city-*.ts，本文件只剩「装配 + 主循环」；
 * `@ts-nocheck` 与文件级 `eslint-disable` 已摘，纳入 `tsc --strict` 与 eslint 全量检查。
 * ========================================================================== */
import * as THREE from 'three';
import { createAvatar } from './avatar';
import { loadProfile, saveProfile } from './profile';
import { createNpcs, npcPersona } from './npc';
import { createWorldChannel } from './net';
import { createCityMinimap } from './city-minimap';
import { mountCharPanel } from './charpanel';
import { createWorldBrain } from './brain';
import { mountNpcChat } from './npcchat';
import { createInterior, INTERIOR_ORIGIN, INTERIOR_SCREEN } from './interior';
import { createCityMaterials, makeBox, makeMaterial } from './city-materials';
import { disposeCity } from './city-dispose';
import { installPointerControls } from './city-pointer';
import { TALK_RANGE, createTalkAction, findNearestNpc } from './city-npc-talk';
import { createHallOpener } from './city-hall-focus';
import { createSeasonTint } from './city-season-tint';
import { buildGuideStopSources, createGuideHud } from './city-guide-hud';
import { createCityHalls } from './city-halls';
import { createSpeech } from './speech';
import { mountSayPanel } from './saypanel';
import { createWorldAudio } from './audio';
import { createCityAudioZone } from './city-audio-zone';
import { CITY_SIDE_NAMES, createCityRenderScope } from './city-render-scope';
import { frameGates } from './city-frame-gate';
import { cityName, citySub, ct, ctf, guideLine } from './city-terms';
import { groundAt, terrainHeight } from './terrain';
import { GATE_TOWERS, nearestGate } from './landmarks';
import { CITY_GEOMETRY, GATE_HALF, MAIN_HALL, MAIN_PORTAL, PALACES } from './layout';
import { createBlockers, segmentBlocked } from './collision';
import { getGlobalLogSdk } from '@bluewhale/whale-log-sdk';
import { createQuestSystem } from './quests';
import { createScreenLayer } from './screen';
import type { ScreenHandle } from './screen';
import { refreshScreenPages, relabelScreenPages } from './screenpage';
import { setupCityScreens } from './city-screens';
import { getUiLanguage, languageButtonText, setUiLanguage, subscribeUiLanguage } from './uiLang';
import { createSceneEnv, type SceneEnv } from './env';
import { createPostFx, type PostFx } from './postfx';
import { createSky } from './env-sky';
import { createWeatherFx } from './weather-fx';
import { createCityDayNight } from './city-daynight';
import { createCityPortals, createPortalFocus, type PortalEntry } from './city-portals';
import { createCityHud } from './city-hud';
import { createPortalUi } from './city-portal-ui';
import { createPortalLabels } from './city-portal-labels';
import { createVegetation } from './vegetation';
import { buildWallSide, createWallBatch, flushMerlons } from './city-wall';
import { dayFractionOf, nextWorldTime } from './world-clock';
import {
  parseSeasonParam,
  parseWeatherParam,
  seasonOf,
  weatherOf,
  weatherSlotOf,
} from './world-calendar';
import {
  createCalendarController,
  readLiveWeatherPref,
  writeLiveWeatherPref,
} from './city-calendar';
import { createClimateActions } from './city-climate-toolbar';
import { createCityToolbar } from './city-toolbar';
import { createNpcLabels } from './city-npc-labels';
import {
  createActorStep,
  createNpcTalkBubbles,
  createPeerActors,
  createTalkHint,
} from './city-actors';
import { createIndoorSession } from './city-indoor-session';
import { createCityMovement } from './city-movement';
import { createCityWater } from './city-water';
import { createCityGround } from './city-ground';
import { createCityFortifications } from './city-fortifications';
import { createCityPalaces } from './city-palaces';
import { createCityRoads } from './city-roads';

import { createRoyalAxis } from './royal-axis';
import { createDistrictWalls } from './district-wall';
import { createOuterBuild } from './city-build';
import { gateNightFactor } from './gate-lamps';
import { createOuterLife } from './outer-life';
import { mountPalaceLions } from './palace-lions';
import { BLUE_WHALE_CHRONICLE, hasClassicRead, markClassicRead } from './classic';
import { mountClassicPanel } from './classic-panel';
import { mountMailPanel } from './mail-panel';
import { readMailbox, sendLetter, mailRecipient } from './mail';
import { CODEX_STAMPS, markStamp, stampCount } from './codex';
import { heightAt as teaHouseHeightAt, TEA_HOUSE } from './tea-house';

import { createRingMarket } from './ring-market';
import { createYuefangStage, YUEFANG_STAGE } from './yuefang-stage';
import { createStageShow } from './stage-show';
import { createSeatController } from './seat';
import { mountShowHud } from './show-hud';
import { SOUVENIR_PINGSHA, addSouvenir, hasSouvenir, type SouvenirStorage } from './souvenirs';
import { isTypingTarget } from './proximity';
import {
  countFrame,
  createFrameStats,
  createShadowRefresh,
  fpsOf,
  shadowRefreshDue,
  stepFrameDt,
  stepJsMs,
} from './frame-policy';
import { projectLabelToScreen } from './label-projection';
import { dispatchKeyIntents, resolveKeyIntents, type KeyHandlers } from './input-keys';
import { createQuestUi } from './quest-ui';
import { createCityHint } from './city-hint';
import { TUNE_LEVELS, createCityTune } from './city-tune';
import { applyTextureQuality } from './texture-quality';
import { resetView, type CameraMode } from './orbit';
import { cameraForModeSwitch, oppositeView, readStoredViewMode, storeViewMode } from './view-mode';
import {
  createSceneThemeSwitch,
  parseSceneThemeParam,
  readStoredSceneTheme,
  writeStoredSceneTheme,
} from './scene-theme-apply';
import type { SceneThemeId } from './scene-theme';
import {
  NEON_UNLOCK_STAMPS,
  eraToggleTarget,
  isEraUnlocked,
  neonUnlock,
} from './scene-theme-unlock';
import { createEraFade } from './city-era-fade';
import { batchStaticContainer } from './static-batch';
import { installRenderProbes } from './city-debug-render';
import { installCameraProbes } from './city-debug-camera';
import { installScreenProbes } from './city-debug-screens';
import { installHallProbes } from './city-debug-halls';
import { installClimateProbes } from './city-debug-climate';
import { installRoamProbes } from './city-debug-roam';
import { installIndoorProbes } from './city-debug-indoor';
import { installQuestProbes } from './city-debug-quests';
import { installActorProbes } from './city-debug-actors';
import { installWorldProbes } from './city-debug-world';
import { OVERVIEW_HALLS } from './halls';
import {
  HALL_ENTRIES,
  entryNear,
  entryToIndoor,
  screenForHall,
  type HallEntry,
} from './city-hall-entries';
import { createHallWarm } from './city-hall-warm';
import { createCityWalk } from './city-walk';
import { createFarm } from './farm';
import { allCrops, cropOf, cropForSeason } from './farm-crops';
import { FARM, nearestFarmPlot } from './farm-layout';
import {
  growthOf,
  harvestPlot,
  plantPlot,
  plotActionOf,
  waterPlot,
  type PlotState,
} from './farm-plots';
import { FARM_IMPORT_KEY, hasFarmProgress, loadFarm, recordHarvest, saveFarm } from './farm-save';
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
import { mountFarmVisitPanel } from './farm-visit-panel';
import { NAV_BOUND, isWalkable } from './walkable';
import { createCityTeleport } from './city-teleport';
import { createCityNightShows } from './city-night-shows';
import { createCityLampField } from './night-lamps';
import { MODEL_BASE, mountSwapBatch } from './city-assets';
import { createWhalePet } from './whale-pet';
import { createCityAmbient } from './city-ambient';
import { createCityWhale } from './city-whale';
import { plaqueTexture, reskinLivePlaques, reskinPendingPlaques, setPlaqueLazy } from './textures';
import { createPlaqueLazy, type PlaqueLazyHandle } from './plaque-lazy';
import { setGatePlaqueInk } from './plaque';
import { atlasizePlaques, type PlaqueAtlasHandle } from './plaque-atlas';
import type { CharPanelHandle } from './charpanel';
import type { AvatarParams } from './avatar';
import type { NpcChatHandle } from './npcchat';
import type { ScreenLayerHandle } from './screen';

export interface WorldOptions {
  /** 是否允许传送门「进入」跳转 2D（3D 独立应用固定传 true） */
  poweredByQiankun: boolean;
  /** 跳转到 2D 子应用路由（独立应用由调用方整页跳转） */
  navigate: (route: string) => void;
  /** 读取 accessToken（独立运行时由登录态注入）；缺省时世界频道只跑本地模拟 */
  getToken?: () => string | null;
  /** 读取权限码（独立运行时由登录态注入）；缺 sys:agent:chat 时 NPC 只回本地台词 */
  getPermissions?: () => string[] | null;
}
export interface WorldHandle {
  dispose: () => void;
}
export function createWorld(host: HTMLElement, opts: WorldOptions): WorldHandle {
  let disposed = false;
  let rafId = 0;
  const cleanups: Array<() => void> = [];
  const on = (t: EventTarget, k: string, f: EventListener) => {
    t.addEventListener(k, f);
    cleanups.push(() => t.removeEventListener(k, f));
  };
  /* ==========================================================================
   * 蓝鲸城 BlueWhale City — 3D 主场景概念原型
   * 纯程序化生成：地形 / 水系 / 城墙 / 宫殿 / 植被 / 昼夜 / 天气 / 传送门 / 小鲸宝
   * 运行于 three.js r169（three 源码内联在同一模块作用域，无外部依赖）
   * ========================================================================== */
  /* T8.5 首屏口径：模块求值即开始计时，firstFrameMs = 首个渲染帧完成、
     interactiveMs = 遮罩收起（用户可操作）。此前遮罩是固定 1.6s 隐藏，
     既无法证明「≤3s 可操作」，也掩盖了真实就绪时刻——先用探针把数采出来再谈优化。 */
  const bootAt = performance.now();
  let firstFrameMs: number | null = null;
  let interactiveMs: number | null = null;
  /* T8.8 埋点出口：把首屏与显卡上下文这类只有 3D 子应用才采得到的事实，
     经 whale-log-sdk 行为通道（behavior_log）上报。此前这些数字只停在
     __bwwPerf 开发探针里，线上出问题时无人看得到。埋点失败一律吞掉，
     绝不能让观测反过来影响渲染主循环。 */
  const reportScene = (eventName: string, payload: unknown) => {
    try {
      getGlobalLogSdk()?.track(eventName, payload);
    } catch {
      // 上报异常静默：观测不能反向阻断业务
    }
  };
  const clock = { t: 0, dt: 0, last: performance.now() };

  /* ------------------------------------------------------------------ 世界状态 */
  /* 季候与天象默认**跟随现实**（算法在 world-calendar.ts，纯函数可单测）：
     · 季候按节气分界从日期推——12 月进城就是冬，不用再手动点；
     · 天象按「季节权重 + 日期/时段哈希」抽——同一天同一时段稳定，换时段才换，
       所以不是每帧乱跳，也不像 Math.random 那样每次进游戏都不一样；
     · `?season=冬` / `?weather=雪` 直接钉住当前值 = 调试场景（截图、回归都用它）；
     · `?weather=live` 才走联网真实天气（weather-live.ts），默认关闭：
       上线不该带外网依赖，断网也不该卡住进城。 */
  const bootQuery = new URLSearchParams(window.location.search);
  const bootSeasonPin = parseSeasonParam(bootQuery.get('season'));
  const bootWeatherRaw = bootQuery.get('weather');
  const bootWeatherFlag = (bootWeatherRaw ?? '').trim().toLowerCase();
  const bootWeatherPin = parseWeatherParam(bootWeatherRaw);
  /* 实时档偏好粘在本地：开过一次之后每次进城都还是实时，直到 ?weather=auto 关掉。 */
  const bootLiveWeather =
    bootWeatherFlag === 'live' || (bootWeatherFlag === '' && readLiveWeatherPref());
  if (bootWeatherFlag === 'live') {
    writeLiveWeatherPref(true);
  } else if (bootWeatherFlag === 'auto') {
    writeLiveWeatherPref(false);
  }
  const bootNow = new Date();
  const bootSeason = bootSeasonPin ?? seasonOf(bootNow);

  /* 城池纪年（3D 场景主题）：`?theme=neon` 只供验收/截图，不写偏好；否则读本地，
     默认古韵（"打开就是霓虹"会削弱古韵主线，也让首屏截图失去基准）。 */
  const bootThemeParam = parseSceneThemeParam(bootQuery.get('theme'));
  const bootTheme: SceneThemeId = bootThemeParam ?? readStoredSceneTheme();

  const world = {
    /* 0..1 一天（0=子夜 0.5=正午）。初值直接取本地墙钟——进游戏就是「此刻」，
       不再是写死的 0.3/0.34。推进入口在 world-clock.ts，那里解释了为什么
       实时档必须直取墙钟而不能累加 dt。 */
    time: dayFractionOf(bootNow),
    realTime: true, // true = 与现实时钟同步（默认）；false = 疾行（150 秒一天）
    pin: null as number | null, // 调试探针钉住的相位，钉住期间冻结时钟
    paused: false,
    season: bootSeason, // 0 春 1 夏 2 秋 3 冬
    /* 非 null = 季候被手动/调试钉住（工具栏点过或 __bwwSetSeason），自动档不再覆盖 */
    seasonPin: bootSeasonPin,
    weather: 0, // 0 晴 1 雨 2 雪 3 雾（下面按日期算初值）
    /* 非 null = 天象被手动/调试钉住；null 时按 model/live 自动走 */
    weatherPin: bootWeatherPin,
    weatherLive: bootLiveWeather,
    /* 当前天象时段序号（每 3 小时一班）：换班才重抽，避免每帧抖动 */
    weatherSlot: weatherSlotOf(bootNow),
    weatherMix: [0, 0, 0, 0],
    sunDir: new THREE.Vector3(0, 1, 0),
  };
  world.weather = bootWeatherPin ?? weatherOf(bootNow, bootSeason);
  /* 起手就落在目标天象上：默认 [1,0,0,0] 会让进城先看 1.4 秒晴天再渐变成雨雪 */
  world.weatherMix[world.weather] = 1;

  /* ------------------------------------------------------------------ 渲染基础 */
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0c1a26, 0.0022);

  const camera = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.4, 4000);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  // P5：PCFSoft（每像素 9+ 次 taps）→ PCF（5 taps）。真机 A/B 实测阴影族整体
  // 值 ~1.5fps（GPU-bound 下最大单项杠杆），采样降档是最便宜的让法；
  // 1024 分辨率 + 0.5s 节流保持不变，视觉差异在本机视距下不可辨。
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // S8/B8：阴影按位移/时间节流（animate 里置 needsUpdate），关掉逐帧自动重渲
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  // S8 口径修正：three.js 默认每次 render() 清零 info，mid/high 后处理连渲多趟后
  // 探针只剩最后一趟的全屏 quad（dc=1 假象）。关掉自动清零，帧首手动 reset，
  // 这样 render.calls/triangles 是全帧累计，三档可比。
  renderer.info.autoReset = false;
  host.appendChild(renderer.domElement);

  /* T8.8 WebGL 上下文丢失兜底。
     集显（本项目目标环境）在驱动重置或长时间高负载下会丢上下文：three 本身不调
     preventDefault，浏览器就不会再发 webglcontextrestored，画面从此永久黑屏且
     没有任何提示——用户只会以为「网站挂了」。这里显式 preventDefault 换回恢复机会，
     并在丢失/恢复时各给一次可见提示（文案走 ct，英文界面不会露出中文）。 */
  let contextLost = false;
  let contextLostAt = 0;
  renderer.domElement.addEventListener('webglcontextlost', (event) => {
    // preventDefault 是恢复的前提：不阻止默认行为，restored 永远不会触发
    event.preventDefault();
    contextLost = true;
    contextLostAt = performance.now();
    console.warn('[world] WebGL 上下文丢失，等待恢复');
    showToast(ct('画面已暂停'), ct('显卡上下文丢失，正在自动恢复…'));
    reportScene('world.context_lost', {
      uptimeMs: Math.round(contextLostAt - bootAt),
      firstFrameMs: firstFrameMs === null ? null : Math.round(firstFrameMs),
    });
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    // 与「上下文丢失」成对，统一走 warn 通道（本项目 no-console 只放行 warn/error）
    console.warn('[world] WebGL 上下文已恢复');
    showToast(ct('画面已恢复'), ct('若仍异常，刷新页面即可'));
    reportScene('world.context_restored', {
      downtimeMs: Math.round(performance.now() - contextLostAt),
      uptimeMs: Math.round(performance.now() - bootAt),
    });
  });

  /* ==========================================================================
   * 渲染增强底座（自 whale-showcase 移植，2026-11-20 批1）：IBL + 后处理 + 画质档
   *
   * <p>three 的 toneMapping 只在渲染到画布时生效，渲染到 RenderTarget 时是空操作；
   * 后处理链的 OutputPass 统一做 ACES——所以直渲（low 档）与 composer 两条路径
   * 都只有一次色调映射，不会双重映射。renderer.toneMapping 保持原值两条路径共用。</p>
   *
   * <p>e2e 在 SwiftShader 软渲染下跑 WebGL：PMREM 与多 pass 后处理在软渲染下
   * 又慢又费，检测到软渲染强制 low 档（直渲 + 不烘 IBL）——e2e 断言只依赖
   * DOM/探针，不依赖像素，降级不影响冒烟。</p>
   * ========================================================================== */
  type Quality = 'high' | 'mid' | 'low';
  /* mid 不开 SMAA（两遍全屏 pass 拖 ~4fps），抗锯齿交给 low 之外共有的 canvas MSAA
   * 之外的 bloom 半分辨率模糊天然柔化；SMAA 只留给 high。 */
  const QUALITY: Record<Quality, { dpr: number; aa: boolean }> = {
    high: { dpr: 2, aa: true },
    mid: { dpr: 1, aa: false },
    low: { dpr: 1, aa: false },
  };
  const gl = renderer.getContext();
  const dbgInfo = gl.getExtension('WEBGL_debug_renderer_info');
  const gpuName = dbgInfo ? String(gl.getParameter(dbgInfo.UNMASKED_RENDERER_WEBGL)) : '';
  const isSoftwareGpu = /swiftshader|llvmpipe|softpipe|software/i.test(gpuName);
  let quality: Quality = isSoftwareGpu ? 'low' : 'mid';

  /* 贴图档位（P5.3 第六片）：跟渲染档走，`?debug=1&tex=` 可覆盖（规则与单测在 texture-quality） */
  applyTextureQuality(quality, location.search);

  /* 匾额懒建（P5.3 第九片）：规则与账目见 ./plaque-lazy。`?plaque=all` 关掉——
     截图对照与需要确定性画面的既有 e2e 都靠这个开关，玩家路径默认开着。 */
  setPlaqueLazy(new URLSearchParams(location.search).get('plaque') !== 'all');

  /* 调试自由漫游（仅 ?debug=1 暴露）：默认玩家被钳在 OUTER-4 城内 —— 城外河道、
   * 门楼外侧的机位拍不到。截图评审 / 探针需要出城时必须显式打开，否则会被
   * 每帧 clamp 拖回城里（批3 踩过）。 */
  let freeRoam = false;

  const postfx: PostFx = createPostFx(renderer, scene, camera, innerWidth, innerHeight);
  postfx.setAntialias(QUALITY[quality].aa);

  let env: SceneEnv | null = null;
  const envIntensity = 0.85;
  if (quality !== 'low') {
    env = createSceneEnv(renderer);
    scene.environment = env.texture;
    scene.environmentIntensity = envIntensity;
  }
  /* 低画质（软渲染）env 为 null：半球光 + 平行光回退到移植前的光照结构 */

  function applyPixelRatio() {
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, QUALITY[quality].dpr) * renderScale);
  }

  function setQuality(q: Quality) {
    quality = q;
    applyPixelRatio();
    renderer.setSize(innerWidth, innerHeight);
    postfx.setAntialias(QUALITY[q].aa);
    postfx.setSize(innerWidth, innerHeight);
  }

  /* ------------------------------------------------------------------ 集显自适应（S8/B9）
   * 目标环境定调（用户 2026-11-25）：普通电脑大多没有独显，三维王城必须以集显/CPU
   * 为目标环境优化到位，不以「换独显」为前提。真机口径（Intel HD 630 / 1440×900）：
   * mid 档 GPU-bound ~14.3fps、JS 仅 24-27ms——继续压只能动 GPU 成本三处大头：
   *   ① Bloom：UnrealBloom 亮部提取 + 两级 mip 模糊 + 合成 ≈ 5 趟全屏 pass；
   *   ② 像素量：renderScale < 1 画布 CSS 放大，集显填充率直接省 15-35%（640×400
   *     实测反而更慢的旧结论是“填充率非唯一因素”，不是“缩放无用”——缩放是
   *     DC+填充率双降，与那次单变量实验不矛盾）；
   *   ③ PMREM env 重烘每 6s 一次的瞬时尖峰与 1024 阴影贴图。
   * 控制器只在 mid 档生效（low 是软渲染 e2e 专用路径、high 是独显档），按帧间隔
   * EWMA 每 2.5s 评一次：fps<17 降档，连续两个窗 >26 升档，改档后 6s 真实时间冷却
   * （P6：原 8s 模拟时钟在低帧率下实际要 ~12s，真机降满四档要 36s）。
   * 手动 __bwwSetQuality 即退出自动；__bwwAutoTune 可重新打开。 */
  /* 档位表与自适应控制器在 city-tune.ts（P5.2 第三十一片）：自动开关 / 累计窗口 /
     上次变档时刻 / 连升计数四样状态只在那边，这里只给落地函数与真实时钟。 */
  const tune = createCityTune({
    quality: () => quality,
    hidden: () => document.hidden,
    now: () => performance.now() / 1000,
    apply: (level) => applyTune(level),
  });
  let renderScale = TUNE_LEVELS[0].scale;
  let envIntervalSec = TUNE_LEVELS[0].env;

  function applyBloom() {
    postfx.setBloomEnabled(tune.config().bloom);
  }

  function applyTune(level: number) {
    const cfg = TUNE_LEVELS[level];
    renderScale = cfg.scale;
    applyPixelRatio();
    renderer.setSize(innerWidth, innerHeight);
    postfx.setSize(innerWidth, innerHeight);
    envIntervalSec = cfg.env;
    if (sunLight.shadow.mapSize.x !== cfg.shadow) {
      sunLight.shadow.mapSize.set(cfg.shadow, cfg.shadow);
      sunLight.shadow.map?.dispose();
      sunLight.shadow.map = null;
      renderer.shadowMap.needsUpdate = true;
    }
    applyBloom();
  }

  /* 后处理昼夜风味、env 烘焙节流与天空快照都随 §14 的应用层搬进
     city-daynight.ts：那里整场只建一份预分配对象，逐帧 new Color 会掉帧。 */

  /* 工具栏、HUD、各种面板都是 #bww-scene 的**兄弟节点**（React 里同一层渲染），
   * 不在 host 里面。所有按 data-action 找按钮的代码必须从页面根查，
   * 否则 querySelectorAll 恒返回空——按钮看着在、点了没反应，而且不报任何错。 */
  const uiRoot = host.closest('.bww-page') ?? host.parentElement ?? host;
  /* 换纪过场层（全屏一闪 + 纪年大字）：纯 DOM 覆盖，pointer-events:none，
     "减少动态"下整段跳过；换纪本身仍是 scene-theme-apply 的 0.6s 颜色插值。 */
  const eraFade = createEraFade(uiRoot instanceof HTMLElement ? uiRoot : host);
  cleanups.push(eraFade.dispose);
  /* ------------------------------------------------------------------ 屏风系统（S2）
   * 三层渲染共用一台相机，自下而上：
   *   WebGL 主画布（城池）→ CSS3D 层（屏风/真 DOM）→ 遮挡遮罩（只画会挡住屏风的实体）
   * 屏风不是贴图，是真 DOM：字是矢量的、输入框是真输入框、滚动是真滚动。
   *
   * 容器节点由 App.tsx 渲染；万一缺了（例如被基座裁剪），这里兜底自建，
   * 宁可位置可能不完美，也不要整块屏风系统静默失效。 */
  const layerRoot = (id: string, cls: string) => {
    let el = document.getElementById(id);
    if (!el) {
      el = document.createElement('div');
      el.id = id;
      el.className = cls;
      uiRoot.appendChild(el);
    }
    return el;
  };

  /** 屏风接管相机期间，DOM 里有输入框聚焦时玩家不该继续走 */
  let domFocused = false;
  /** 上一帧跟随相机的位姿：退出屏风时插值回这里，不用重算一遍避让逻辑 */
  const followPos = new THREE.Vector3();
  const followTarget = new THREE.Vector3();

  const screens: ScreenLayerHandle = createScreenLayer({
    host,
    css3dRoot: layerRoot('bww-css3d', 'bww-css3d-root'),
    occluderRoot: layerRoot('bww-occluder', 'bww-occluder-root'),
    camera,
    scene,
    /* 隔着城墙/殿宇的屏风要收掉：CSS3D 不参与深度测试，穿墙的屏风看起来
       就是一块浮在墙头的纸板。BLOCKERS 在本函数后半段才初始化，但回调只在
       每帧渲染时执行，那时早已就绪。 */
    isOccluded: (fromX, fromZ, toX, toZ) => segmentBlocked(BLOCKERS, fromX, fromZ, toX, toZ),
    onEngagedChange: (id) => {
      /* 进殿后收起城里的操作提示与工具栏——由 screen.css 里
         body[data-screen-engaged] 统一控制，一条选择器就够。
         这里不再弹 toast：屏风脚注已经写明了怎么退出，中间再浮一个提示
         正好压在屏风标题上，是纯干扰。 */
      void id;
    },
    onDomFocus: (focused) => {
      domFocused = focused;
    },
    getFollowPose: () => ({
      position: followPos.clone(),
      target: followTarget.clone(),
    }),
    // 屏风题头是「殿名 · 页名」的拼接串，语言切换只重绘题头、不重建场景
    resolveLabel: ct,
  });

  const hemi = new THREE.HemisphereLight(0x9fc7ff, 0x2c2a20, 0.2);
  scene.add(hemi);

  const sunLight = new THREE.DirectionalLight(0xfff0cf, 2.1);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  /* 阴影盒从 ±130 收紧到 ±44 并逐帧跟随玩家（showcase 口径）：盒不变时 texel
   * 约 13cm，桥板/瓦垄全是自阴影网格；±44 跟随后 texel 约 4.3cm。范围只罩
   * 玩家周边，NPC 稍远丢影可接受（游戏相机永远盯着玩家）。
   * S8/B8 真机 A/B：2048 每帧 12.6fps、1024 每帧 14.9fps、2048 定格 15.1fps
   * （HD 630 集显，1440×900）。取 1024 + 按位移/时间节流更新，见 animate。 */
  sunLight.shadow.camera.left = -44;
  sunLight.shadow.camera.right = 44;
  sunLight.shadow.camera.top = 44;
  sunLight.shadow.camera.bottom = -44;
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 800;
  sunLight.shadow.bias = -0.0008;
  sunLight.shadow.normalBias = 1.2;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const moonLight = new THREE.DirectionalLight(0x88a6ff, 0.0);
  scene.add(moonLight);

  /* ---- 材质表（P5.2 第四十八片）----
   * 工厂、二十种材质、盒体工厂，以及「贴图只调 ±8% 不承担颜色 / matRoad 不挂图 /
   * low 档一律不挂」三条口径全在 city-materials.ts。这里把键名接回既有变量名
   * （matWall…）与 `box`，下游一处不用改。 */
  const cityMaterials = createCityMaterials(quality);
  const {
    wall: matWall,
    wallDark: matWallDark,
    stone: matStone,
    ashlar: matAshlar,
    road: matRoad,
    red: matRed,
    redDark: matRedDark,
    gold: matGold,
    wood: matWood,
    woodDark: matWoodDark,
    leaf: matLeaf,
    zoneEntertain: matZoneEntertain,
    zoneCourier: matZoneCourier,
    zoneObserve: matZoneObserve,
    zoneAcademy: matZoneAcademy,
    royalRoof: matRoyalRoof,
    sideRoof: matSideRoof,
    water: matWater,
    lantern: matLantern,
    lanternGlow: matLanternGlow,
  } = cityMaterials;
  /** 材质工厂与盒体工厂的别名：`M(...)` / `box(...)` 仍是建城段的主写法，与搬出前逐字一致。 */
  const M = makeMaterial;
  const box = makeBox;

  /* 盒体 UV 与券门几何已抽到 ./city-geometry（TEX_METERS / scaleBoxUV / boxGeo / batter / arch*）。 */

  /* 地形与河道已抽到 ./terrain（terrainHeight / riverDist / smooth / groundAt），纳入类型检查。 */

  /* ==========================================================================
   * 1. 地形地面（P5.2 第十一片：顶点色与地面网格在 city-ground.ts）
   * ========================================================================== */
  const ground = createCityGround({ scene });

  /* 城池纪年（3D 场景主题）：换纪编排全在 scene-theme-apply.ts。材质表与地面一就位
     就建控制器——工具栏文案要读它，晚建会撞暂时性死区；起手落地与入口在下方工具栏段。
     建城一律按古韵建（贴图照常挂），起手若是霓虹则 `apply(..., true)` 立刻落地。 */
  const themeSwitch = createSceneThemeSwitch({
    materials: cityMaterials,
    scene,
    quality,
    onChange: () => {
      refreshToolbarLabels();
      applyPlaqueSkin();
    },
  });
  cleanups.push(themeSwitch.dispose);

  /** 殿匾图集建好之前（起手换纪时）匾还不在，先跳过；建好后补一次 */
  let plaqueSkinReady = false;

  /**
   * 匾额换肤：殿匾图集 + 单张匾 + 城门金字匾 + 待画懒建匾，按主题重绘。
   *
   * <p>与材质/天光不同，匾不是逐帧插值而是整张 canvas 重绘——0.6s 里重画两次
   * （起手与结尾）没有意义，直接切到新纪的配色；换纪的主体仍然是那段颜色过渡。</p>
   */
  function applyPlaqueSkin(): void {
    if (!plaqueSkinReady) return;
    const { plaque } = themeSwitch.current();
    plaqueAtlas.reskin(plaque.bg, plaque.fg);
    reskinLivePlaques(plaque.bg, plaque.fg);
    reskinPendingPlaques(plaque.bg, plaque.fg);
    setGatePlaqueInk(plaque.gate);
  }

  /* ==========================================================================
   * 2. 水系（P5.2 第十片：条带几何与水面着色器在 city-water.ts）
   * ========================================================================== */
  const water = createCityWater({ scene, quality });

  /* ==========================================================================
   * 3. 天空 —— showcase 全套（视觉合并批3）
   *
   * 渐变天空、地平线雾带、日盘（limb darkening）、月盘+月海、星空、云层
   * 全在 env-sky 这一个 shader 里——原来的独立 sunMesh/moonMesh/星空 Points
   * 全部下线。与 PMREM env 烘焙共用 skyState（city-daynight.ts 的 updateSky
   * 逐帧填），天空和反射环境光永远同源；月盘出现条件 uSunIntensity<1 与水面月路同判据。
   * ========================================================================== */
  const visibleSky = createSky(1600);
  scene.add(visibleSky.mesh);

  /* ==========================================================================
   * 4. 城墙与门楼（P5.2 第十二片：外城 / 内城城防与门楼合批在 city-fortifications.ts）
   *
   * <p>四面墙（券门 / 券脸 / 压顶 / 女墙）、六座门楼、角楼马面、护城河与门楼换模
   * 一次性搭完；皇城墙仍在下文与皇城中轴同组建（复用返回的 wallMats 收口垛口）。</p>
   * ========================================================================== */
  const fortifications = createCityFortifications({
    scene,
    quality,
    modelBase: import.meta.env.BASE_URL.replace(/\/+$/, ''),
    materials: {
      wall: matWall,
      ashlar: matAshlar,
      wallDark: matWallDark,
      stone: matStone,
      red: matRed,
      redDark: matRedDark,
      wood: matWood,
      gold: matGold,
      royalRoof: matRoyalRoof,
      water: matWater,
      lantern: matLantern,
      lanternGlow: matLanternGlow,
    },
    material: M,
  });
  const { cityGroup, gateLight, gateAnchors } = fortifications;
  const cityWallMats = fortifications.wallMats;

  /* ---- 外城装饰组：戏台、入口氛围件、接驳路等按世界位姿单独成组 ----
   * 外城殿宇会被 GLB 换模整组 strip（只保留匾额），若挂在殿组里，
   * 换模成功的那一刻灯笼与招牌就一起没了。这里独立成组，只参与末尾的静态合批。
   * 注意：本组必须先于下方任何 add 声明（早期版本把声明放在使用之后，
   * ESM 的 const 处于暂时性死区，会直接让建城抛错）。 */
  const outerDecorGroup = new THREE.Group();
  outerDecorGroup.name = 'static-outer-decor';
  scene.add(outerDecorGroup);

  /* ---- 乐坊戏台：外城 75° 空地上的台子与三级看台（随外城装饰合批） ---- */
  outerDecorGroup.add(
    createYuefangStage({
      stone: matStone,
      stoneDark: matWallDark,
      wood: matWood,
      red: matRed,
      gold: matGold,
      roof: matRoyalRoof,
      lamp: matLantern,
    }),
  );

  /* ---- 看台灯柱：动态材质，单独挂场景（不能进静态合批，否则再也改不动） ---- */
  const stageShow = createStageShow({
    wood: matWood,
    gold: matGold,
    dimColor: 0x5a3020,
    litColor: 0xffb060,
  });
  scene.add(stageShow.group);

  /* ---- 看台入座：走到第三级看台站稳约 0.6 秒自动坐下，按方向键起身 ---- */
  const SEAT_LOCAL_Z = 9.5;
  const seat = createSeatController({
    x: YUEFANG_STAGE.x + Math.sin(YUEFANG_STAGE.yaw) * SEAT_LOCAL_Z,
    z: YUEFANG_STAGE.z + Math.cos(YUEFANG_STAGE.yaw) * SEAT_LOCAL_Z,
    radius: 3,
  });
  /** 第三级看台顶面：入座后脚抬到台面上，别陷进石阶 */
  const SEAT_Y = 0.66;
  /** 入座后的朝向：面向台口（局部 -z 方向） */
  const seatFace = {
    x: -Math.sin(YUEFANG_STAGE.yaw),
    z: -Math.cos(YUEFANG_STAGE.yaw),
  };
  /* 观戏 HUD：入座才浮出，起身自动收起（DOM 随世界卸载一起清理） */
  let souvenirStorage: SouvenirStorage | null = null;
  try {
    souvenirStorage = window.localStorage;
  } catch {
    // 隐私模式/存储被禁：收藏静默失效，观戏本身不受影响
    souvenirStorage = null;
  }
  /** 同一次入座只结算一次（收藏或重温点评），避免循环播放反复弹提示 */
  let showRewarded = false;
  /** 已收城印数（纪年解锁门槛与工具栏文案共用；读不到存档按 0） */
  const stampsNow = (): number => (souvenirStorage ? stampCount(souvenirStorage) : 0);
  const showHud = mountShowHud(host, {
    title: ct('平沙'),
    sub: ct('乐坊戏台 · 琴师阿箬'),
    badge:
      souvenirStorage && hasSouvenir(souvenirStorage, SOUVENIR_PINGSHA)
        ? ct('已收曲牌')
        : undefined,
    onComplete: () => {
      if (showRewarded) return;
      showRewarded = true;
      if (!souvenirStorage) return;
      // 已收藏：这一遍是重温，不再发奖，只给一句琴师点评
      if (hasSouvenir(souvenirStorage, SOUVENIR_PINGSHA)) {
        showToast(ct('重温一曲'), ct('阿箬：这一遍，比上回稳。'));
        return;
      }
      if (!addSouvenir(souvenirStorage, SOUVENIR_PINGSHA)) return;
      showHud.setBadge(ct('已收曲牌'));
      showToast(ct('收得曲牌 · 平沙'), ct('听罢全曲，已收入琴谱'));
    },
  });
  cleanups.push(showHud.dispose);

  /* ==========================================================================
   * 5. 宫殿
   * ========================================================================== */
  /** 匾额贴图见 ./textures#plaqueTexture（i18n 动态纹理，换语言时重生成）。 */

  /* ---- S9 资产替换（只换皮不换骨）----
   * 配置了的建筑异步加载 GLB 模型换掉程序化网格：碰撞/寻路/屏风锚点仍走
   * city-layout.json 的逻辑数据（模型外形与其同构，Blender 脚本按同一套
   * w/d/scale 参数建，tools/blender/*.py）；匾额是 i18n 动态纹理，不烘进
   * 模型、换模后保留。low 档（SwiftShader e2e）不加载，路径零变化。 */
  /* 资产换模（GLB 皮）已抽到 ./city-assets：MODEL_BASE / HALL_MODEL_FILES /
     reprojectBoxUV / loadModelBatch / regSwap / mountSwapBatch。换皮不换骨——
     碰撞、寻路、屏风锚点仍走 city-layout.json，匾额（i18n 动态纹理）不烘进模型。 */

  /* ---- 皇城 ---- */
  const palaceGroup = new THREE.Group();
  palaceGroup.name = 'static-palace';
  scene.add(palaceGroup);

  /* ---- 内城十二坊的坊墙（单独成组，便于 S8 按距离整组裁剪） ---- */
  const districtGroup = new THREE.Group();
  districtGroup.name = 'static-district';
  scene.add(districtGroup);

  // 皇城墙（门洞同样走券门 + 券脸 + 抱框；皇城是玩家最常穿的一道门）
  {
    const R = CITY_GEOMETRY.royalWall;
    const royalMerlons: THREE.Matrix4[] = [];
    const royalWallBatch = createWallBatch(cityWallMats);
    for (const [along, sign] of [
      ['x', -1],
      ['x', 1],
      ['z', -1],
      ['z', 1],
    ] as Array<['x' | 'z', number]>) {
      buildWallSide({
        half: R,
        height: 12,
        thick: 2.6,
        along,
        sign,
        gateW: GATE_HALF.royal * 2,
        gateH: 8.5,
        batch: royalWallBatch,
        frame: true,
        merlonSink: royalMerlons,
      });
    }
    royalWallBatch.flush(palaceGroup);
    flushMerlons(royalMerlons, palaceGroup, cityWallMats);
  }

  /* ---- 皇城中轴礼制序列（御道 / 金水桥 / 华表 / 太和门 / 廊庑 / 角楼） ----
   * 纯装饰、不进碰撞（见 royal-axis.ts 顶部说明）；按材质合批，常驻约 9 DC。
   * low 档只保留御道、金水桥、廊庑与牌楼等大形，跳到铜缸/日晷/灯柱小件。 */
  palaceGroup.add(
    createRoyalAxis(
      {
        stone: matStone,
        ashlar: matAshlar,
        red: matRed,
        redDark: matRedDark,
        gold: matGold,
        wood: matWood,
        roof: matRoyalRoof,
        water: matWater,
        lamp: matLantern,
        leaf: matLeaf,
      },
      { detail: quality !== 'low' },
    ),
  );

  /* ---- 宫殿放置（P5.2 第十三片）：主殿 / 皇城配殿 / 八中枢分级 / 内城十二坊
     与外城九处入口氛围件，一次性落位并登记换模，实现在 city-palaces.ts。 ---- */
  const { palaces, swapByUrl } = createCityPalaces({
    palaceGroup,
    outerDecorGroup,
    box,
    material: M,
    plaqueTexture,
    materials: {
      stone: matStone,
      gold: matGold,
      red: matRed,
      redDark: matRedDark,
      wood: matWood,
      lamp: matLantern,
      wallDark: matWallDark,
      sideRoof: matSideRoof,
      zoneEntertain: matZoneEntertain,
      zoneCourier: matZoneCourier,
      zoneObserve: matZoneObserve,
      zoneAcademy: matZoneAcademy,
    },
    detail: quality !== 'low',
  });
  const RING_R = CITY_GEOMETRY.ringRoadRadius;
  /* 外 / 内城墙半边长（米）：寻路钳位、灯柱落位与导览共用同一份数据。
     第 12 片抽城防时把这两行连同城墙代码一起删掉，但四处引用还留着——
     当时 `@ts-nocheck` 让 tsc 看不见，运行到灯柱那行才会抛 ReferenceError。
     （开关已摘：同类「搬走后漏删引用」现在由 tsc 直接报错，不会再漏到运行时。） */
  const OUTER = CITY_GEOMETRY.outerWall;
  const INNER = CITY_GEOMETRY.innerWall;

  /* ---- 外城装饰装配（P5.2 第十五片）：接驳路 / 门灯 / 影戏 / 观星 / 茶楼，
     实现在 city-build.ts。静态件进外城装饰组合批，动态件（灯头 / 幕布 / 星点）
     在各模块内部单独挂场景——合批后的几何改不动颜色，这个分界不能混。 ---- */
  const { gateLamps, shadowPlay, observatory, teaHouse } = createOuterBuild({
    scene,
    outerDecorGroup,
    quality,
    materials: {
      stone: matStone,
      stoneDark: matWallDark,
      wood: matWood,
      woodDark: matWoodDark,
      gold: matGold,
      red: matRed,
      roof: matRoyalRoof,
      lamp: matLantern,
    },
    plaqueTexture,
  });

  /* ---- 学园 / 驿馆 / 灯会（P5.2 第十六片）：几何在 outer-life.ts，
     面板仍在这里挂——面板要 host 与本地存档，挂进模块就验不了组结构了。 ---- */
  const { academy, postStation, lanternFair } = createOuterLife({
    scene,
    outerDecorGroup,
    materials: {
      stone: matStone,
      stoneDark: matWallDark,
      wood: matWood,
      woodDark: matWoodDark,
      gold: matGold,
      red: matRed,
    },
  });
  cleanups.push(lanternFair.dispose);

  /* ---- 南郊农庄（城外第一个游戏类）：静态件在 farm.ts 合并成 1 个 mesh，
     32 块菜畦的苗情用 1 个 InstancedMesh；状态机与存档各自独立。 ---- */
  const farmStore = loadFarm(souvenirStorage);
  /* 登录态下农场以服务端为权威；游客/离线继续走本地存档，功能不退化。 */
  let farmOnline = false;
  let farmVersion = 1;
  let farmSeason = world.season;
  let farmSyncBusy = false;
  let farmPollTicks = 0;
  /** 参观中的邻居农庄（null 表示在自家）；自己的存档始终独立保留 */
  let visit: {
    playerId: number;
    season: number;
    version: number;
    plots: PlotState[];
  } | null = null;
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
  farm.update(farmStore.plots, Date.now(), world.season);
  cleanups.push(farm.dispose);
  cleanups.push(() => {
    farmEventsAbort?.abort();
    farmEventsAbort = null;
  });
  /* 院门内侧木牌：查看粮仓 / 农事册，并从这里去邻居家（P4） */
  const farmPanel = mountFarmVisitPanel(host, {
    x: FARM.board.x,
    z: FARM.board.z,
    onOpen: () => void loadFarmPanel(),
    onVisit: (playerId) => void enterVisit(playerId),
    onHome: () => goHome(),
  });
  cleanups.push(farmPanel.dispose);
  // 有登录令牌就异步拉一次服务端农场；失败时静默回退本地存档
  void syncFarmFromServer(true);

  /* 阅读案前按 E 翻开《蓝鲸城志》，读完记入本地典籍存档。 */
  const classicPanel = mountClassicPanel(host, BLUE_WHALE_CHRONICLE, {
    x: academy.reading.x,
    z: academy.reading.z,
    read: souvenirStorage ? hasClassicRead(souvenirStorage, BLUE_WHALE_CHRONICLE.id) : false,
    onFinish: () => {
      if (!souvenirStorage) return;
      if (!markClassicRead(souvenirStorage, BLUE_WHALE_CHRONICLE.id)) return;
      classicPanel.setRead(true);
      showToast(ct('阅毕典籍'), ct('《蓝鲸城志》已收入案头'));
    },
  });
  cleanups.push(classicPanel.dispose);

  /* ---- 驿馆信匣（P3.5）：走到信匣前按 E 选一位收信人寄信；驿马过一会儿送回回信 ---- */
  const mailPanel = mountMailPanel(host, {
    x: postStation.mail.x,
    z: postStation.mail.z,
    sent: souvenirStorage ? readMailbox(souvenirStorage).length : 0,
    onSend: (to) => {
      if (!souvenirStorage) return;
      if (!sendLetter(souvenirStorage, to)) return;
      mailPanel.setSent(readMailbox(souvenirStorage).length);
      const recipient = mailRecipient(to);
      showToast(
        ct('信已寄出'),
        ctf('{name} 的回信会随驿马送到', {
          name: recipient ? ct(recipient.name) : ct('驿馆信匣'),
        }),
      );
    },
  });
  cleanups.push(mailPanel.dispose);

  /* S9/P2/P3：换模与殿前石狮都只在非 low 档挂载（软渲染 e2e 路径零变化；
     GLB 失败各自静默兜底，程序化殿宇与城景不受影响）。
     石狮落位见 palace-lions.ts，换模批次由 city-palaces.ts 登记。 */
  if (quality !== 'low') {
    mountPalaceLions({ palaceGroup, modelBase: MODEL_BASE });
    mountSwapBatch(swapByUrl, palaceGroup);
  }

  /* ---- 坊墙 + 坊门（P5.2 第十四片：坊墙 / 坊门 / 坊内氛围件在 district-wall.ts） ---- */
  districtGroup.add(
    createDistrictWalls({
      box,
      plaqueTexture,
      materials: {
        wall: matWall,
        wallDark: matWallDark,
        stone: matStone,
        wood: matWood,
        woodDark: matWoodDark,
        red: matRed,
        gold: matGold,
        lamp: matLantern,
        leaf: matLeaf,
      },
      detail: quality !== 'low',
    }),
  );

  /* ==========================================================================
   * 6. 道路 / 灯笼 / 传送门
   * ========================================================================== */
  /* ---- 路面（P5.2 第十八片）：环城路 / 前广场环路 / 中轴御道 / 横街，
     铺装与 UV 平铺在 city-roads.ts。 ---- */
  createCityRoads({ scene, quality, road: matRoad });

  /* ---- 环城市集：十二坊之间的空档内外各一只摊棚（四个正方位让给御道） ---- */
  cityGroup.add(
    createRingMarket({
      wood: matWood,
      red: matRed,
      gold: matGold,
      lamp: matLantern,
      stoneDark: matWallDark,
    }),
  );

  /* ---- 夜间灯柱（Phase 5.2 第二十片：装配收口到 night-lamps.ts） ----
   * 落位与实例化都在 ./night-lamps（落位规则有单测）：中轴与东西御道、环城十二坊
   * 的坊间空档、皇城广场外圈，合计四十余盏。灯本身不发光，地面照明靠同模块的
   * 加法光池——四十多盏真点光源，集显扛不住。灯柱专用的自发光副本材质也在那边
   * 克隆（共享 matWood 会把全城木构点亮），这里只交共享材质与句柄。 */
  const lampField = createCityLampField({
    host: scene,
    geo: {
      outerWall: OUTER,
      innerWall: INNER,
      ringRoadRadius: RING_R,
      royalWall: CITY_GEOMETRY.royalWall,
    },
    stone: matStone,
    wood: matWood,
    paper: matLantern,
    useModel: quality !== 'low',
    modelBase: MODEL_BASE,
  });
  cleanups.push(lampField.dispose);

  /* ---- 传送门（P5.2 第十九片）：数据拼齐与 48 DC → 4 DC 的合批装配在
     city-portals.ts。门条目上的 palace 供出殿传送取朝向，主门没有宫殿。 ---- */
  const {
    portals,
    ringMesh: portalRingMesh,
    discUTime: portalDiscUTime,
    ringBase: portalRingBase,
  } = createCityPortals({ scene, palaces, stone: matStone });

  /* ==========================================================================
   * 7. 植被（城外树林 + 城内草丛）
   *
   * <p>落点规则（避河道/避御道/避水面）、实例矩阵与 GLB 换装都在 vegetation.ts，
   * 其中两个落点谓词有单测。这里只留句柄，季候重染色用它。</p>
   * ========================================================================== */
  const vegetation = createVegetation(scene, {
    quality,
    modelBase: MODEL_BASE,
    season: world.season,
    material: M,
  });

  /* ==========================================================================
   * 8. 天气粒子（雨丝 / 雪花 / 落地水花）
   *
   * <p>粒子推进、贴图与水花池都在 weather-fx.ts（推进是纯函数，有单测）；
   * 这里只留句柄，帧循环里按天象权重推一次。</p>
   * ========================================================================== */
  const weatherFx = createWeatherFx(scene);

  /* ==========================================================================
   * 9. 玩家角色（参数化形象，形象取自本地档案）
   * ========================================================================== */
  const player = {
    pos: new THREE.Vector3(0, 0, 66),
    yaw: Math.PI,
    vel: new THREE.Vector3(),
    speed: 0,
    phase: 0,
  };

  const profileState = loadProfile();
  let profile: AvatarParams = profileState.params;

  const playerRig = createAvatar(profile);
  const avatar = playerRig.group;
  avatar.position.copy(player.pos);
  avatar.name = 'bww-avatar'; // e2e/性能诊断：角色族（avatar/peers/npcs）可按名显隐
  scene.add(avatar);

  /* ==========================================================================
   * 9.5 NPC / 其他玩家 / 城图 / 角色面板
   * ========================================================================== */
  const labelsRoot = document.getElementById('bww-labels')!;

  /* ---- 城内 NPC ---- */
  const npcs = createNpcs();
  npcs.group.name = 'bww-npcs';
  scene.add(npcs.group);

  /* 城民头顶名牌（P5.2：创建 / 重写 / 投影已拆到 city-npc-labels.ts） */
  const npcLabels = createNpcLabels({
    root: labelsRoot,
    npcs: npcs.list,
    labelFor: (n) => `<b>${ct(n.def.name)}</b><span>${ct(n.def.role)}</span>`,
    project: (el, n) => projectLabel(el, n.pos.x, n.pos.y + 2.95, n.pos.z),
  });
  function paintNpcLabels(): void {
    npcLabels.paint();
  }

  /* ---- 城民委托 ----
   * 状态机自己管存档（localStorage）；头顶标记、追踪面板、距离节流的实现
   * 全在 quest-ui.ts（有单测）。这里只把它接到场景上：名牌表、面板容器、
   * 玩家位置与宿主能力（toast / 小鲸宝 / 问话面板晚到句柄）。 */
  const quests = createQuestSystem();
  const questHud = document.getElementById('bww-quest');
  const questUi = createQuestUi({
    quests,
    npcs,
    /* 委托角标要「id → 名牌元素」这张表：npcLabels 是名片句柄，Map 在 .els 上。
       直接塞句柄会让 labels.get 抛 TypeError，整页被 ErrorBoundary 接走。 */
    labels: npcLabels.els,
    hud: questHud,
    playerPos: () => ({ x: player.pos.x, z: player.pos.z }),
    toast: showToast,
    whaleSay,
    getNpcChat: () => npcChat,
  });

  /* ---- 城中声景 ----
   * 浏览器禁止无手势播放，所以这里只建对象不出声，等第一次按键/点击再 unlock。
   * 天气环境床先按当前天气设好目标值，解锁那一刻起就在正确音量上。 */
  const audio = createWorldAudio();
  audio.setWeather(world.weather);
  /* 城区声景与「进皇城敲钟」的边沿判定见 city-audio-zone.ts（P5.2 第 34 片） */
  const audioZone = createCityAudioZone(audio, () => ({ x: player.pos.x, z: player.pos.z }));
  /* 城市侧渲染剔除（P5.2 第 35 片），名单与理由见 city-render-scope.ts */
  const renderScope = createCityRenderScope({
    resolve: () => scene.children.filter((child) => CITY_SIDE_NAMES.includes(child.name)),
  });

  /** 首次交互：解锁音频并敲一声入城钟。
   *  浏览器要求手势后才能出声，这声钟就是“开城门”；之后再按键不再响。 */
  let soundWelcomed = false;
  function kickAudio(): void {
    audio.unlock();
    if (soundWelcomed) return;
    soundWelcomed = true;
    // resume 是异步的，等一拍再敲，否则那一下会被丢在 suspended 里
    setTimeout(() => audio.toll(), 280);
  }

  /** 静音开关：按钮与 N 键共用。文案必须跟着变，否则反复点不知道为什么还是没声 */
  function toggleSound(): void {
    const muted = audio.toggleMuted();
    showToast(
      ct(muted ? '城中已静音' : '城中已开声'),
      ct(muted ? '按 N 或点「声」恢复' : '钟声 · 雨声 · 脚步声'),
    );
    refreshToolbarLabels();
  }

  /* ---- 同城喊话：气泡层（面板要等频道建好才能发送，放在 channel 之后） ---- */
  const speechRoot = document.getElementById('bww-speech');
  const speech = speechRoot
    ? createSpeech(speechRoot, {
        camera,
        size: () => ({ w: renderer.domElement.clientWidth, h: renderer.domElement.clientHeight }),
        groundAt: terrainHeight,
      })
    : null;

  /* ---- 其他玩家（world 帧协议；连不上自动退回本地模拟） ---- */
  const channel = createWorldChannel({
    getToken: opts.getToken,
    self: { name: profile.name, robe: profile.robe },
    onSay: (message) => speech?.say(message),
  });

  const sayRoot = document.getElementById('bww-say-panel');
  const sayPanel = sayRoot
    ? mountSayPanel(sayRoot, {
        onSend: (text) => {
          const sent = channel.say(text);
          if (sent) {
            audio.speak();
          } else {
            showToast(ct('喊话未发出'), ct('尚未连上同城频道，稍后再试'));
          }
        },
        onOpenChange: (open) => {
          if (open) {
            closePortalPanel();
            charPanel?.close();
            npcChat?.close();
          }
          // 发言时停下脚步：一边打字一边跑会让人以为你在逃
          player.speed = 0;
        },
      })
    : null;

  /* 其他玩家：模型 + 名牌的建 / 更 / 投影 / 回收（P5.2：已拆到 city-actors.ts） */
  const peerActors = createPeerActors({ scene, labelsRoot, heightAt: terrainHeight });

  /* ---- 城图 ---- */
  /* 城图与殿内小地图的接线收到 city-minimap.ts（P5.2 第三十二片）：
     3 帧节流、面板收起跳过、重新展开补 resize 都在那边，数据走 getter 现取。 */
  const minimap = createCityMinimap({
    canvas: document.getElementById('bww-minimap') as HTMLCanvasElement | null,
    panel: document.getElementById('bww-map-panel'),
    indoor: () => indoorSession.active(),
    player: () => ({ x: player.pos.x, z: player.pos.z, yaw: player.yaw }),
    lamp: () => interior.lampSpot(),
    incense: () => interior.incenseSpot(),
    teaHouse: TEA_HOUSE,
    farm: { x: FARM.center.x, z: FARM.center.z },
    text: ct,
    portals: portals.map((p) => ({ x: p.x, z: p.z, color: p.color })),
    palaces: palaces.map((p) => ({ x: p.x, z: p.z })),
    npcs: () => npcs.list.map((n) => ({ x: n.pos.x, z: n.pos.z })),
    peers: () => channel.peers.map((p) => ({ x: p.x, z: p.z })),
  });

  /* ---- 角色面板（录名入城） ---- */
  const charPanelEl = document.getElementById('bww-char-panel');
  let charPanel: CharPanelHandle | null = null;
  if (charPanelEl) {
    charPanel = mountCharPanel(charPanelEl, {
      params: profile,
      onChange: (p) => {
        profile = p;
        playerRig.setParams(p);
      },
      onSave: (p) => {
        profile = p;
        playerRig.setParams(p);
        saveProfile(p);
        // 联机时让别人也看到新形象（单机模式内部直接忽略）
        channel.setSelf({ name: p.name, robe: p.robe });
        showToast(ct('形象已存档'), `${p.name} · ${ct('城民')}`);
      },
    });
  }

  /* ---- 城民问话（P3）：NPC / 小鲸宝 接 whale-agent ---- */
  const debugMode = new URLSearchParams(window.location.search).has('debug');
  /**
   * 仅 ?debug=1 且非基座内：允许 e2e 从 sessionStorage 注入令牌，
   * 用来验证「在线问数」整条链路（网关权限头 → SSE 流式）。正常使用不读该键。
   */
  const debugToken = () =>
    debugMode && !opts.poweredByQiankun ? window.sessionStorage.getItem('bww.debug.token') : null;

  /* ---- 殿前牌坊 / 数据厅 / 契约概览：刷新口径统一由 city-halls 管理 ---- */
  const halls = createCityHalls({
    scene,
    camera,
    domElement: renderer.domElement,
    getFollowPose: () => ({ position: followPos.clone(), target: followTarget.clone() }),
    palaces: PALACES,
    mainHall: { nodeKey: MAIN_HALL.nodeKey, name: MAIN_HALL.name, sub: '总控' },
    terrainHeight,
    cityName,
    toast: showToast,
    ct,
    // 与问话共用同一套令牌/权限来源；debug 注入的令牌也让牌坊受益
    getToken: () => debugToken() ?? opts.getToken?.() ?? null,
    getPermissions: opts.getPermissions,
  });
  const { glyphs, metrics, dataHall, hallOverview, palaceName } = halls;

  const brain = createWorldBrain({
    getToken: () => debugToken() ?? opts.getToken?.() ?? null,
    getPermissions: opts.getPermissions,
  });
  const chatEl = document.getElementById('bww-chat-panel');
  const npcChat: NpcChatHandle | null = chatEl
    ? mountNpcChat(chatEl, {
        brain,
        // 面板只负责画：能不能接、能不能交，全由 quests 状态机说了算
        quests: (npcId) => questUi.cardsFor(npcId),
        onQuestAction: (npcId, questId, action) => questUi.handleAction(npcId, questId, action),
        onOpenChange: (open, persona) => {
          setTalking(open && persona ? persona.id : null);
          if (open) {
            closePortalPanel();
            charPanel?.close();
          }
        },
      })
    : null;

  // 委托标记要在面板挂好之后再画一次（首次渲染时 npcChat 可能还不存在）
  questUi.paintMarks();
  questUi.renderHud();

  /** 正在对话的 NPC：停步并转身看向玩家 */
  let talkingId: string | null = null;
  function setTalking(id: string | null) {
    talkingId = id;
    for (const n of npcs.list) {
      n.hold = id === n.def.id;
    }
  }

  /* ---- 问话动作（P5.2 第五十二片）：最近城民 / 交谈事件先行 / 开场白优先序全在
     city-npc-talk.ts（有单测）。这里只递面板、委托状态机、人格工厂与文案。 ---- */
  const talkAction = createTalkAction({
    npcs: npcs.list,
    playerPos: () => player.pos,
    chat: npcChat,
    persona: npcPersona,
    quests,
    applyEvents: (events) => questUi.applyEvents(events),
    toast: showToast,
    t: ct,
    // 纪念品的读法留在场景侧：它要知道 localStorage 可不可用
    pingshaCollected: () =>
      Boolean(souvenirStorage && hasSouvenir(souvenirStorage, SOUVENIR_PINGSHA)),
  });
  const talkToNearestNpc = talkAction.talkToNearestNpc;
  const talkToPet = talkAction.talkToPet;

  /** 走近提示与问话共用「多近算近」这一个口径（`TALK_RANGE`） */
  function nearestNpc(maxDist = TALK_RANGE) {
    return findNearestNpc(npcs.list, player.pos, maxDist);
  }

  /* ---- NPC 搭话：走近时自说自话（P5.2：已拆到 city-actors.ts） ---- */
  const npcTalk = createNpcTalkBubbles({
    npcs: npcs.list,
    labels: npcLabels.els,
    player: () => player.pos,
    paused: () => disposed || Boolean(npcChat?.isOpen()),
  });

  /* ---- 每帧推进 NPC 与其他玩家 ---- */
  function updateActors(dt: number) {
    actorStep.update(dt);
  }

  /* ---- 走近提示：按 F 交谈（P5.2：已拆到 city-actors.ts） ---- */
  const talkHint = createTalkHint({
    el: document.getElementById('bww-talk-hint'),
    nearestNpc,
    isChatOpen: () => Boolean(npcChat?.isOpen()),
  });

  /* 城民 / 他人 / 气泡的逐帧顺序收口到 city-actors.ts 的 createActorStep
     （P5.2 第三十片）：先 setViewer / setTime 再 update，否则作息与 LOD 用的是
     上一帧的玩家位置；「对话对象转身」放在最后，hold 状态下由这里接管朝向。 */
  const actorStep = createActorStep({
    npcs,
    channel,
    peerActors,
    npcTalk,
    talkHint,
    player,
    worldTime: () => world.time,
    heightAt: terrainHeight,
    talkingId: () => talkingId,
  });

  /* ---- 名字标签投影（剔除与淡出口径见 label-projection.ts） ---- */
  function projectLabel(el: HTMLElement, x: number, y: number, z: number, maxDist = 58) {
    const p = projectLabelToScreen(
      { x, y, z },
      camera,
      renderer.domElement.clientWidth,
      renderer.domElement.clientHeight,
      { maxDist },
    );
    if (!p.visible) {
      setLabelOpacity(el, '0');
      return;
    }
    el.style.transform = `translate(-50%,-100%) translate(${p.x}px,${p.y}px)`;
    setLabelOpacity(el, String(p.opacity));
  }

  /* ---- 标签透明度去重（S8 性能批）：不可见的标签每帧重写 opacity='0' 会反复触发
     style 脏标记；用 WeakMap 记上次值，相同就跳过写。transform 不缓存——相机
     每帧都在动，可见标签的 transform 本来就该逐帧写。 */
  const labelOpacityCache = new WeakMap<HTMLElement, string>();

  function setLabelOpacity(el: HTMLElement, value: string) {
    if (labelOpacityCache.get(el) === value) {
      return;
    }
    el.style.opacity = value;
    labelOpacityCache.set(el, value);
  }

  function updateNameLabels() {
    npcLabels.update();
    peerActors.project(projectLabel);
  }

  /* ==========================================================================
   * 10. 小鲸宝
   * ========================================================================== */
  /* 几何与姿态在 ./whale-pet（createWhalePet / whaleIdlePose），这里只摆位置。 */
  const pet = createWhalePet(M);
  const whale = pet.group;
  const whaleTail = pet.tail;
  whale.position.set(4, 4, 72);
  // 体型收敛：P0 里按"宠物"的感觉调小一点，避免比主角还抢镜
  whale.scale.setScalar(0.8);
  scene.add(whale);

  /* ==========================================================================
   * 11. 相机控制
   * ========================================================================== */
  const cam = {
    yaw: 0,
    pitch: 0.44,
    dist: 16,
    /** 取景点相对玩家眼睛的抬升（m）。正常玩法恒为 0，只有截图评审用
     *  __bwwLookAt 抬起来看匾额、屋顶这类高处的构件。 */
    rise: 0,
    target: new THREE.Vector3(),
  };
  /* ---- 视角模式：第三人称环绕 / 第一人称 ----
   *
   * <p>原先只有第三人称，而且是"绕着角色往下看"：俯仰下限 0.05、最近机距 8 米，
   * 永远看不到主角眼前那条水平线，进窄殿后镜头还会被墙收到贴脸。X 键（或工具栏
   * 「视角」）切换。"存哪里、切过去朝向怎么对齐"在 ./view-mode（有单测）。</p> */
  let viewMode: CameraMode = readStoredViewMode();

  /** 把视角模式落到可见状态上（角色只在第三人称画：第一人称会看到自己后脑勺内壁） */
  function applyViewMode(): void {
    avatar.visible = viewMode === 'third';
    refreshToolbarLabels();
  }

  function toggleView(): void {
    viewMode = oppositeView(viewMode);
    storeViewMode(viewMode);
    Object.assign(cam, cameraForModeSwitch(viewMode, player.yaw, cam));
    applyViewMode();
    showToast(
      ct(viewMode === 'first' ? '第一人称' : '第三人称'),
      ct(
        viewMode === 'first'
          ? '拖拽转头 · 滚轮后退回第三人称'
          : '拖拽环视 360° · 滚轮远近 · X 切第一人称',
      ),
    );
  }

  const keys = new Set();

  /** 开数据厅：默认第一厅；站在某殿坊前时优先开那一厅（已开卡且最近的）。
      选厅口径（返回的是卡片序号、不是宫殿序号；没开卡的殿要跳过而不是回第一厅）
      全在 city-hall-focus.ts（有单测）。卡片键名每次现取——它会随权限与刷新变。 */
  const openNearestDataHall = createHallOpener({
    cardKeys: () => [...metrics.cards.keys()],
    palaces: PALACES,
    playerPos: () => player.pos,
    open: (index) => dataHall?.open(index),
  });

  /* 键盘意图的执行端：判定（优先级 / 互斥）与分发都在 ./input-keys，这里只把 26 个动作接到具体对象上 */

  /** 当前生效季节：登录态用服务端季节，游客用世界季节 */
  function currentSeason(): number {
    return farmOnline ? farmSeason : world.season;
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
    const storage = souvenirStorage;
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
      if (!quiet) showToast(ct('农庄已上云'), ct('本地农事进度已同步到服务端'));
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
    const token = opts.getToken?.() ?? null;
    if (!token || farmSyncBusy) return;
    farmSyncBusy = true;
    try {
      const fetched = await fetchFarmState(token);
      const state = await maybeImportLegacy(token, fetched, quiet);
      applyServerFarm(state);
    } catch {
      if (!quiet) showToast(ct('农庄'), ct('暂时连不上农庄服务，先按本地存档继续'));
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
    const token = opts.getToken?.() ?? null;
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
    const token = opts.getToken?.() ?? null;
    if (!token || visitSyncBusy) return;
    visitSyncBusy = true;
    try {
      const state = await fetchPlayerFarm(token, playerId);
      if (visit && visit.playerId === playerId) applyVisitState(state);
    } catch {
      if (!quiet) showToast(ct('参观的农庄'), ct('暂时连不上，稍后再试'));
    } finally {
      visitSyncBusy = false;
    }
  }

  /** 进入邻居农庄参观；无登录态时不显示入口 */
  async function enterVisit(playerId: number): Promise<void> {
    const token = opts.getToken?.() ?? null;
    if (!token) {
      showToast(ct('需要登录'), ct('登录后才能去邻居家'));
      return;
    }
    if (!farmOnline) {
      showToast(ct('农庄还在加载'), ct('稍等片刻再去邻居家'));
      return;
    }
    try {
      const state = await fetchPlayerFarm(token, playerId);
      applyVisitState(state);
      farmPanel.close();
      showToast(
        ctf('来到邻居 #{id} 的农庄', { id: playerId }),
        ct('成熟的菜可以偷一份，生长中的可以帮忙浇水'),
      );
    } catch (error) {
      const message = error instanceof FarmApiError ? error.message : ct('邻居农庄暂时打不开');
      showToast(ct('去不了邻居家'), message);
    }
  }

  /** 回家：恢复自家画面并补拉一次，避免参观期间错过自家变化 */
  function goHome(): void {
    if (!visit) return;
    visit = null;
    farmPanel.setVisiting(null);
    farm.update(farmStore.plots, Date.now(), currentSeason());
    showToast(ct('回到自家农庄'), '');
    void syncFarmFromServer(true);
  }

  /** 木牌面板打开：刷新粮仓 / 农事册摘要，并异步拉邻居列表 */
  async function loadFarmPanel(): Promise<void> {
    farmPanel.setLedger(farmLedgerText());
    if (visit) {
      farmPanel.setVisiting(visit.playerId);
      return;
    }
    const token = opts.getToken?.() ?? null;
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
    const token = opts.getToken?.() ?? null;
    if (!token) return;
    const plot = current.plots[index];
    if (!plot) return;
    const action = visitActionOf(plot, Date.now(), current.season);
    try {
      if (action === 'water') {
        const state = await helpWaterNeighbor(token, current.playerId, index, current.version);
        applyVisitState(state);
        showToast(ct('帮邻居浇过水了'), ct('这一畦会早一点熟'));
      } else if (action === 'steal') {
        const result = await stealFromNeighbor(token, current.playerId, index, current.version);
        applyVisitState(result.state);
        const crop = cropOf(result.cropCode);
        showToast(
          ctf('偷到{crop} ×{n}', {
            crop: crop ? ct(crop.zh) : ct(result.cropCode),
            n: Number(result.amount) || 1,
          }),
          ct('已悄悄放进自家粮仓'),
        );
        // 自家粮仓已变化，补拉一次；参观画面不会被覆盖（applyServerFarm 已守卫）
        void syncFarmFromServer(true);
      } else if (action === 'look') {
        showToast(ct('空菜畦'), ct('别人家的地，别乱种'));
      } else {
        const crop = cropOf(plot.cropId);
        showToast(crop ? ct(crop.zh) : ct('菜畦'), ct('已经帮浇过了，等它熟'));
      }
    } catch (error) {
      if (error instanceof FarmApiError && error.code === 41901) {
        await refreshVisit(current.playerId);
        showToast(ct('邻居的农庄刚被更新过'), ct('已为你刷新，再按一次 E'));
        return;
      }
      const message = error instanceof FarmApiError ? error.message : ct('农庄服务暂时不可用');
      showToast(ct('农事未成'), message);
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
    const action = plotActionOf(plot, now, world.season);
    let done: 'plant' | 'water' | 'harvest' | null = null;
    /* 农事回执先攒着，等委托事件推完再弹：否则「委托 · …」会把
       「收获萝卜 ×2」这类直接结果顶掉，玩家看不到自己刚收了多少。 */
    let feedback: { title: string; sub: string } | null = null;
    if (action === 'plant') {
      const crop = cropForSeason(world.season);
      farmStore.plots[index] = plantPlot(plot, crop.id, now);
      feedback = {
        title: ctf('播下{crop}', { crop: ct(crop.zh) }),
        sub: ct('按 E 浇水，会早一点熟'),
      };
      done = 'plant';
    } else if (action === 'water') {
      farmStore.plots[index] = waterPlot(plot, now, world.season);
      feedback = { title: ct('浇过水了'), sub: ct('这一畦会早一点熟') };
      done = 'water';
    } else if (action === 'harvest') {
      const result = harvestPlot(plot, now, world.season);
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
      const growth = growthOf(plot, now, world.season);
      feedback = {
        title: crop ? ct(crop.zh) : ct('菜畦'),
        sub: growth.paused ? ct('这一季不长，等换季吧') : ct('还在长，等它熟'),
      };
    }
    saveFarm(souvenirStorage, farmStore);
    farm.update(farmStore.plots, now, world.season);
    // 农事事件推进委托链（播种 → 浇水 → 收获）；未接委托时状态机不动
    if (done) questUi.applyEvents(quests.farm(done));
    if (feedback) showToast(feedback.title, feedback.sub);
  }

  /** 农事 E：登录态走服务端权威，游客/离线走本地存档 */
  async function handleFarmAct(): Promise<void> {
    const index = hint.state().farm;
    if (index === null) return;
    // 参观中所有菜畦动作作用于邻居家，绝不写自家存档
    if (visit) {
      await handleVisitAct(index);
      return;
    }
    const plot = farmStore.plots[index];
    if (!plot) return;
    const token = opts.getToken?.() ?? null;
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
        showToast(ct('这块地刚被更新过'), ct('已为你刷新农庄，再按一次 E'));
        return;
      }
      const message = error instanceof FarmApiError ? error.message : ct('农庄服务暂时不可用');
      showToast(ct('农事未成'), message);
      return;
    }
    // 农事事件推进委托链（播种 → 浇水 → 收获）；未接委托时状态机不动
    if (done) questUi.applyEvents(quests.farm(done));
    if (feedback) showToast(feedback.title, feedback.sub);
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

  const keyHandlers: KeyHandlers = {
    walk: (code) => keys.add(code),
    blur: (target) => {
      if (target instanceof HTMLElement) target.blur();
    },
    closeNpcChat: () => npcChat?.close(),
    closeSayPanel: () => sayPanel?.close(),
    dataHallKey: (code) => dataHall?.handleKey(code),
    exitHall: () => exitHall(),
    openDataHall: () => openNearestDataHall(),
    enterScreen: () => {
      // 殿内开屏：推进「在某殿翻开公案屏风」这类事件型委托目标
      const hallKey = indoorSession.nodeKey();
      if (indoorSession.active() && hallKey) {
        questUi.applyEvents(quests.screen(hallKey));
      }
      hint.state().screen?.enter();
    },
    readClassic: () => {
      closePortalPanel();
      charPanel?.close();
      npcChat?.close();
      sayPanel?.close();
      mailPanel.close();
      classicPanel.toggle();
    },
    openMail: () => {
      closePortalPanel();
      charPanel?.close();
      npcChat?.close();
      sayPanel?.close();
      classicPanel.close();
      mailPanel.toggle();
    },
    drinkTea: () => {
      showToast(ct('一盏新茶'), ct('临风坐下，看半城檐角'));
    },
    farmAct: () => {
      void handleFarmAct();
    },
    readFarmLedger: () => {
      closePortalPanel();
      charPanel?.close();
      npcChat?.close();
      sayPanel?.close();
      classicPanel.close();
      mailPanel.close();
      farmPanel.toggle();
    },
    readDesk: () => {
      showToast(ct('耳房旧档'), ct('案上摊着一册未归档的旧抄，翻两页又合上。'));
    },
    toggleLamp: () => {
      const on = indoorSession.toggleLights();
      interior.setLights(on);
      showToast(on ? ct('灯已拨亮') : ct('灯已拨暗'), ct('按 E 再拨一次'));
    },
    toggleIncense: () => {
      const on = indoorSession.toggleIncense();
      interior.setIncense(on);
      showToast(on ? ct('香已添上') : ct('香已熄灭'), ct('按 E 再点一次'));
    },
    gateToastAndPortalPanel: () => {
      /* 城门楼（S5/T5.10）：E 在这里是"过门"（开传送门列表），但先补一句解释——
         否则站在门洞里按 E 弹出一张殿宇清单，会被读成"门楼里还藏着一座殿"，而它其实只是通道。 */
      const gate = hint.state().gate;
      if (gate) {
        showToast(ctf('城门楼 · {name}', { name: ct(gate.spec.name) }), ct(gate.spec.duty));
      }
      togglePortalPanel();
    },
    togglePortalPanel: () => togglePortalPanel(),
    enterHall: () => {
      const entry = hint.state().hallEntry;
      if (entry) enterHall(entry);
    },
    talkNpc: () => talkToNearestNpc(),
    talkPet: () => talkToPet(),
    toggleGuide: () => toggleGuide(),
    toggleSay: () => {
      closePortalPanel();
      charPanel?.close();
      npcChat?.close();
      sayPanel?.toggle();
    },
    closePanels: () => {
      closePortalPanel();
      charPanel?.close();
      npcChat?.close();
      sayPanel?.close();
      classicPanel.close();
      mailPanel.close();
      farmPanel.close();
      // Esc 也是"停步"：自动寻路中按一下就停在原地（标记会跟着淡出）
      cancelAutoWalk('已停止寻路');
      // 导览中按 Esc 直接收工（不弹提示，HUD 消失本身就是反馈）
      if (guide.isActive()) {
        guide.stop();
        renderGuideHud();
      }
    },
    resetView: () => Object.assign(cam, resetView(indoorSession.active(), player.yaw, viewMode)),
    toggleView: () => toggleView(),
    toggleTheme: () => toggleTheme(),
    toggleChar: () => {
      closePortalPanel();
      charPanel?.toggle();
    },
    toggleMap: () => minimap.toggle(),
    toggleSound: () => toggleSound(),
    teleport: (idx) => {
      if (portals[idx]) teleportTo(portals[idx]);
    },
  };

  on(window, 'keydown', (e) => {
    const ke = e as KeyboardEvent;
    // 任何按键都算用户手势，顺手解锁音频（否则第一次听到声音要等到拖拽）
    kickAudio();
    /* 状态全部现取：这里每读一次都是"此刻"的值，缓存成常量会让殿内外的互斥判定过期 */
    const near = hint.state();
    const intents = resolveKeyIntents(
      {
        npcChatOpen: Boolean(npcChat?.isOpen()),
        sayPanelOpen: Boolean(sayPanel?.isOpen()),
        typing: isTypingTarget(ke.target),
        indoor: indoorSession.active(),
        indoorBusy: indoorSession.busy(),
        screensControlling: screens.isControlling(),
        hasNearbyScreen: Boolean(near.screen),
        hasNearbyClassic: near.classic,
        hasNearbyMail: near.mail,
        hasNearbyTea: near.tea,
        hasNearbyFarm: near.farm !== null,
        hasNearbyFarmBoard: near.farmBoard,
        hasNearbyDesk: near.desk,
        hasNearbyLamp: near.lamp,
        hasNearbyIncense: near.incense,
        hasNearbyGate: Boolean(near.gate),
        hasNearbyHallEntry: Boolean(near.hallEntry),
        portalCount: portals.length,
        dataHallHandlesKey: (code) => Boolean(dataHall?.isActive() && dataHall.handleKey(code)),
      },
      ke.code,
    );
    dispatchKeyIntents(intents, keyHandlers, ke);
  });
  on(window, 'keyup', (e) => keys.delete((e as KeyboardEvent).code));
  on(window, 'blur', () => keys.clear());
  // 回到前台/窗口获得焦点时补拉一次农庄，避免隐藏期间错过作物成熟
  on(document, 'visibilitychange', () => {
    if (document.hidden) return;
    void syncFarmFromServer(true);
    if (visit) void refreshVisit(visit.playerId);
  });
  on(window, 'focus', () => {
    void syncFarmFromServer(true);
    if (visit) void refreshVisit(visit.playerId);
  });

  /* ==========================================================================
   * 12. 传送
   * ========================================================================== */
  const fadeEl = document.getElementById('bww-fade')!;
  /* 落地编排在 city-teleport.ts（P5.2 第二十四片）：落点公式、两拍遮罩节拍与
     「传送中不接 Enter」的锁都在那边，这里只给句柄。 */
  const teleport = createCityTeleport({
    fadeEl,
    player,
    cam,
    whale,
    closePanel: () => closePortalPanel(),
    portalSound: () => audio.portal(),
    toast: showToast,
    nameOf: (nodeKey, name) => cityName(nodeKey, name),
    subOf: (nodeKey, sub) => citySub(nodeKey, sub),
  });
  const teleportTo = (portal: PortalEntry) => teleport.teleport(portal);

  /* ==========================================================================
   * 12.5 进出殿（S9）
   * ========================================================================== */

  /**
   * 把相机直接摆到"按当前 cam 参数应有"的位置。
   *
   * <p>进出殿是 400 米的瞬移，不能让相机用 {@code lerp} 飞过去——遮罩只黑 420ms，
   * 而 lerp 收敛要 1 秒以上，遮罩退去时画面还在半空。所以瞬移必须配 snap。</p>
   */
  function snapCamera() {
    movement.snapCamera();
  }

  /**
   * 入殿：遮罩 → 换一套世界（室内厅堂 + 室内碰撞 + 把该殿屏风搬进来）→ 落座 → 开遮罩。
   *
   * <p>编排本身在 `city-indoor-session`（P5.2 第八片）；这里只把门槛翻译成
   * 已本地化的殿名与副题——殿内匾额要跟当前语言走。</p>
   */
  const enterHall = (entry: HallEntry) => indoorSession.enter(entryToIndoor(entry));

  /** 出殿：遮罩 → 回到进殿前的落脚点 → 屏风搬回原位 → 开遮罩 */
  const exitHall = () => indoorSession.exit();

  /* ==========================================================================
   * 13. HUD
   * ========================================================================== */
  const portalHint = document.getElementById('bww-portal-hint')!;
  const portalPanel = document.getElementById('bww-portal-panel')!;
  const portalList = document.getElementById('bww-portal-list')!;
  const guideHud = document.getElementById('bww-guide');

  /* 时辰 / 季候 / 天象词表与 HUD 文案见 hud-text.ts；
     HUD 三槽位、toast 与小鲸宝气泡已拆到 city-hud.ts（P5.2） */
  // 与拆分前一致按 id 全局查（HUD 在页面根、3D 宿主之外），避免宿主作用域漏查
  const cityHud = createCityHud(document);

  function showToast(title: string, sub = '') {
    cityHud.showToast(title, sub);
  }

  function whaleSay(text: string) {
    cityHud.petSay(text);
  }

  /* ---- 带路导览（P5.2 第五十片）：站点表构建、按语言重写、HUD 文案与 G 键开合
     全在 city-guide-hud.ts（有单测）。这里只递三样东西进去：站点原文、HUD 容器、
     说话通道——路线顺序（八方宫署 → 数枢殿）与「切语言只改文本不动进度」的口径
     在那边注释里。 ---- */
  const guideLayer = createGuideHud({
    stopsZh: buildGuideStopSources(PALACES, MAIN_PORTAL),
    hud: guideHud,
    i18n: { name: cityName, sub: citySub, line: guideLine, t: ct, tf: ctf },
    say: whaleSay,
  });
  const guide = guideLayer.guide;
  /** 站点表本体：鲸鱼层与 e2e 探针拿的是同一个数组，切语言就地改 */
  const GUIDE_STOPS = guideLayer.stops;
  const relabelGuideStops = guideLayer.relabel;
  const renderGuideHud = guideLayer.render;
  const toggleGuide = guideLayer.toggle;

  // 传送面板（P5.2：列表与开合已拆到 city-portal-ui.ts）
  const portalUi = createPortalUi({
    panel: portalPanel,
    list: portalList,
    portals,
    teleport: (p) => teleportTo(p),
    navigate: (route) => opts.navigate(route),
    poweredByQiankun: opts.poweredByQiankun,
    notify: (title, sub) => showToast(title, sub),
  });
  function togglePortalPanel() {
    portalUi.toggle();
  }
  function closePortalPanel() {
    portalUi.close();
  }

  // 传送门世界坐标标签（P5.2：投影与 DOM 已拆到 city-portal-labels.ts）
  const portalLabels = createPortalLabels({
    layer: document.getElementById('bww-labels')!,
    portals,
    labelFor: (p) => cityName(p.nodeKey, p.name),
    project: (pos, o) =>
      projectLabelToScreen(
        pos,
        camera,
        renderer.domElement.clientWidth,
        renderer.domElement.clientHeight,
        o,
      ),
  });

  /* 工具栏（P5.2 第三十七片）：点击分派与四块牌子 / 视角牌的文案规则都在 city-toolbar.ts。
     面板互斥写在各动作里——模块只保证「点谁调谁」，谁先关谁由这里决定。 */
  const toolbar = createCityToolbar({
    root: uiRoot,
    state: () => ({
      weather: world.weather,
      weatherPin: world.weatherPin,
      weatherLive: world.weatherLive,
      season: world.season,
      seasonPin: world.seasonPin,
      realTime: world.realTime,
      muted: audio.isMuted(),
      viewMode,
      sceneTheme: themeSwitch.current().id,
      themeMissing: neonUnlock(stampsNow()).missing,
    }),
    actions: {
      /* 切换只写共享偏好并广播；刷新统一由语言订阅完成，避免两处重复拉接口 */
      toggleLanguage: () => setUiLanguage(getUiLanguage() === 'en-US' ? 'zh-CN' : 'en-US'),
      cycleWeather: () => climateActions.cycleWeather(),
      cycleSeason: () => climateActions.cycleSeason(),
      /* 实时 ↔ 疾行。默认实时（与现实时钟同步）；疾行给需要快速看昼夜的人，
         切档时清掉探针钉的相位，否则表停在那儿不动。 */
      toggleTimeMode: () => {
        world.realTime = !world.realTime;
        world.pin = null;
        showToast(ct(world.realTime ? '时辰 · 实时' : '时辰 · 疾行'));
        refreshToolbarLabels();
      },
      togglePortal: () => togglePortalPanel(),
      callPet: () => talkToPet(),
      toggleGuide: () => {
        closePortalPanel();
        toggleGuide();
      },
      toggleSay: () => {
        closePortalPanel();
        charPanel?.close();
        npcChat?.close();
        sayPanel?.toggle();
      },
      toggleChar: () => {
        closePortalPanel();
        sayPanel?.close();
        charPanel?.toggle();
      },
      toggleMap: () => minimap.toggle(),
      resetView: () => Object.assign(cam, resetView(indoorSession.active(), player.yaw, viewMode)),
      toggleView: () => toggleView(),
      toggleTheme: () => toggleTheme(),
      toggleSound: () => toggleSound(),
    },
    text: ct,
    format: ctf,
  });
  toolbar.bind();

  /* 工具栏四块牌子（天象 / 时节 / 时辰 / 声音）的状态文案由城里托管：
     React 只留空按钮，避免语言切换重渲染时把"天象：雨"刷回 JSX 里的"天象：晴"。
     静音偏好存在 localStorage，重进页面时按钮也得跟上，否则写着"声：开"其实还是静音。 */
  function refreshToolbarLabels(): void {
    toolbar.refresh();
  }
  refreshToolbarLabels();
  /* 上次退出去时是第一人称的话，进来就还站在第一人称：偏好存在本地，
     但不弹 toast（进场景第一秒就浮一块提示是噪音）。 */
  applyViewMode();

  /* 城池纪年入口：起手落地（`?theme=` 或本地偏好，首帧之前生效）+ 工具栏/按键切换。
     换纪细节见 scene-theme-apply.ts、解锁门槛见 scene-theme-unlock.ts。
     本地偏好要过门槛（改一行 localStorage 不等于通关）；`?theme=` 是验收通道，覆盖门槛。 */
  const bootThemeAllowed = bootThemeParam !== null || isEraUnlocked(bootTheme, stampsNow());
  themeSwitch.apply(bootThemeAllowed ? bootTheme : 'classic', true);

  /** 古韵 ↔ 霓虹：过门槛、写偏好、换表面、弹一句说明。 */
  function toggleTheme(): void {
    const { next, locked } = eraToggleTarget(themeSwitch.current().id, stampsNow());
    if (locked) {
      showToast(
        ct('霓虹纪未启'),
        ctf('再集 {missing} 枚城印解锁', { missing: neonUnlock(stampsNow()).missing }),
      );
      return;
    }
    themeSwitch.apply(next);
    writeStoredSceneTheme(next);
    // 过场与音效走"启动"那一套：换纪是一次世界切换，不是点了个开关
    eraFade.play(themeSwitch.current());
    audio.portal();
    showToast(
      ct(next === 'neon' ? '城池纪年 · 霓虹' : '城池纪年 · 古韵'),
      ct(next === 'neon' ? '古建轮廓已换霓虹光语言 · 按 Y 返回' : '砖瓦木石已复原 · 按 Y 入霓虹纪'),
    );
  }

  /* 换季染色（P5.2 第五十四片）：树冠逐棵重染 + 记着告诉 GPU + 地面换色
     全在 city-season-tint.ts（有单测）。这里只递植被、地面与一个复用的临时色。 */
  const applySeason = createSeasonTint({
    season: () => world.season,
    gardens: vegetation,
    ground,
    scratch: new THREE.Color(),
  });

  /* ------------------------------------------------------ 历法：季候与天象
   *
   * <p>自动档每秒对一次现实：跨节气换季、天象换班（每 3 小时一班）。手动点过
   * 或被探针钉住之后，自动档不再覆盖——「我就要看雪景」不能被时间偷改。</p>
   *
   * <p>换季换天象都要弹 toast：天色变了却没有任何解释，会被当成 bug；
   * 但**起手那次不弹**（`weatherSlot` 已在初始化时对齐当前时段）。</p>
   */

  /* 历法控制器（P5.2：季候 / 天象自动档与实时轮询已拆到 city-calendar.ts） */
  const calendar = createCalendarController({
    world,
    applySeason,
    onWeatherChange: (next) => audio.setWeather(next),
    refreshLabels: refreshToolbarLabels,
    notify: (title, sub = '') => showToast(title, sub),
  });
  /* 工具栏季候 / 天象循环（P5.2：两条循环规则已拆到 city-climate-toolbar.ts） */
  const climateActions = createClimateActions({
    world,
    calendar,
    notify: (title) => showToast(title),
    refreshLabels: refreshToolbarLabels,
  });
  let calendarPoll = 0;

  /* ==========================================================================
   * 14. 昼夜与天气
   *
   * <p>日角、天光色、雾浓度、云量、星空强度的数学在 climate.ts（纯函数，有单测）；
   * 把一帧快照搬到灯光 / 雾 / 灯笼 / 水面 / 天空 / 后处理 / PMREM env 的活全在
   * city-daynight.ts（P5.2 第二十一片）。这里只留句柄与依赖注入：主循环每帧调
   * 一次，重烘间隔走 getter（集显自适应会当场改档）。</p>
   * ========================================================================== */
  const dayNight = createCityDayNight({
    input: world,
    sunDir: world.sunDir,
    scene,
    fog: scene.fog as THREE.FogExp2,
    camera,
    playerPos: player.pos,
    sunLight,
    moonLight,
    hemi,
    lantern: matLantern,
    lanternGlow: matLanternGlow,
    lamps: lampField,
    gateAnchors,
    gateLight,
    water,
    sky: visibleSky,
    postfx,
    env,
    envIntervalSec: () => envIntervalSec,
    now: () => clock.t,
    weatherFx,
    /* 主题的可变调色盘 / 高光染色 / 灯笼两色：同一批对象逐帧被换纪控制器插值，
       昼夜层每帧读它们即可拿到过渡中的中间值，不需要重建快照或重建天空。 */
    skyPalette: themeSwitch.sky(),
    highTint: themeSwitch.highTint(),
    lanternBase: themeSwitch.lanternBase(),
    lanternLit: themeSwitch.lanternLit(),
  });

  /* ==========================================================================
   * 14.6 自动寻路（鼠标右键设目的地）
   *
   * <p>手一直按方向键跨城确实累。右键点地面即算一条绕开城墙与建筑的路，
   * 角色自己走过去；任何方向键输入、Esc、或再点一次都会打断。</p>
   *
   * <p>几何全部来自 {@link createBlockers}，与碰撞推挤同源——两套几何各改各的
   * 是"看得见却走不过去"的经典来源。</p>
   * ========================================================================== */
  const BLOCKERS = createBlockers();
  /* 茶楼楼身 / 柜台 / 露台栏杆 / 楼梯扶手：带高度区间，二层玩家可跨过楼身。
     寻路网格建在 BLOCKERS 之后，地面层的茶楼仍会被当成障碍绕开。 */
  BLOCKERS.push(...teaHouse.blockers);
  /* 农舍 / 水井 / 围栏：农庄在城外，和城内障碍互不影响 */
  BLOCKERS.push(...farm.blockers);

  /* ==========================================================================
   * 14.5 殿内（S9）：每座殿都能走进去
   * <p>殿正面 Enter 进殿（厅堂见 {@link createInterior}，该殿屏风被搬进公案之后），
   * Esc 出殿。门槛退到屏风外 7.5 米：与屏风重合会让 E（阅卷）/ Enter（入殿）互抢。</p>
   * ========================================================================== */
  /* 门槛目录、屏风归属与「最近的殿」查询都在 city-hall-entries.ts（P5.2 第二十二片）：
     静态数据 + 纯查询，放这里既没法单测，也容易被后续拆块顺手删掉。 */

  const interior = createInterior(scene);
  /**
   * 进出殿编排（P5.2 第八片）：状态、遮罩节拍、位姿与屏风搬运都在
   * `city-indoor-session`；这里只接玩法的三段回执——委托事件、城印与入殿提示。
   */
  const indoorSession = createIndoorSession({
    interior,
    player,
    cam,
    fadeEl,
    audio,
    screens,
    screenFor: (entry) => screenForHall(screens, entry),
    dismissOverlays: () => {
      closePortalPanel();
      charPanel?.close();
      npcChat?.close();
      sayPanel?.close();
      cancelAutoWalk('入殿');
    },
    snapCamera: () => snapCamera(),
    setWhaleVisible: (visible) => {
      whale.visible = visible;
    },
    setIndoorClass: (on) => {
      document.body.classList.toggle('bww-indoor', on);
    },
    groundHeight: (x, z) => terrainHeight(x, z),
    teleporting: () => teleport.active(),
    screenAnchor: INTERIOR_SCREEN,
    origin: INTERIOR_ORIGIN,
    onEntered: (entry, hasScreen) => {
      /* 事件型委托目标：进殿这一步在这里推进；回执先弹，城印提示随后覆盖 */
      questUi.applyEvents(quests.enter(entry.nodeKey));
      /* 城印（P4.4）：第一次进这座殿，用「得印」替换普通的入殿提示；
         回访或厢房等不成印的入口，仍走原来的入殿提示。 */
      const storage = souvenirStorage;
      const newStamp = storage ? markStamp(storage, entry.nodeKey) : false;
      if (newStamp && storage) {
        const count = stampCount(storage);
        if (count >= CODEX_STAMPS.length) {
          showToast(ct('城印集齐'), ctf('{total} 殿城印已尽收', { total: CODEX_STAMPS.length }));
        } else if (count === NEON_UNLOCK_STAMPS) {
          /* 第 8 枚城印是纪年门槛：解锁这句提示压过普通的「得印」，把新玩法说清楚 */
          showToast(ct('霓虹纪已启'), ct('按 Y 入霓虹纪 · 城池换一种光语言'));
        } else {
          showToast(
            ctf('得印 · {name}', { name: entry.name }),
            ctf('已收 {count}/{total} 枚', { count, total: CODEX_STAMPS.length }),
          );
        }
        // 工具栏「纪年」牌要跟着城印数更新（还差几枚）
        refreshToolbarLabels();
      } else {
        showToast(
          ctf('已入殿 · {name}', { name: entry.name }),
          hasScreen ? ct('走近公案按 E 阅卷 · Esc 出殿') : ct('本殿暂无内页 · 四处看看 · Esc 出殿'),
        );
      }
    },
  });
  const hallWarm = createHallWarm({
    interior,
    renderer,
    scene,
    renderScope,
    player,
    indoor: () => indoorSession.active(),
  });
  /* 自动寻路的场景侧装配见 city-walk.ts（寻路边界与 walkable 判定和
     updatePlayer 同源；落点水膜抬 12cm 才压得过三层路面——两条理由写在那儿）。
     这里只注入玩家、提示与场景句柄，行走状态机与算路各自有单测。 */
  const walk = createCityWalk({
    scene,
    blockers: BLOCKERS,
    bound: NAV_BOUND,
    walkable: isWalkable,
    toast: showToast,
    playerPos: () => ({ x: player.pos.x, z: player.pos.z }),
    playerSpeed: () => player.speed,
  });
  const { nav, autoWalk, marker } = walk;
  const { showMarker, setWalkTarget, cancelAutoWalk, steerAutoWalk, updateAutoWalkGuard } = walk;

  /* ==========================================================================
   * 15. 主循环
   * ========================================================================== */
  /** 自由相机（截图评审用）：为真时 updateCamera 不再接管相机 */
  let freeCam = false;

  /* 移动 / 碰撞 / 相机（P5.2 第九片，见 city-movement.ts）。这里只把场景句柄接进去；
     入座边沿的副作用（摆镜、停寻路、曲牌 HUD）仍留在原处，它们要读收藏与 HUD。 */
  const movement = createCityMovement({
    keys,
    camera,
    player,
    cam,
    avatar,
    rig: playerRig,
    seat,
    seatFace,
    seatY: SEAT_Y,
    indoor: {
      active: () => indoorSession.active(),
      blockers: () => interior.blockers(),
      doorSpot: () => interior.doorSpot(),
    },
    interiorOriginY: INTERIOR_ORIGIN.y,
    outer: OUTER,
    freeRoam: () => freeRoam,
    viewMode: () => viewMode,
    freeCam: () => freeCam,
    groundHeight: (x, z) => teaHouseHeightAt(x, z, player.pos.y) ?? terrainHeight(x, z),
    blockers: () => BLOCKERS,
    report: (x, z, yaw, speed) => channel.report(x, z, yaw, speed),
    steerAutoWalk: (dt, dir) => steerAutoWalk(dt, dir),
    cancelAutoWalk: (reason) => cancelAutoWalk(reason),
    updateAutoWalkGuard,
    exitHall,
    onSit: () => {
      // 镜头转到戏台一侧；camera.position 的阻尼会把这一下摆镜磨平
      cam.yaw = YUEFANG_STAGE.yaw;
      cancelAutoWalk('入座观戏');
      // 已收藏过的客人给一段 30 秒重温，不必再坐满整曲
      const owned = souvenirStorage ? hasSouvenir(souvenirStorage, SOUVENIR_PINGSHA) : false;
      showHud.setProgram(
        owned
          ? { title: ct('平沙 · 重温'), sub: ct('乐坊戏台 · 琴师阿箬'), duration: 30 }
          : { title: ct('平沙'), sub: ct('乐坊戏台 · 琴师阿箬'), duration: 180 },
      );
      showRewarded = false;
      showToast(ct('入座观戏'), ct('按方向键起身'));
    },
    followPos,
    followTarget,
  });

  /* 鼠标手势要 setWalkTarget 与 indoorSession 的实体，所以等它们就位后再装；
     监听注册本身仍是同步完成的，第一帧之前就已生效。 */
  const pointer = installPointerControls({
    host: renderer.domElement,
    camera,
    cam,
    viewMode: () => viewMode,
    toggleView,
    screenControlling: () => screens.isControlling(),
    indoorActive: () => indoorSession.active(),
    setWalkTarget,
    onGesture: kickAudio,
  });
  cleanups.push(pointer.dispose);

  function updatePlayer(dt: number) {
    movement.updatePlayer(dt);
  }

  function updateCamera(dt: number) {
    movement.updateCamera(dt);
  }

  /* 小鲸宝的跟随 / 带路 / 闲聊收口到 city-whale.ts（P5.2 第二十八片）：导览信号、
     第一人称隐身、闲聊计时与 0.7 命中率都在那边，随机源也注入（便于单测复现）。 */
  const whaleLayer = createCityWhale({
    guide,
    whaleSay,
    renderGuideHud,
    toast: showToast,
    player,
    whale,
    tail: whaleTail,
    viewMode: () => viewMode,
    time: () => clock.t,
    random: Math.random,
  });

  function updateWhale(dt: number) {
    whaleLayer.update(dt);
  }

  /* 传送门脉动与「最近门 / 9 米标记」收口到 city-portals.ts 的 createPortalFocus
     （P5.2 第二十六片）：矩阵回写、纹盘 uTime、距离判定必须同一帧算，
     否则会出现"光环亮着但按 E 没反应"。 */
  const portalFocus = createPortalFocus({
    portals,
    ringMesh: portalRingMesh,
    ringBase: portalRingBase,
    discUTime: portalDiscUTime,
    playerPos: () => player.pos,
    time: () => clock.t,
  });

  /** 屏风题头：题头文字是屏风页写的，取不到就退回通名 */
  const screenTitleOf = (screen: ScreenHandle | null) =>
    screen ? (screen.el.querySelector('.bws-title')?.textContent ?? ct('屏风')) : null;

  /* 交互提示条的唯一裁决者与「脚下最近件」状态收口到 city-hint.ts（P5.2 第二十七片）：
     屏风 / 殿门槛 / 传送门 / 城门楼 / 阅读案 / 信匣 / 茶桌 / 灯架 / 香炉 / 耳房旧档
     争的是同一块提示条，优先级在 interaction-hint.ts；E 与 Enter 键改读 hint.state()，
     不再各自持有 nearby* 变量。殿门开度也留在那边（只有它会消费）。 */
  const hint = createCityHint({
    hintEl: portalHint,
    player,
    screens,
    interior,
    indoor: () => indoorSession.active(),
    lightsOn: () => indoorSession.lightsOn(),
    incenseOn: () => indoorSession.incenseOn(),
    classicOpen: () => classicPanel.isOpen(),
    mailOpen: () => mailPanel.isOpen(),
    academyReading: () => academy.reading,
    postMail: () => postStation.mail,
    portal: () => ({ entry: portalFocus.nearest(), dist: portalFocus.nearestDist() }),
    screenTitleOf,
    farmNearest: (x, z) => nearestFarmPlot(x, z),
    farmHint: (index) => farmHintOf(index),
    farmBoard: FARM.board,
  });

  const updateLabels = () => portalLabels.update();

  function updateHUD() {
    cityHud.update({
      time: world.time,
      season: world.season,
      weather: world.weather,
      online: channel.peers.length + 1,
      npcCount: npcs.list.length,
      mode: channel.mode,
    });
  }

  /* 雨雪粒子推进在 city-daynight.ts（与昼夜同一应用层），雨权重回到这里交给 NPC。 */

  /** 乐坊戏台（S7/T7.1 + P3.9）：静态数据，落位由 yuefang-stage.ts 提供 */

  /* 乐坊戏台开演、外城门灯、影戏院幕布与观星台星象收口到 city-night-shows.ts（P5.2 第二十五片）：
     四处共用同一个夜幕系数，提示时机与调用顺序也在那边。幕布与浑天仪由屏风层晚到
     注册，所以要用 getter 读，建场这一刻它们还是 null。 */
  const nightShows = createCityNightShows({
    stageShow,
    gateLamps,
    shadowPlay,
    observatory,
    stageScreen: () => cityScreens.state.stageScreen,
    orrery: () => cityScreens.state.guanxingOrrery,
    audio,
    player,
    stage: YUEFANG_STAGE,
    nightFactor: () => gateNightFactor(world.sunDir.y),
    indoor: () => indoorSession.active(),
    toast: showToast,
  });

  /* 灯会起灯与驿信回信收口到 city-ambient.ts（P5.2 第二十九片）：
     灯会当晚只提示一次（天亮复位）、回信每秒查一次，避免每帧反序列化存档。 */
  const ambient = createCityAmbient({
    lanternFair,
    worldTime: () => world.time,
    player,
    storage: () => souvenirStorage,
    language: getUiLanguage,
    toast: showToast,
  });

  /* 帧诊断与阴影节流的策略在 frame-policy.ts（有单测）：这里只持有状态并接线。 */
  const frameStats = createFrameStats();
  const shadowRefresh = createShadowRefresh(0, 0, 66);
  /** 农庄苗情秒级刷新：实例矩阵与颜色不必每帧上传 */
  let farmTick = 0;

  function animate() {
    rafId = requestAnimationFrame(animate);
    const frameStart = performance.now();
    countFrame(frameStats);
    const now = frameStart;
    const rawDt = (now - clock.last) / 1000;
    clock.last = now;
    /* 上下文丢失期间整帧跳过：此时 draw call 全是空操作，继续跑只会让
       clock.t 照常推进（模拟时间凭空流走）、恢复后 dt 攒成一个巨值。
       clock.last 已在上面刷新，所以恢复的第一帧 dt 是正常量级。 */
    if (contextLost) return;
    stepFrameDt(frameStats, rawDt);
    /* 集显自适应调档（S8/B9）：帧率窗口、冷却与升档去抖都在 city-tune.ts /
       quality-tune.ts，这里只把未截顶的帧间隔与 EWMA 帧率递进去。 */
    tune.step(rawDt, fpsOf(frameStats));
    const dt = Math.min(rawDt, 0.05);
    clock.t += dt;
    renderer.info.reset();
    hallWarm.tick(); // 殿内预热：门槛 12 米内先把该殿陈设与着色器备好（预热帧自还会计数）
    /* 本帧门控一次算清（city-frame-gate.ts）：这些状态在本帧内不会变 */
    const gates = frameGates({
      indoor: indoorSession.active(),
      screenBusy: screens.isControlling() || domFocused,
      hallActive: Boolean(dataHall?.isActive()),
    });
    /* 停更之外还要停画：殿内/数据厅里整座城不在画面上（见 city-render-scope.ts） */
    renderScope.apply(gates.cityVisible);

    if (!world.paused) world.time = nextWorldTime(world, dt, new Date());
    /* 历法对齐（每秒一次）：紧跟在时钟推进之后，保证同一帧里「表、季候、天象」
       同源——否则截图可能出现「钟面已 12 月、树还是秋色」。 */
    calendarPoll += dt;
    if (calendarPoll >= 1) {
      calendarPoll = 0;
      calendar.sync(new Date());
    }
    water.tick(clock.t);

    /* 换纪过渡（0.6s）：无过渡时只做一次比较；有过渡时就地插值材质/天光/灯笼两色，
       下一行的 updateSky 立刻读到中间值——不重建场景、不重编译几何。 */
    themeSwitch.update(dt);

    dayNight.updateSky();
    // 阴影节流（S8/B8）：2048→1024 + 每 0.5s / 玩家每走 3m 才重渲一次。
    // 灯位只在更新帧同步，否则贴图内容与灯位错位（updateSky 已不再逐帧挪灯）。
    if (shadowRefreshDue(shadowRefresh, player.pos.x, player.pos.y, player.pos.z, dt)) {
      sunLight.target.position.set(player.pos.x, 0, player.pos.z);
      sunLight.position.copy(sunLight.target.position).addScaledVector(world.sunDir, 220);
      sunLight.target.updateMatrixWorld();
      renderer.shadowMap.needsUpdate = true;
    }
    // 天气粒子跟着相机生成：殿内会直接下在屋里，所以进殿后停更。
    // 雨权重回到这里交给 NPC——城里的人不是纸片，雨天自己撑伞（雪天暂不撑，雪不湿衣）。
    if (gates.cityRunning) {
      npcs.setWet(dayNight.updateWeather(dt));
    }
    /* 屏风接管相机时（过场中或已进殿），玩家停步、跟随镜头让位。
       只冻结"输入与相机"，NPC、天气、昼夜、传送门照常跑——城里不该因为
       有人站在屏风前看数就静止。门控语义见 city-frame-gate.ts。 */
    if (gates.overlayOwnsFrame) {
      player.speed = 0;
      if (gates.screenOwnsCamera) screens.updateCamera();
    } else {
      updatePlayer(dt);
    }
    /* 匾额懒建（P5.3 第九片）：相机位置本帧已定，60 米内占位换真图；
       进殿/屏风接管时也照跑——屏风前看完数回到街上，身边的匾不该还是深色板 */
    plaqueLazy.update(camera);
    // 入座后浮出曲牌与进度；起身、进殿或切到别的场景时自动收起
    showHud.tick(dt, seat.isSeated() && !indoorSession.active());
    // 典籍面板：走远 34 米自动合上（进殿后坐标远在 400 米外，同样会收起）
    classicPanel.tick(player.pos.x, player.pos.z);
    // 寄信面板同样走远合上；回信每秒查一次到期，避免每帧读本地存档
    mailPanel.tick(player.pos.x, player.pos.z);
    farmPanel.tick(player.pos.x, player.pos.z);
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
    // 灯会起灯与驿信回信收口到 city-ambient.ts（P5.2 第二十九片）：当晚只提示一次、
    // 回信每秒查一次，两条时间口径与中心点半径都在那边。
    ambient.update(dt);
    // 位置更新之后才判达成：这一帧走到门口就该这一帧算数
    if (gates.cityRunning) {
      questUi.update(dt);
      marker.update(dt, clock.t, autoWalk.active);
    }
    // 脚步声跟速度走：静止时 update 内部会自己归零，不必在外面判。
    // 殿内统一按"金砖地"（stone）：厅在 z=600，按城外地形取样会拿到草地，
    // 屋里踩着草地声是明显的错。
    audio.update(
      dt,
      player.speed,
      indoorSession.active() ? 'stone' : groundAt(player.pos.x, player.pos.z),
    );
    // 城区声景（P1.9）：按玩家到城心的半径给皇城/内城/外城三路权重；
    // 进殿后保持进殿前的主分区，不在室内被算成外城。
    if (gates.cityRunning) {
      audioZone.update();
    }
    /* 入夜后的四处演出：乐坊戏台 / 外城门灯 / 影戏院幕布 / 观星台星象
       （顺序与提示时机见 city-night-shows.ts）。 */
    nightShows.update(dt);
    /* 城里的人与物在殿内一律停更：NPC 会走到厅的坐标上来、小鲸宝会从墙里游过、
       传送门的光环会在脚下闪。厅里只留玩家与那面屏风。 */
    if (gates.cityRunning) {
      updateActors(dt);
    }
    if (!gates.overlayOwnsFrame) updateCamera(dt);
    if (gates.cityRunning) {
      updateWhale(dt);
      portalFocus.update(dt);
    }
    hint.update(clock.dt);
    updateHUD();

    // low 档直渲（软渲染 e2e 路径）；mid/high 走后处理链（Bloom→Output→Grade→SMAA）
    if (quality === 'low') {
      renderer.render(scene, camera);
    } else {
      postfx.render(dt);
    }
    // T8.5：首个真正出画的帧（提交给 GPU 之前）——遮罩此时才敢谈「收起」
    if (firstFrameMs === null) {
      firstFrameMs = performance.now() - bootAt;
      reportScene('world.first_frame', {
        firstFrameMs: Math.round(firstFrameMs),
        quality,
      });
    }
    /* 屏风层紧随主场景之后：CSS3D 用同一台相机的同一帧矩阵，
       遮挡遮罩再压在最上面切掉被柱子挡住的部分。 */
    screens.render();
    updateLabels();
    updateNameLabels();
    // 气泡要在 render 之后投影：此时相机矩阵已是最新
    speech?.update();
    minimap.update();
    // JS 段结束——后面的 rAF 等待时间归入 GPU/合成，不混入 jsMs
    stepJsMs(frameStats, performance.now() - frameStart);
  }

  on(window, 'resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    postfx.setSize(innerWidth, innerHeight);
    screens.resize(innerWidth, innerHeight);
  });

  /* 屏风布置（S2/S3，S5–S7 扩到 31 块）已整体抽到 ./city-screens：
     各殿坊屏风、业务页挂载、坊落位公式、页句柄分派与三件"晚到"句柄
     （影戏院幕布 / 舆图司地面舆图 / 观星台浑天仪）都在那边维护。 */

  /* P5.3 第廿一片：殿匾图集化——必须在合批之前。把静立的殿匾面片 UV 重映射到
     一张图集、材质统一成共享材质，合批随即把它们并成 1 个 mesh（30 次 → 1 次）。
     题字/世界坐标/换模保留全部沿用原 mesh，程序化殿宇与 GLB 换模路径零改动。
     放在语言订阅之前是为了让下面的 relabel 回调能直接引用它（声明先于使用）。 */
  const plaqueAtlas: PlaqueAtlasHandle = atlasizePlaques(palaceGroup);
  cleanups.push(plaqueAtlas.dispose);
  /* 图集就位后补一次换纪换肤：起手若是霓虹（`?theme=neon` 或已解锁的偏好），
     上面 onChange 触发时图集还没建，靠这一次补上。 */
  plaqueSkinReady = true;
  applyPlaqueSkin();

  /**
   * 语言切换后只重绘文案并刷新数据层，不重建 3D / CSS3D 场景。
   *
   * <p>重建会让 CSS3DRenderer 的 transform 缓存与屏风落点全部失效（老坑），
   * 而且 30 路概览要重新鉴权。屏风页在 `mountScreenPage` 里自注册，
   * 这里不需要维护清单：先就地重绘本地文案（表头、标签页、空态立即变），
   * 再拉一次概览与列表（服务端按新语言返回、数字按新 locale 排版）。</p>
   */
  cleanups.push(
    subscribeUiLanguage((language) => {
      document.documentElement.lang = language;
      uiRoot.querySelectorAll('[data-action="lang"]').forEach((button) => {
        button.textContent = languageButtonText(language);
      });
      /* 文案就地重绘：题头、城名、导览词、工具栏、HUD 时钟、城图指北。
         全部是纯文本替换，不碰几何、不重建 CSS3DObject（重建会让落点与
         transform 缓存一起失效）。 */
      screens.relabelTitles(ct);
      portalLabels.relabel((nodeKey, zhName) => cityName(nodeKey, zhName));
      portalUi.rebuild();
      relabelGuideStops();
      renderGuideHud();
      paintNpcLabels();
      peerActors.paint();
      questUi.renderHud();
      npcChat?.relabel();
      charPanel?.relabel();
      sayPanel?.relabel();
      dataHall?.relabel();
      glyphs.relabel();
      plaqueAtlas.relabel(); // 殿匾图集：题字烤在图集里，换语言整张重画
      refreshToolbarLabels();
      updateHUD();
      minimap.redraw();
      cityScreens.state.yutuGround?.relabel();
      showToast(language === 'en-US' ? 'Language · English' : ct('语言 · 中文'));
      relabelScreenPages();
      hallOverview?.refresh();
      void refreshScreenPages();
    }),
  );

  /* 屏风布置（S2/S3，S5–S7 扩到 31 块）全部在 ./city-screens：各殿坊屏风、业务页挂载、
     坊落位公式与页句柄分派都在那边，这里只给宿主能力并收回三个晚到句柄。 */
  const cityScreens = setupCityScreens({
    screens,
    scene,
    mats: { stone: matStone, wallDark: matWallDark },
    // 调试令牌优先（e2e 传 ?token=），其次基座注入；两处合并口径只此一份
    getToken: () => debugToken() ?? opts.getToken?.() ?? null,
    getPermissions: opts.getPermissions,
  });

  /* S8 静态建筑合批：分桶/烘焙/回收口径见 static-batch.ts */

  /* 开场 */
  applySeason();
  // 静态建筑合批：必须在 setupScreens 之后——屏风的遮挡体也来自 post，别把
  // 运行中要被读几何的节点并掉。三大容器本身不动，合并后世界位置不变。
  const batchStats = [
    batchStaticContainer(cityGroup, 'city'),
    batchStaticContainer(palaceGroup, 'palace'),
    batchStaticContainer(districtGroup, 'district'),
    batchStaticContainer(outerDecorGroup, 'outer-decor'),
  ];
  // 合批统计是排障信息：只在 ?debug=1 时打，正常进城不刷屏
  if (debugMode) console.warn('[world] static batch:', JSON.stringify(batchStats));
  /* 匾额懒建驱动（P5.3 第九/十片）：必须在合批之后收集——合批会并掉同材质网格，先收集
     会拿到不在场景里的 mesh。`cityGroup` 带 4 座外城门的金字面片（`plaque.ts` 那条链）。
     `farm.group` 直接挂 scene、不在四大容器里，但院门牌走 `plaqueTexture('南郊农庄')`
     登记了占位图；漏掉它那块匾会永远停在占位（unmatched 报警）。 */
  const plaqueLazy: PlaqueLazyHandle = createPlaqueLazy([
    cityGroup,
    palaceGroup,
    outerDecorGroup,
    districtGroup,
    farm.group,
  ]);
  /* 起手相位 = 此刻的本地时间（原先写死 0.34≈08:10）。世界状态初始化时已取过一次，
     这里在建城（可能耗时一两秒）后再取一次，避免表在加载期就落后。 */
  world.time = dayFractionOf(new Date());
  /* 实时天气（可选）：进城后台拉一次，不阻塞首帧；失败静默回落季节模型。 */
  if (world.weatherLive) {
    void calendar.refreshLive();
  }
  animate();
  setTimeout(() => {
    document.getElementById('bww-loading')!.classList.add('bww-done');
    whaleSay(ct('主公，欢迎回城。我是小鲸宝，跟着我走。'));
  }, 700);
  /* 遮罩收起 = 「用户真的看到城了」，所以是 max(最短展示 1.6s, 首个出画帧)。
     原先固定 1600ms：机器要 3s 才出帧时会先露出一段空场景再补上；
     反过来快机也不会多等——两个条件同时满足才收。软渲染实测首帧 1.5s（提前于
     1.6s，行为不变），真机若更慢则自动等到真出画。interactiveMs 即此处的耗时。 */
  const loadingEl = document.getElementById('bww-loading')!;
  let loadingHidden = false;
  const hideLoading = () => {
    if (loadingHidden) {
      return;
    }
    loadingHidden = true;
    loadingEl.style.display = 'none';
    interactiveMs = performance.now() - bootAt;
    reportScene('world.interactive', {
      interactiveMs: Math.round(interactiveMs),
      firstFrameMs: firstFrameMs === null ? null : Math.round(firstFrameMs),
    });
  };
  const loadingWatch = window.setInterval(() => {
    if (performance.now() - bootAt >= 1600 && firstFrameMs !== null) {
      window.clearInterval(loadingWatch);
      hideLoading();
    }
  }, 100);
  // 兜底：12s 仍不出帧（显卡异常/上下文一直丢失）也不能让遮罩永远盖着
  window.setTimeout(() => {
    window.clearInterval(loadingWatch);
    hideLoading();
  }, 12000);

  /* 首次入城：引导录入形象（已有档案则直接进城） */
  if (!profileState.saved) {
    setTimeout(() => {
      if (disposed) {
        return;
      }
      charPanel?.open();
      showToast(ct('初次入城'), ct('录个姓名与形貌 · 按 C 可随时重录'));
    }, 2100);
  }

  /* 城情采集：进场景即问一遍，之后每 60 秒一次（页面不可见时自动跳过） */
  metrics.start();

  /* 仅 ?debug=1 时暴露最小调试接口：给 e2e 断言玩家坐标用，不影响正常路径 */
  if (new URLSearchParams(window.location.search).has('debug')) {
    /* 渲染 / 性能 / 场景探针（P5.2 第三十六片）：十支探针搬进 city-debug-render.ts，
       每个可变状态都走 getter（拿到的一定是此刻的值），名字与返回字段一字未改。 */
    installRenderProbes(window as unknown as Record<string, unknown>, {
      renderer,
      scene,
      sunLight,
      tune,
      frameStats,
      quality: () => quality,
      setQuality: (next) => setQuality(next),
      renderScale: () => renderScale,
      envSec: () => envIntervalSec,
      firstFrameMs: () => firstFrameMs,
      interactiveMs: () => interactiveMs,
      contextLost: () => contextLost,
      pageHidden: () => document.hidden,
      plaqueLazy: () => plaqueLazy.stats(),
      plaqueAtlas: () => plaqueAtlas.stats(),
    });
    /* 取景 / 相机 / 视角 / 射线探针（P5.2 第三十八片）：搬进 city-debug-camera.ts。
       `cam` 是同一个对象（改它就是改镜头），其余可变状态走 getter。 */
    installCameraProbes(window as unknown as Record<string, unknown>, {
      camera,
      canvas: renderer.domElement,
      scene,
      cam,
      playerY: () => player.pos.y,
      terrainHeight,
      viewMode: () => viewMode,
      toggleView,
      avatarVisible: () => avatar.visible,
      setFreeCam: (on) => {
        freeCam = on;
      },
    });
    /* 屏风页与屏上内容探针（P5.2 第三十九片）：搬进 city-debug-screens.ts。
       业务页分派仍在 city-screens（同一张 switch），这里只把句柄读法接进去。 */
    installScreenProbes(window as unknown as Record<string, unknown>, {
      pageOf: cityScreens.pageOf,
      screens,
      stageScreen: () => cityScreens.state.stageScreen,
      mapGround: () => cityScreens.state.yutuGround,
      orrery: () => cityScreens.state.guanxingOrrery,
    });
    /* 数据厅与牌坊探针（P5.2 第四十片）：搬进 city-debug-halls.ts。
       演示数据只喂数据厅，不碰牌坊与正常路径；时间戳与语言都从外面注入。 */
    installHallProbes(window as unknown as Record<string, unknown>, {
      dataHall: () => dataHall,
      metrics,
      halls,
      hallOverview: () => hallOverview,
      overviewNodes: OVERVIEW_HALLS.length,
      cameraY: () => camera.position.y,
      glyphs,
      palaceName,
      palaces: PALACES,
      uiLanguage: getUiLanguage,
      now: () => Date.now(),
    });
    /* 历法 / 天象 / 时段探针（P5.2 第四十一片）：搬进 city-debug-climate.ts。
       钉住（pin）优先于自动档、天象渐变直接顶到位这两条口径写进模块。 */
    installClimateProbes(window as unknown as Record<string, unknown>, {
      world,
      weatherFx,
      wetOpacity: () => npcs.wetOpacity(),
      calendar,
      seasonOf,
      now: () => new Date(),
      setWeatherAudio: (kind) => audio.setWeather(kind),
      refreshToolbarLabels,
      writeLiveWeatherPref,
    });
    /* 走位 / 地标 / 城图 / 寻路探针（P5.2 第四十二片）：搬进 city-debug-roam.ts。
       传送先掐自动行走、最近门楼用真实坐标现算这两条口径写进模块。 */
    installRoamProbes(window as unknown as Record<string, unknown>, {
      player,
      cancelAutoWalk: () => cancelAutoWalk(null),
      freeRoam: (on) => {
        freeRoam = on;
      },
      gates: GATE_TOWERS,
      nearestGate,
      hintEl: () => portalHint,
      panelEl: () => portalPanel,
      minimap,
      nav,
      blockers: BLOCKERS,
      autoWalk,
      setWalkTarget,
      marker,
      showMarker,
    });
    /* 殿内进出探针（P5.2 第四十三片）：搬进 city-debug-indoor.ts。
       「不见屏风」的排障三件套（rect / opacity / face）与入殿默认值留在模块里。 */
    installIndoorProbes(window as unknown as Record<string, unknown>, {
      session: indoorSession,
      hallEntries: HALL_ENTRIES,
      interiorOriginY: INTERIOR_ORIGIN.y,
      screenStats: () => screens.stats(),
      player,
      snapCamera,
      enterHall,
      exitHall,
      entryNear,
      computedDisplay: (el) => getComputedStyle(el).display,
    });
    /* 委托探针（P5.2 第四十四片）：搬进 city-debug-quests.ts。
       三个动作都带一次界面同步，否则状态变了头标与追踪面板还是旧的。 */
    installQuestProbes(window as unknown as Record<string, unknown>, {
      quests,
      questHud: () => questHud,
      npcs,
      labels: () => npcLabels.els,
      syncUi: () => questUi.sync(),
    });
    /* NPC / 导览 / 问话探针（P5.2 第四十五片）：搬进 city-debug-actors.ts。
       NPC 是巡逻的，坐标必须现问；两条坐标探针共用同一份字段口径。 */
    installActorProbes(window as unknown as Record<string, unknown>, {
      npcs,
      guide,
      guideStops: GUIDE_STOPS,
      talkToPet,
      npcChat: () => npcChat,
      npcPersona,
      chatPanel: () => document,
    });
    /* 总状态 / 喊话 / 声景探针（P5.2 第四十六片）：搬进 city-debug-world.ts。
       这是探针大搬迁的最后一块——搬完 city.ts 里不再有内联调试口。 */
    installWorldProbes(window as unknown as Record<string, unknown>, {
      player,
      npcCount: () => npcs.list.length,
      peerCount: () => channel.peers.length,
      profile: () => profile,
      brainMode: () => brain.mode,
      brainReason: () => brain.reason,
      chat: () => ({ open: Boolean(npcChat?.isOpen()), persona: npcChat?.personaId() ?? null }),
      onlineMode: () => channel.mode,
      renderScopeReport: () => renderScope.report(),
      say: (text) => channel.say(text),
      speechRoot: () => document,
      audio,
      groundAt,
      toggleSound,
    });
    /* 画质档 / 性能 / 阴影 / 场景构成十支探针已在上面 installRenderProbes 挂好
       （P5.2 第三十六片，实现见 city-debug-render.ts）。 */
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(rafId);
    /* 拆除顺序与「为什么这么排」全在 city-dispose.ts 的台账里（P5.2 第四十九片）：
       外部资源 → 场景图 sweep → 后处理 / env → 渲染器。这里只把句柄递进去。 */
    disposeCity({
      halls,
      interior,
      cleanups,
      npcTalk,
      destroyCharPanel: () => {
        charPanel?.destroy();
        charPanel = null;
      },
      npcChat,
      brain,
      sayPanel,
      speech,
      audio,
      cityScreens,
      playerRig,
      npcs,
      channel,
      peerActors,
      minimap,
      cityHud,
      portalLabels,
      npcLabels,
      screens,
      weatherFx,
      scene,
      postfx,
      env,
      renderer,
    });
  }

  return { dispose };
}
