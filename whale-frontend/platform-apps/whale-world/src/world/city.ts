/* eslint-disable */
// @ts-nocheck
/* ==========================================================================
 * 蓝鲸城 BlueWhale City — 3D 主场景（P0）
 * 由 tmp/preview-3d/app.js 原型机械转换而来：
 *  - three.js r169，ESM 依赖（不再是内联单文件）
 *  - DOM id / class 全部带 bww- 前缀，避免与基座及其他子应用冲突
 *  - 生命周期化：createWorld(host, opts) 返回 dispose()，供 React 卸载回收
 *  - 传送面板新增「进入」按钮：qiankun 内 pushState 跳转对应 2D 子应用
 * P1 增补：
 *  - 角色系统（avatar.ts / profile.ts / charpanel.ts）：参数化捏脸 + 照片取色
 *  - NPC 生态（npc.ts）与多人同屏骨架（net.ts，本地模拟，P2 换 whale-im 帧协议）
 *  - 城图小地图（minimap.ts）
 * P2 地形：城外按「虚拟都城（圣京）分层制作参考」规格重塑 —— 南岭主脉 / 东山丘陵
 * （东关垭口）/ 冲积平原田块 / 北江江湾 / 三条北向支流 / 滩湿地（详见 §1 注释）。
 * TODO(P2)：拆分本文件的城墙/宫殿/天气等子系统为独立模块并补全类型。
 * ========================================================================== */

import * as THREE from 'three';
import { DEFAULT_AVATAR, createAvatar } from './avatar';
import { loadProfile, saveProfile } from './profile';
import { NPCS, PET_PERSONA, createNpcs, npcPersona } from './npc';
import { createWorldChannel } from './net';
import { createMinimap } from './minimap';
import { mountCharPanel } from './charpanel';
import { createWorldBrain } from './brain';
import { mountNpcChat } from './npcchat';
import { createGlyphs } from './glyphs';
import { createWorldMetrics } from './metrics';
import { createDataHall } from './datahall';
import type { HallData } from './datahall';
import { createInterior, INTERIOR_ORIGIN, INTERIOR_SCREEN } from './interior';
import { createHallOverview } from './halls';
import { OVERVIEW_HALLS } from './halls';
import { createSpeech } from './speech';
import { mountSayPanel } from './saypanel';
import { createWorldAudio } from './audio';
import { GUIDE_LINES, createGuide, fallbackLine } from './guide';
import { cityName, citySub, ct, ctf, guideLine } from './city-terms';
import { NORTH_RIVER, TRIBS, groundAt, riverDist, smooth, terrainHeight } from './terrain';
import { TEX_METERS, archRing, archSpandrel, batter, boxGeo, scaleBoxUV } from './city-geometry';
import { GATE_TOWERS, gateHintText, nearestGate, type NearestGate } from './landmarks';
import {
  CITY_GEOMETRY,
  DISTRICT_WALL,
  DISTRICTS,
  GATE_HALF,
  MAIN_HALL,
  MAIN_PORTAL,
  PALACES,
  SIDE_HALLS,
} from './layout';
import {
  WORLD_BOUND,
  camBlocked as isCamBlocked,
  collide as resolveCollide,
  createBlockers,
  segmentBlocked,
} from './collision';
import { getGlobalLogSdk } from '@bluewhale/whale-log-sdk';
import { createNavGrid } from './path';
import { createQuestSystem } from './quests';
import { createScreenLayer } from './screen';
import type { ScreenHandle } from './screen';
import { refreshScreenPages, relabelScreenPages } from './screenpage';
import { setupCityScreens } from './city-screens';
import { getUiLanguage, languageButtonText, setUiLanguage, subscribeUiLanguage } from './uiLang';
import { createSceneEnv, type SceneEnv } from './env';
import { createPostFx, type PostFx } from './postfx';
import { createSky, type SkyState } from './env-sky';
import {
  LANTERN_BASE_COLOR,
  LANTERN_LIT_COLOR,
  SEASON_GROUND_TINT,
  computeSky,
  createSkyFrame,
  crownColor,
  stepWeatherMix,
} from './climate';
import { createWeatherFx } from './weather-fx';
import { buildPortals } from './portals';
import { SEASONS, WEATHER, hudClockText, hudDateText, hudOnlineText } from './hud-text';
import { createVegetation } from './vegetation';
import { buildWallSide, createWallBatch, flushMerlons } from './city-wall';
import { buildGateTower as buildGateTowerImpl, createGateBuckets } from './city-gate';
import { createPalace as createPalaceImpl, faceCenter } from './palace';
import {
  AUTO_SPEED,
  cancelAutoWalk as cancelAutoWalkImpl,
  createAutoWalkState,
  setWalkTarget as setWalkTargetImpl,
  steerAutoWalk as steerAutoWalkImpl,
  updateAutoWalkGuard as updateAutoWalkGuardImpl,
} from './autowalk';
import {
  MODEL_BASE,
  createSwapBatch,
  loadModelBatch,
  mountSwapBatch,
  regSwap,
} from './city-assets';
import { createWhalePet, whaleIdlePose } from './whale-pet';
import { applyBrickMap, applyStoneMap, applyPlasterMap, plaqueTexture } from './textures';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { BOARD_D, SIGN_PROUD, drawGoldPlaqueTexture, goldSignMaterial } from './plaque';
import type { CharPanelHandle } from './charpanel';
import type { AvatarParams } from './avatar';
import type { NpcChatHandle } from './npcchat';
import type { ScreenLayerHandle } from './screen';

export interface WorldOptions {
  /** 是否运行在 qiankun 基座内（决定传送门「进入」是否跳转 2D） */
  poweredByQiankun: boolean;
  /** 跳转到 2D 子应用路由（qiankun 劫持 pushState 触发 activeRule 切换） */
  navigate: (route: string) => void;
  /** 读取 accessToken（基座经 qiankun props 注入）；缺省时世界频道只跑本地模拟 */
  getToken?: () => string | null;
  /** 读取权限码（基座经 qiankun props 注入）；缺 sys:agent:chat 时 NPC 只回本地台词 */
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
  let firstFrameMs = null;
  let interactiveMs = null;

  /* T8.8 埋点出口：把首屏与显卡上下文这类只有 3D 子应用才采得到的事实，
     经 whale-log-sdk 行为通道（behavior_log）上报。此前这些数字只停在
     __bwwPerf 开发探针里，线上出问题时无人看得到。埋点失败一律吞掉，
     绝不能让观测反过来影响渲染主循环。 */
  const reportScene = (eventName, payload) => {
    try {
      getGlobalLogSdk()?.track(eventName, payload);
    } catch {
      // 上报异常静默：观测不能反向阻断业务
    }
  };

  const clock = { t: 0, dt: 0, last: performance.now() };
  const Y_AXIS = new THREE.Vector3(0, 1, 0);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ------------------------------------------------------------------ 世界状态 */
  const world = {
    time: 0.3, // 0..1 一天（0=子夜 0.5=正午）
    daySpeed: 1 / 150, // 一整天 150 秒
    paused: false,
    season: 2, // 0 春 1 夏 2 秋 3 冬
    weather: 0, // 0 晴 1 雨 2 雪 3 雾
    weatherMix: [1, 0, 0, 0],
    sunDir: new THREE.Vector3(0, 1, 0),
  };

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
    console.info('[world] WebGL 上下文已恢复');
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

  /* 调试自由漫游（仅 ?debug=1 暴露）：默认玩家被钳在 OUTER-4 城内 —— 城外河道、
   * 门楼外侧的机位拍不到。截图评审 / 探针需要出城时必须显式打开，否则会被
   * 每帧 clamp 拖回城里（批3 踩过）。 */
  let freeRoam = false;

  const postfx: PostFx = createPostFx(renderer, scene, camera, innerWidth, innerHeight);
  postfx.setAntialias(QUALITY[quality].aa);

  let env: SceneEnv | null = null;
  let envIntensity = 0.85;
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
  const TUNE_LEVELS = [
    { scale: 1, env: 6, shadow: 1024, bloom: true },
    { scale: 0.85, env: 10, shadow: 1024, bloom: true },
    { scale: 0.75, env: 12, shadow: 512, bloom: false },
    { scale: 0.65, env: 18, shadow: 512, bloom: false },
  ];
  let tuneLevel = 0;
  let autoTune = quality === 'mid';
  let renderScale = TUNE_LEVELS[tuneLevel].scale;
  let envIntervalSec = TUNE_LEVELS[tuneLevel].env;
  let tuneWatch = 0;
  /* P6：降档冷却改真实时间基准（performance.now/1000）。原先用 clock.t，但低帧率
     下 dt 截顶 0.05s 让 clock.t 每真实秒只走 ~0.65s，8s 冷却实际要 ~12s——真机实测
     从 lvl0 爬到 lvl3 要 36s，入城头半分钟全是顿挫。初始值 0：首评在真实第 8s，
     恰好跳过入城加载尖峰（EWMA 也已收敛）。 */
  let tuneAt = 0;
  let upStreak = 0;

  function applyBloom() {
    postfx.setBloomEnabled(TUNE_LEVELS[tuneLevel].bloom);
  }

  function applyTune(level: number) {
    tuneLevel = level;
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

  /* 后处理昼夜风味：值在 updateSky 末尾逐帧写入（复用预分配对象，避免每帧 new） */
  const gradeShadowTint = new THREE.Color(0x1a2440);
  const gradeHighTint = new THREE.Color(0xffd2a0);

  /* env 烘焙节流：连续昼夜 150s/天，PMREM 每帧烘不可能——mid 档每 6s 一次（一天 25 次），
   * 太阳走约 14°，环境光随昼夜平滑过渡足够；集显自适应降档后拉长到 10-18s（PMREM
   * fromScene 是 GPU 瞬时尖峰，集显上每次都能顶掉好几帧）。SkyState 对象复用不重建。
   * 间隔值由上方 TUNE_LEVELS.envIntervalSec 接管，此处不再存常量。 */
  let lastEnvAt = -1e9;
  const envState: SkyState = {
    top: new THREE.Color(),
    horizon: new THREE.Color(),
    ground: new THREE.Color(),
    sunDir: new THREE.Vector3(),
    sunColor: new THREE.Color(),
    sunIntensity: 1,
    haze: 0,
    stars: 0,
  };

  /* 工具栏、HUD、各种面板都是 #bww-scene 的**兄弟节点**（React 里同一层渲染），
   * 不在 host 里面。所有按 data-action 找按钮的代码必须从页面根查，
   * 否则 querySelectorAll 恒返回空——按钮看着在、点了没反应，而且不报任何错。 */
  const uiRoot = host.closest('.bww-page') ?? host.parentElement ?? host;

  /* ------------------------------------------------------------------ 屏风系统（S2）
   * 三层渲染共用一台相机，自下而上：
   *   WebGL 主画布（城池）→ CSS3D 层（屏风/真 DOM）→ 遮挡遮罩（只画会挡住屏风的实体）
   * 屏风不是贴图，是真 DOM：字是矢量的、输入框是真输入框、滚动是真滚动。
   *
   * 容器节点由 App.tsx 渲染；万一缺了（例如被基座裁剪），这里兜底自建，
   * 宁可位置可能不完美，也不要整块屏风系统静默失效。 */
  const layerRoot = (id, cls) => {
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
  /** 每帧算出的"脚下最近的屏风"，供 E 键与提示条复用 */
  let nearbyScreen = null;
  /** 每帧算出的"脚下最近的传送门"与距离（提示条按优先级裁决，见 updateInteractionHint） */
  let nearestPortal = null;
  let nearestPortalDist = Infinity;
  /** 每帧算出的"脚下最近的城门楼"（S5/T5.10）：只有地标，没有内页 */
  let nearbyGate: NearestGate | null = null;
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

  /* ------------------------------------------------------------------ 材质工厂 */
  const M = (color, opts = {}) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness: opts.roughness ?? 0.88,
      metalness: opts.metalness ?? 0.02,
      emissive: opts.emissive ?? 0x000000,
      emissiveIntensity: opts.emissiveIntensity ?? 1,
      transparent: opts.transparent ?? false,
      opacity: opts.opacity ?? 1,
      side: opts.side ?? THREE.FrontSide,
      flatShading: opts.flat ?? false,
    });

  const matWall = M(0x8b8478, { roughness: 0.95 });
  const matWallDark = M(0x6f695f, { roughness: 0.95 });
  const matStone = M(0xd6cfbd, { roughness: 0.85 });
  /* 门洞抱框/台明用的整石：比 matStone 暗两档。matStone 是给压顶、栏板这类小
   * 构件做高光用的，整面用它在正午 IBL 下白得刺眼（批4 首轮实拍）。 */
  const matAshlar = M(0xb9b09b, { roughness: 0.9 });
  const matRoad = M(0x9a9384, { roughness: 0.98 });
  const matRed = M(0x8f3a2c, { roughness: 0.8 });
  const matRedDark = M(0x6b2a20, { roughness: 0.85 });
  const matGold = M(0xc9a13a, { roughness: 0.45, metalness: 0.55 });
  const matWood = M(0x5d3a25, { roughness: 0.9 });
  const matLantern = new THREE.MeshBasicMaterial({ color: 0xff5a3c });
  const matLanternGlow = new THREE.MeshBasicMaterial({
    color: 0xff6a3c,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  /* ---- 材质贴图（视觉合并批2，自 showcase 移植）----
   * 纯色 MeshStandardMaterial 在 IBL+ACES 下大面积墙面是一块发光板：图不承担
   * 颜色，只做 ±8% 的雨痕/霉斑/颗粒调制，颜色仍由材质 baseColor 给。
   * matRoad 不挂图：环路 RingGeometry 的 UV 是圆盘映射，贴上去成放射状拉花。
   * low 档（软渲染 e2e）不挂：512²×3 张 anisotropy=8 的贴图在 SwiftShader 下
   * 拖帧率，寻路/导览按帧推进会卡——e2e 断言不依赖像素，无图不影响冒烟。 */
  if (quality !== 'low') {
    applyBrickMap(matWall);
    applyBrickMap(matWallDark);
    applyStoneMap(matStone);
    applyPlasterMap(matRed);
    applyPlasterMap(matRedDark);
  }

  /* 盒体 UV 与券门几何已抽到 ./city-geometry（TEX_METERS / scaleBoxUV / boxGeo / batter / arch*）。 */

  function box(w, h, d, mat, cast = true) {
    const geo = new THREE.BoxGeometry(w, h, d);
    scaleBoxUV(geo, w, h, d);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    return m;
  }

  /* 地形与河道已抽到 ./terrain（terrainHeight / riverDist / smooth / groundAt），纳入类型检查。 */

  const GROUND_SIZE = 760;
  const groundGeo = new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE, 200, 200);
  groundGeo.rotateX(-Math.PI / 2);
  {
    const pos = groundGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cGrassA = new THREE.Color(0x47632f);
    const cGrassB = new THREE.Color(0x577039);
    const cRock = new THREE.Color(0x6c665a);
    const cRockHi = new THREE.Color(0x8c8578);
    const cSnow = new THREE.Color(0xdfe6ea);
    const cMud = new THREE.Color(0x6d6247);
    const cWet = new THREE.Color(0x4f5a38); // 滩湿地
    const cFarmA = new THREE.Color(0x8a9448); // 平原草地农田·两种田块色
    const cFarmB = new THREE.Color(0x6e7d3c);
    const tmpC = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = terrainHeight(x, z);
      pos.setY(i, h);
      const noise = (Math.sin(x * 0.21) * Math.cos(z * 0.19) + 1) * 0.5;
      tmpC.copy(cGrassA).lerp(cGrassB, noise);
      // ④ 植被遮罩：平原田块（16m 网格伪随机取色，只在离河较远的低地）
      const field =
        Math.sin(Math.floor(x / 16) * 12.9898 + Math.floor(z / 16) * 78.233) * 43758.5453;
      const fpatch = field - Math.floor(field);
      if (h > -3 && h < 6 && riverDist(x, z) > 40) {
        tmpC.lerp(fpatch > 0.5 ? cFarmA : cFarmB, 0.55 * (1 - smooth(h, 4, 8)));
      }
      // 滩湿地：河道两侧的低洼带
      if (h < 0.6 && riverDist(x, z) < 46) {
        tmpC.lerp(cWet, (1 - smooth(riverDist(x, z), 30, 46)) * smooth(-h + 0.6, 0, 2.5) * 0.8);
      }
      if (h < -2) tmpC.lerp(cMud, smooth(-h, 2, 9));
      if (h > 8) tmpC.lerp(cRock, smooth(h, 8, 24));
      if (h > 24) tmpC.lerp(cRockHi, smooth(h, 24, 34));
      if (h > 34) tmpC.lerp(cRockHi, smooth(h, 34, 44));
      if (h > 38) tmpC.lerp(cSnow, smooth(h, 38, 46)); // 南岭雪线（仅最高峰）
      colors[i * 3] = tmpC.r;
      colors[i * 3 + 1] = tmpC.g;
      colors[i * 3 + 2] = tmpC.b;
    }
    groundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    groundGeo.computeVertexNormals();
  }
  const groundMat = M(0xffffff, { roughness: 0.97 });
  groundMat.vertexColors = true;
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true;
  scene.add(ground);

  /* ==========================================================================
   * 2. 水系
   * ========================================================================== */
  const waterUniforms = {
    uTime: { value: 0 },
    uDeep: { value: new THREE.Color(0x123a4a) },
    uShallow: { value: new THREE.Color(0x3f7c8c) },
    uSky: { value: new THREE.Color(0x9fd6f0) },
    /* 批3：太阳碎金与涟漪源（rich 档用；simple 档不采这些 uniform，无开销） */
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunColor: { value: new THREE.Color(0xfff2d0) },
    uSunIntensity: { value: 1 },
    /** 涟漪源（showcase S32 同款）：北江江湾顶点 / 清溪汇口 / 玉溪中游，
     *  z = 周期相位（0~1 错开，三处不同时起环）。 */
    uRipples: {
      value: [
        new THREE.Vector3(130, -151, 0.0),
        new THREE.Vector3(150, -155, 0.37),
        new THREE.Vector3(-178, -100, 0.71),
      ],
    },
  };

  const waterVert = /* glsl */ `
    uniform float uTime;
    varying vec2 vUv;
    varying vec3 vN;
    varying vec3 vW;
    void main() {
      vUv = uv;
      vec3 p = position;
      float w = sin(p.x * 0.12 + uTime * 1.1) * 0.32
              + sin(p.y * 0.17 - uTime * 0.8) * 0.26
              + sin((p.x + p.y) * 0.06 + uTime * 0.5) * 0.4;
      p.z += w;
      vN = normalize(normalMatrix * vec3(0.0, 0.0, 1.0));
      vec4 wp = modelMatrix * vec4(p, 1.0);
      vW = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  /* low 档简化片元 = 移植前原样。批2 教训：SwiftShader 软渲染下一切 GPU 加法
   * 都要单独验——噪声法线（4 次采样×3 层）+ 涟漪循环是数倍 ALU，e2e 跑不动。 */
  const waterFragSimple = /* glsl */ `
    uniform float uTime;
    uniform vec3 uDeep;
    uniform vec3 uShallow;
    uniform vec3 uSky;
    varying vec2 vUv;
    varying vec3 vN;
    varying vec3 vW;
    void main() {
      vec3 viewDir = normalize(cameraPosition - vW);
      float fres = pow(1.0 - clamp(dot(vec3(0.0, 1.0, 0.0), viewDir), 0.0, 1.0), 2.5);
      float ripple = sin(vW.x * 1.7 + uTime * 2.0) * 0.5 + 0.5;
      ripple *= sin(vW.z * 2.1 - uTime * 1.6) * 0.5 + 0.5;
      vec3 col = mix(uDeep, uShallow, fres * 0.85);
      col = mix(col, uSky, fres * 0.45);
      col += vec3(0.85, 0.93, 1.0) * pow(ripple, 8.0) * 0.35;
      float alpha = mix(0.72, 0.94, fres);
      gl_FragColor = vec4(col, alpha);
    }
  `;

  /* rich 片元（mid/high）：自 showcase water.ts 移植裁剪——保留「值噪声三层波场
   * → 解析法线 + 太阳碎金 + 涟漪环带」三件套；env 探针/灯影/河床剖面不搬
   * （蓝鲸城水面是半透明条带、无码头灯组、无探针预算）。
   * 值噪声而不是正弦叠加：三条相近频率的正弦必然拍出周期编织纹（像木地板）。 */
  const waterFragRich = /* glsl */ `
    uniform float uTime;
    uniform vec3 uDeep;
    uniform vec3 uShallow;
    uniform vec3 uSky;
    uniform vec3 uSunDir;
    uniform vec3 uSunColor;
    uniform float uSunIntensity;
    uniform vec3 uRipples[3];
    varying vec2 vUv;
    varying vec3 vN;
    varying vec3 vW;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    /* 值噪声（双线性 + 三次平滑） */
    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }

    /* 波纹高度场：x 压缩、z 拉长——反射高光是顺河向的碎金，不是满屏方格 */
    float surface(vec2 p, float t) {
      vec2 q = vec2(p.x * 1.10, p.y * 0.30);
      float n = vnoise(q * 1.20 + vec2(t * 0.10, t * 0.34));
      n += vnoise(q * 2.70 - vec2(t * 0.16, -t * 0.52)) * 0.52;
      n += vnoise(q * 6.10 + vec2(-t * 0.28, t * 0.74)) * 0.26;
      return n / 1.78;
    }

    void main() {
      vec3 viewDir = normalize(cameraPosition - vW);
      vec2 p = vW.xz;
      float dist = length(cameraPosition - vW);

      /* 远处必须衰减法线扰动：不衰减则 150m 外每个像素都在噪声格子间跳，
       * 远水面变成一片闪烁白噪点（showcase 实测的"碎冰"）。 */
      float atten = 1.0 / (1.0 + dist * 0.09 + dist * dist * 0.0008);

      float e = 0.42;
      float dhdx = (surface(p + vec2(e, 0.0), uTime) - surface(p - vec2(e, 0.0), uTime)) / (2.0 * e);
      float dhdz = (surface(p + vec2(0.0, e), uTime) - surface(p - vec2(0.0, e), uTime)) / (2.0 * e);

      /* 涟漪扩散：三处固定源各自生一个向外跑的高斯环带。叠加进法线扰动
       * 而不是单独打亮——环带改反射/碎金的方向，才像"水在动"而不是
       * "屏幕上画了个圈"。幅度出生最强、随半径二次衰减（能量摊薄）。 */
      for (int i = 0; i < 3; i++) {
        vec2 rc = uRipples[i].xy;
        vec2 dv = p - rc;
        float d = length(dv);
        if (d > 3.6 || d < 1e-3) continue;
        float life = fract(uTime / 7.5 + uRipples[i].z);
        float r = 0.35 + life * 2.9;
        float sig = 0.30;
        float band = exp(-pow((d - r) / sig, 2.0));
        float amp = (1.0 - life) * (1.0 - life) * 0.24;
        float g = band * (-2.0 * (d - r) / (sig * sig)) * amp;
        dhdx += (dv.x / d) * g;
        dhdz += (dv.y / d) * g;
      }

      float fres = pow(1.0 - clamp(dot(vec3(0.0, 1.0, 0.0), viewDir), 0.0, 1.0), 2.5);
      vec3 col = mix(uDeep, uShallow, fres * 0.85);
      col = mix(col, uSky, fres * 0.45);

      /* 太阳碎金：宽反光打底 + 高次碎金。全强度法线管碎金，夜里 uSunIntensity
       * 0.15 + 月色（与天空 moonK 同判据），白天日路自动变淡蓝月路。 */
      vec3 N = normalize(vec3(-dhdx * 1.55 * atten, 1.0, -dhdz * 1.55 * atten));
      vec3 L = normalize(uSunDir);
      vec3 H = normalize(viewDir + L);
      float nh = max(dot(N, H), 0.0);
      /* 仰角补偿：月路亮度随掠射角变化，低仰角按比例收（showcase S32） */
      float elevK = mix(0.55, 1.0, smoothstep(0.08, 0.45, uSunDir.y));
      col += uSunColor * pow(nh, 26.0) * 0.045 * uSunIntensity;
      col += uSunColor * pow(nh, 420.0) * 3.2 * uSunIntensity * atten * elevK;

      float alpha = mix(0.72, 0.94, fres);
      gl_FragColor = vec4(col, alpha);
    }
  `;

  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    transparent: true,
    vertexShader: waterVert,
    fragmentShader: quality === 'low' ? waterFragSimple : waterFragRich,
  });
  waterMat.side = THREE.DoubleSide; // 条带按河道走向生成，面朝向不固定

  /** 沿河道中线铺水面条带（替代整块水平面：北江有江湾、支流走向各异）。
   *  centerAt(t) 返回中线点 {x,z}；条带顶点沿切向法线左右展开，恒定高度 y。 */
  function riverRibbon(centerAt, t0, t1, halfWidth, y, steps = 90) {
    const posArr = [];
    const idx = [];
    for (let i = 0; i <= steps; i++) {
      const t = t0 + ((t1 - t0) * i) / steps;
      const c = centerAt(t);
      const a = centerAt(Math.max(t0, t - 1));
      const b = centerAt(Math.min(t1, t + 1));
      let nx = -(b.z - a.z);
      let nz = b.x - a.x;
      const len = Math.hypot(nx, nz) || 1;
      nx /= len;
      nz /= len;
      posArr.push(c.x - nx * halfWidth, y, c.z - nz * halfWidth);
      posArr.push(c.x + nx * halfWidth, y, c.z + nz * halfWidth);
      if (i < steps) {
        const k = i * 2;
        idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, waterMat);
    mesh.renderOrder = 1;
    return mesh;
  }

  // 主河·北江（东西向，含江湾段；槽深 13，水面 -4.4 与原河一致）。
  // 半宽 34 与河谷切槽口对齐（切槽 smooth(d,8,34)）：水沿延伸到槽口外被地形
  // 盖住，水线自然落在槽深 = 水面处；半宽 24 时 d∈[24,34] 有一条宽达 10m 的
  // 干河床滩地（批3 评审发现）。
  scene.add(riverRibbon((t) => ({ x: t, z: NORTH_RIVER(t) }), -380, 380, 34, -4.4));
  // 支流（南 → 北汇入北江；水面与主河同高避免汇口台阶，上游没入南岭山体；
  // 半宽 14 与支流槽口 smooth(d,4,14) 对齐，同上防干滩）
  for (const t of TRIBS) {
    scene.add(riverRibbon((s) => ({ x: t.x(s), z: s }), t.joinZ - 22, 300, 14, -4.4, 60));
  }

  /* ==========================================================================
   * 3. 天空 —— showcase 全套（视觉合并批3）
   *
   * 渐变天空、地平线雾带、日盘（limb darkening）、月盘+月海、星空、云层
   * 全在 env-sky 这一个 shader 里——原来的独立 sunMesh/moonMesh/星空 Points
   * 全部下线。与 PMREM env 烘焙共用 skyState（updateSky 里逐帧填），
   * 天空和反射环境光永远同源；月盘出现条件 uSunIntensity<1 与水面月路同判据。
   * ========================================================================== */
  const visibleSky = createSky(1600);
  scene.add(visibleSky.mesh);

  /* ==========================================================================
   * 4. 城墙
   * ========================================================================== */
  const merlonMatrices = [];
  const _q = new THREE.Quaternion();
  const _m4 = new THREE.Matrix4();
  const _v3 = new THREE.Vector3();
  const _s3 = new THREE.Vector3(1, 1, 1);

  /* ==========================================================================
   * 城门楼合批设施（视觉合并批4）
   *
   * <p>六个门楼 × 数十个构件，逐个 mesh add 会白吃上百 draw call；构件几何乘上
   * 门楼世界矩阵后按材质入桶，末尾每桶 mergeGeometries 成 1 个 mesh（8 桶）。
   * 门洞与城墙几何一律不动——collision.ts 的穿门/挡墙断言依赖它们。</p>
   * ========================================================================== */
  const gateGeo = createGateBuckets();
  /** 匾额面片（每面一张独立贴图，合不了批）与檐灯世界坐标 */
  const gateSigns: THREE.Mesh[] = [];
  const gateLanternPos: THREE.Vector3[] = [];
  /** 有门名的门楼锚点（x/z + 门外朝向），供"最近门楼"那盏点光逐帧就位 */
  const gateAnchors: { x: number; z: number; yaw: number }[] = [];
  /**
   * 门楼檐灯的实际照明（只此一盏，逐帧移到最近的门楼）。
   *
   * <p>檐灯本身是 MeshBasicMaterial + 溢光壳，只"看着亮"不照别人；四个门外各挂
   * 一盏点光会让所有材质的灯数常量翻倍（实测吃 3~4fps），而四门外相距 180m，
   * 同一时刻只可能靠近一座——一盏跟着最近门楼走，视觉等价、开销一份。</p>
   */
  const gateLight = new THREE.PointLight(0xffa060, 0, 34, 2);
  gateLight.name = 'gate-light';
  scene.add(gateLight);

  /* ---- S9/P1 门楼资产：四座外城门楼用 Blender 模型（城台→两坡顶→鸱吻整塔）。
   * 匾额（i18n 金字）与檐下灯笼仍走程序化合批。low 档不换模，结构照建。 ---- */
  const GATE_MODEL_ASSETS: Record<string, { url: string }> = {
    南薰門: { url: `${import.meta.env.BASE_URL.replace(/\/+$/, '')}/assets/models/gate-tower.glb` },
    望江門: { url: `${import.meta.env.BASE_URL.replace(/\/+$/, '')}/assets/models/gate-tower.glb` },
    朝陽門: { url: `${import.meta.env.BASE_URL.replace(/\/+$/, '')}/assets/models/gate-tower.glb` },
    鯨津門: { url: `${import.meta.env.BASE_URL.replace(/\/+$/, '')}/assets/models/gate-tower.glb` },
  };
  const gateModelEntries: { matrix: THREE.Matrix4 }[] = [];
  /* 门楼装配的产出全部落到同一个 sink 上（几何桶 / 匾额 / 檐灯 / 锚点 / 换模待办），
     实现在 city-gate.ts，末尾统一合批。 */
  const gateSink = {
    buckets: gateGeo,
    signs: gateSigns,
    lanternPos: gateLanternPos,
    anchors: gateAnchors,
    modelEntries: gateModelEntries,
  };
  const buildGateTower = (x, z, yaw, scale, roofBucket, name) =>
    buildGateTowerImpl(gateSink, { quality, modelAssets: GATE_MODEL_ASSETS }, x, z, yaw, scale, roofBucket, name);


  const cityGroup = new THREE.Group();
  cityGroup.name = 'static-city';
  scene.add(cityGroup);

  // 外城（尺度来自 city-layout.json）
  // gateW 取 GATE_HALF × 2：视觉门洞与 collision.ts 的门洞分段必须同宽，
  // 否则会出现「看得见门、走不过去」的经典静默缺陷。
  const OUTER = CITY_GEOMETRY.outerWall;
  /* 城墙合批的两种材质：砖面与整石面（外城/内城/皇城共用） */
  const cityWallMats = { wall: matWall, ashlar: matAshlar };
  const cityWallBatch = createWallBatch(cityWallMats);
  /* 城墙三段（外城/内城/皇城）共用同一条装配口径：位置参数顺序固定在
     city-wall.ts 的 WallSideOptions，这里只补材质桶与垛口桶的默认值。 */
  const buildWall = (
    half,
    height,
    thick,
    along,
    sign,
    gateW,
    gateH,
    batch,
    frame,
    sink = merlonMatrices,
  ) =>
    buildWallSide({
      half,
      height,
      thick,
      along,
      sign,
      gateW,
      gateH,
      batch,
      frame,
      merlonSink: sink,
    });
  buildWall(OUTER, 10, 3.2, 'x', -1, GATE_HALF.outer * 2, 9.2, cityWallBatch);
  buildWall(OUTER, 10, 3.2, 'x', 1, GATE_HALF.outer * 2, 9.2, cityWallBatch);
  buildWall(OUTER, 10, 3.2, 'z', -1, GATE_HALF.outer * 2, 9.2, cityWallBatch);
  buildWall(OUTER, 10, 3.2, 'z', 1, GATE_HALF.outer * 2, 9.2, cityWallBatch);
  /* 四座外城门：指北针以 -Z 为北（小地图口径），故南 +Z、北 -Z、东 +X、西 -X。
   * yaw 必须把门楼局部 +Z 转到"门外"，匾额与檐灯才朝向城外。
   *
   * 匾额题字**刻意不随界面语言变**：繁体门名是建筑本体的一部分，就像故宫的匾额
   * 不会因为导览语言换成英文而改写；英文名走提示条、传送门面板与城图（见
   * city-terms 的『南薰門 → Nanxun Gate』）。四字竖排改横向英文会撑破匾面。 */
  buildGateTower(0, OUTER, 0, 1.0, 'roofOuter', '南薰門');
  buildGateTower(0, -OUTER, Math.PI, 1.0, 'roofOuter', '望江門');
  buildGateTower(OUTER, 0, Math.PI / 2, 1.0, 'roofOuter', '朝陽門');
  buildGateTower(-OUTER, 0, -Math.PI / 2, 1.0, 'roofOuter', '鯨津門');

  // 内城
  const INNER = CITY_GEOMETRY.innerWall;
  buildWall(INNER, 8, 2.4, 'x', -1, GATE_HALF.inner * 2, 7.2, cityWallBatch);
  buildWall(INNER, 8, 2.4, 'x', 1, GATE_HALF.inner * 2, 7.2, cityWallBatch);
  buildWall(INNER, 8, 2.4, 'z', -1, GATE_HALF.inner * 2, 7.2, cityWallBatch);
  buildWall(INNER, 8, 2.4, 'z', 1, GATE_HALF.inner * 2, 7.2, cityWallBatch);
  cityWallBatch.flush(cityGroup);
  buildGateTower(0, INNER, 0, 0.78, 'roofInner', null);
  buildGateTower(0, -INNER, Math.PI, 0.78, 'roofInner', null);

  // 四座外城门楼批量换模：GLB 到达后按材质并成 ~7 个大 mesh（4 塔 × 7 材质只占 7 DC）
  if (gateModelEntries.length) {
    /* 材质换名：GLB 里的 wall/ashlar/red… 直接换成城里的共享材质。
       城台墙身因此和两侧城墙共用 matWall（同一张砖纹、同一个颜色），
       不再是一块浅灰纯色板；压顶、台明换 matAshlar。
       UV 按世界坐标重铺（每 4 米一循环），砖缝才和两侧墙接得上。 */
    const gateModelMats = {
      wall: matWall,
      ashlar: matAshlar,
      red: matRed,
      red_dark: matRedDark,
      wood: matWood,
      gold: matGold,
      roof: M(0x2f6b5f, { roughness: 0.55, metalness: 0.18 }),
    };
    loadModelBatch(
      GATE_MODEL_ASSETS['南薰門'].url,
      gateModelEntries,
      cityGroup,
      gateModelMats,
      TEX_METERS,
    );
  }

  /* ---- 门楼合批收口（批4）：每材质桶并成 1 个 mesh ---- */
  {
    const gateMats = {
      wall: matWall,
      ashlar: matAshlar,
      stone: matStone,
      red: matRed,
      redDark: matRedDark,
      wood: matWood,
      gold: matGold,
      board: M(0x2b1f19, { roughness: 0.52, metalness: 0.05 }),
      roofOuter: M(0x2f6b5f, { roughness: 0.55, metalness: 0.18 }),
      roofInner: M(0x3f5f78, { roughness: 0.55, metalness: 0.18 }),
    };
    for (const [key, list] of Object.entries(gateGeo)) {
      if (!list.length) continue;
      const merged = mergeGeometries(list, false);
      list.forEach((geo) => geo.dispose());
      const mesh = new THREE.Mesh(merged, gateMats[key]);
      mesh.name = `gate-${key}`;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      cityGroup.add(mesh);
    }
    gateSigns.forEach((sign) => cityGroup.add(sign));

    /* 檐下灯笼：24 盏两个 InstancedMesh（灯体 + 溢光壳）。材质复用御道灯笼的
     * matLantern/matLanternGlow——它们每帧按昼夜改色与不透明度，门楼灯自动跟着亮。 */
    if (gateLanternPos.length) {
      const bodyGeo = new THREE.SphereGeometry(0.44, 10, 8);
      bodyGeo.scale(1, 1.18, 1);
      const glowGeo = new THREE.SphereGeometry(1.35, 8, 6);
      const bodies = new THREE.InstancedMesh(bodyGeo, matLantern, gateLanternPos.length);
      const glows = new THREE.InstancedMesh(glowGeo, matLanternGlow, gateLanternPos.length);
      const lanternMat = new THREE.Matrix4();
      gateLanternPos.forEach((p, i) => {
        lanternMat.makeTranslation(p.x, p.y, p.z);
        bodies.setMatrixAt(i, lanternMat);
        glows.setMatrixAt(i, lanternMat);
      });
      bodies.instanceMatrix.needsUpdate = true;
      glows.instanceMatrix.needsUpdate = true;
      bodies.name = 'gate-lanterns';
      glows.name = 'gate-lantern-glows';
      cityGroup.add(bodies, glows);
    }
  }

  // 垛口合批（外城 + 内城；皇城的在皇城墙建完后单独 flush，见 §5）
  flushMerlons(merlonMatrices, cityGroup, cityWallMats);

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

  /**
   * 建造一座宫殿。
   * @param cfg 坐标、面宽/进深、配色、朝向与缩放（取自 city-layout.json）
   */
  /* 殿宇几何见 palace.ts（换模失败与 low 档的兜底形态）；这里只固定工厂口径：
     盒体与材质必须走城里的 box()/M()，否则砖石纹与相邻建筑对不上。 */
  const createPalace = (cfg) =>
    createPalaceImpl(cfg, {
      box,
      material: M,
      plaqueTexture,
      stone: matStone,
      gold: matGold,
    });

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
    const royalMerlons = [];
    const royalWallBatch = createWallBatch(cityWallMats);
    for (const [along, sign] of [
      ['x', -1],
      ['x', 1],
      ['z', -1],
      ['z', 1],
    ]) {
      buildWall(
        R,
        12,
        2.6,
        along,
        sign,
        GATE_HALF.royal * 2,
        8.5,
        royalWallBatch,
        true,
        royalMerlons,
      );
    }
    royalWallBatch.flush(palaceGroup);
    flushMerlons(royalMerlons, palaceGroup, cityWallMats);
  }

  // 主殿：数枢殿 → 核心数据（参数来自 city-layout.json）
  const mainHall = createPalace({
    nodeKey: MAIN_HALL.nodeKey,
    x: MAIN_HALL.x,
    z: MAIN_HALL.z,
    w: MAIN_HALL.w,
    d: MAIN_HALL.d,
    name: MAIN_HALL.name,
    roof: MAIN_HALL.roof,
    body: MAIN_HALL.body,
    scale: MAIN_HALL.scale,
    yaw: MAIN_HALL.yaw,
  });
  palaceGroup.add(mainHall);

  // S9/P2 资产换模登记：全部殿宇按 nodeKey 查注册表，同文件实例合并成一批
  const swapByUrl = createSwapBatch();
  const swap = (nodeKey: string | undefined, yaw: number, x: number, z: number, g: THREE.Group) =>
    regSwap(swapByUrl, nodeKey, yaw, x, z, g);
  swap(MAIN_HALL.nodeKey, MAIN_HALL.yaw, MAIN_HALL.x, MAIN_HALL.z, mainHall);

  // 皇城内配殿
  SIDE_HALLS.forEach((hall) => {
    const g = createPalace({
      nodeKey: hall.nodeKey,
      x: hall.x,
      z: hall.z,
      w: hall.w,
      d: hall.d,
      name: hall.name,
      roof: hall.roof,
      body: hall.body,
      scale: hall.scale,
      yaw: hall.yaw,
    });
    palaceGroup.add(g);
    swap(hall.nodeKey, hall.yaw, hall.x, hall.z, g);
  });

  /* ---- 内城十二坊（对应业务子系统，坐标与配色来自 city-layout.json） ---- */
  const RING_R = CITY_GEOMETRY.ringRoadRadius;
  const palaces = [];
  PALACES.forEach((p) => {
    const g = createPalace({
      nodeKey: p.nodeKey,
      x: p.x,
      z: p.z,
      w: p.w,
      d: p.d,
      name: p.name,
      roof: p.roof,
      body: p.body,
      scale: p.scale,
      yaw: p.yaw,
    });
    palaceGroup.add(g);
    palaces.push({ ...p, group: g });
    swap(p.nodeKey, p.yaw, p.x, p.z, g);
  });

  // S9/P3：殿前石狮——皇城主殿 + 八中枢配殿门前成对摆放（纯装饰，不进碰撞；
  // 18 尊 ×364 tris 按 stone/mane 两材质合批只占 2 DC；low 档不摆）。
  if (quality !== 'low') {
    const lionEntries: { matrix: THREE.Matrix4 }[] = [];
    const addLions = (x: number, z: number, yaw: number, scale: number, d: number, w: number) => {
      const door = (d / 2) * scale + 1.5;
      for (const sx of [-1, 1]) {
        // y=2.6*scale：殿前台基高度——狮子原点在地面，不放台基面上会整尊埋进台基
        const local = new THREE.Matrix4()
          .makeScale(scale, scale, scale)
          .setPosition(sx * (w * 0.28 * scale + 0.6), 2.6 * scale, door); // 2.6=台基高（与 createPalace baseH 同构）
        lionEntries.push({
          matrix: new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z).multiply(local),
        });
      }
    };
    addLions(MAIN_HALL.x, MAIN_HALL.z, MAIN_HALL.yaw, MAIN_HALL.scale, MAIN_HALL.d, MAIN_HALL.w);
    SIDE_HALLS.forEach((h) => addLions(h.x, h.z, h.yaw, h.scale, h.d, h.w));
    loadModelBatch(`${MODEL_BASE}/lion.glb`, lionEntries, palaceGroup);
  }

  // S9/P2：全城殿宇批量换模（low 档不加载，e2e 路径零变化；失败静默兑底）
  if (quality !== 'low') {
    mountSwapBatch(swapByUrl, palaceGroup);
  }

  /* ---- 坊墙 + 坊门（十二坊各一圈矮墙，朝圆心一侧开坊门挂匾额） ----
   *
   * 坊门只开朝圆心那一面：四个正方位是御道，坊若四面开口，站在环路上看不出
   * 「这是一坊」；只留一个正门，绕城一周时每坊都是"墙—门—墙"的节奏，才有街区感。
   * 墙高 3m 低于宫殿台基（2.6m）+ 殿身，不挡视线，只做分界。
   */
  {
    const WALL_H = DISTRICT_WALL.height;
    const WALL_T = DISTRICT_WALL.thick;
    const GATE_HALF_W = DISTRICT_WALL.gateHalf; // 坊门洞半宽
    const postGeo = new THREE.BoxGeometry(0.9, 6.2, 0.9);
    const lintelGeo = new THREE.BoxGeometry(1, 1, 1); // 下面按坊宽缩放

    DISTRICTS.forEach((dst) => {
      const g = new THREE.Group();
      g.position.set(dst.x, 0, dst.z);
      g.rotation.y = dst.yaw;

      const HW = dst.halfW;
      const HD = dst.halfD;
      const sideW = HW - GATE_HALF_W; // 南面门洞两侧墙段的宽度

      // 北 / 西 / 东 三面整段，南面按门洞切两段
      const segs = [
        { x: 0, z: -HD, w: HW * 2, d: WALL_T },
        { x: -HW, z: 0, w: WALL_T, d: HD * 2 },
        { x: HW, z: 0, w: WALL_T, d: HD * 2 },
        { x: -(GATE_HALF_W + sideW / 2), z: HD, w: sideW, d: WALL_T },
        { x: GATE_HALF_W + sideW / 2, z: HD, w: sideW, d: WALL_T },
      ];
      for (const s of segs) {
        const seg = box(s.w, WALL_H, s.d, matWall);
        seg.position.set(s.x, WALL_H / 2, s.z);
        g.add(seg);
        // 压顶：一道深色薄檐，远看能读出"这是墙不是方块"
        const cap = box(s.w + 0.35, 0.28, s.d + 0.35, matWallDark, false);
        cap.position.set(s.x, WALL_H + 0.14, s.z);
        g.add(cap);
      }

      // 坊门：两根门柱 + 门楣
      for (const sx of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, matStone);
        post.position.set(sx * GATE_HALF_W, 3.1, HD);
        post.castShadow = true;
        post.receiveShadow = true;
        g.add(post);
      }
      const lintel = new THREE.Mesh(lintelGeo, matStone);
      lintel.scale.set(GATE_HALF_W * 2 + 2.0, 0.9, 1.1);
      lintel.position.set(0, 6.75, HD);
      lintel.castShadow = true;
      lintel.receiveShadow = true;
      g.add(lintel);

      // 匾额：挂在门楣下方，朝圆心
      const plaque = new THREE.Mesh(
        new THREE.PlaneGeometry(4.6, 1.7),
        new THREE.MeshBasicMaterial({ map: plaqueTexture(dst.name), transparent: true }),
      );
      plaque.position.set(0, 5.85, HD - 0.6);
      g.add(plaque);

      districtGroup.add(g);
    });
  }

  /* ==========================================================================
   * 6. 道路 / 灯笼 / 传送门
   * ========================================================================== */
  // 环形路：12 坊落在 r=76 的环上，环带宽 22（相邻坊巷约 21m），
  // 路面压在坊台基之下，只露出坊间与坊门前的那一截。
  {
    const ring = new THREE.Mesh(new THREE.RingGeometry(RING_R - 11, RING_R + 11, 96), matRoad);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    ring.receiveShadow = true;
    scene.add(ring);

    // 皇城外的一圈前广场环路（贴皇城墙起 8m 宽）
    const plaza = CITY_GEOMETRY.royalWall;
    const innerRing = new THREE.Mesh(new THREE.RingGeometry(plaza + 8, plaza + 16, 72), matRoad);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.06;
    innerRing.receiveShadow = true;
    scene.add(innerRing);
  }

  // 中轴御道：Stone 贴图独立材质（matRoad 本体不挂图，环路 RingGeometry UV 是
  // 圆盘映射会拉花）；长度随外城墙数据化（扩容后不能再用硬编码 176），UV 按比例平铺
  {
    const roadLen = (OUTER - 4) * 2;
    const matRoadTex = matRoad.clone();
    if (quality !== 'low') applyStoneMap(matRoadTex);
    const axisGeo = new THREE.PlaneGeometry(13, roadLen);
    const auv = axisGeo.attributes.uv;
    for (let i = 0; i < auv.count; i++) {
      auv.setXY(i, auv.getX(i) * (13 / 4), auv.getY(i) * (roadLen / 4));
    }
    const axis = new THREE.Mesh(axisGeo, matRoadTex);
    axis.rotation.x = -Math.PI / 2;
    axis.position.set(0, 0.07, 4);
    axis.receiveShadow = true;
    scene.add(axis);

    const crossGeo = new THREE.PlaneGeometry(13, roadLen);
    const cuv = crossGeo.attributes.uv;
    for (let i = 0; i < cuv.count; i++) {
      cuv.setXY(i, cuv.getX(i) * (13 / 4), cuv.getY(i) * (roadLen / 4));
    }
    const cross = new THREE.Mesh(crossGeo, matRoadTex);
    cross.rotation.x = -Math.PI / 2;
    cross.rotation.z = Math.PI / 2;
    cross.position.set(0, 0.065, 0);
    cross.receiveShadow = true;
    scene.add(cross);
  }

  // 灯笼：沿御道两侧，从外城南门内缘走到皇城与内城墙之间。
  // P3 改造：原来是每根灯柱 3 个独立 Mesh（≈120 DC），现全部实例化（≤5 DC），
  // 灯体几何异步升级为 GLB（纸罩/帽/流苏，tools/blender/build_props.py）。
  {
    // 皇城内（含广场）不放；内城墙带（墙心 ±10）也跳过，避免灯柱插在墙上
    const ROYAL_CLEAR = CITY_GEOMETRY.royalWall + 4;
    const INNER_LO = INNER - 10;
    const INNER_HI = INNER + 10;
    const GAP = 16;
    const count = Math.floor(((OUTER - 6) * 2) / GAP) + 1;
    const slots: [number, number][] = [];
    for (let i = 0; i < count; i++) {
      const z = OUTER - 6 - i * GAP;
      for (const s of [-1, 1]) {
        const px = s * 7.4;
        const az = Math.abs(z);
        if (az < ROYAL_CLEAR || (az > INNER_LO && az < INNER_HI)) continue;
        slots.push([px, z]);
      }
    }
    const poleGeo = new THREE.CylinderGeometry(0.11, 0.15, 4.6, 8);
    poleGeo.translate(0, 2.3, 0); // 底部锚点
    const ballGeo = new THREE.SphereGeometry(0.38, 12, 10);
    ballGeo.scale(1, 1.28, 1); // 原点=灯球挂点（y≈4.85），GLB 同原点
    const glowGeo = new THREE.SphereGeometry(1.15, 12, 10);
    const poles = new THREE.InstancedMesh(poleGeo, matWood, slots.length);
    const bodies = new THREE.InstancedMesh(ballGeo, matLantern, slots.length);
    const glows = new THREE.InstancedMesh(glowGeo, matLanternGlow, slots.length);
    poles.castShadow = true;
    slots.forEach(([px, z], i) => {
      _q.identity();
      _v3.set(px, 0, z);
      _s3.set(1, 1, 1);
      _m4.compose(_v3, _q, _s3);
      poles.setMatrixAt(i, _m4);
      _v3.set(px, 4.85, z);
      _m4.compose(_v3, _q, _s3);
      bodies.setMatrixAt(i, _m4);
      glows.setMatrixAt(i, _m4);
    });
    cityGroup.add(poles, bodies, glows);

    // GLB 升级（low 档不换，e2e 路径零变化）：paper 件换灯体几何、wood 件补挂帽/流苏。
    // 材质仍用共享 matLantern/matGlow——夜间点亮逻辑自动生效。
    if (quality !== 'low') {
      new GLTFLoader().load(
        `${MODEL_BASE}/lantern.glb`,
        (gltf) => {
          const byName = new Map<string, THREE.BufferGeometry[]>();
          gltf.scene.traverse((o) => {
            const mesh = o as THREE.Mesh;
            if (mesh.isMesh) {
              const name = (mesh.material as THREE.MeshStandardMaterial).name || '';
              const key = name.startsWith('paper') ? 'paper' : 'wood';
              const list = byName.get(key);
              if (list) list.push(mesh.geometry);
              else byName.set(key, [mesh.geometry]);
            }
          });
          const paper = byName.get('paper');
          if (paper?.length) {
            const merged = mergeGeometries(paper, false);
            if (merged) {
              bodies.geometry.dispose();
              bodies.geometry = merged;
            }
          }
          const wood = byName.get('wood');
          if (wood?.length) {
            const merged = mergeGeometries(wood, false);
            if (merged) {
              const caps = new THREE.InstancedMesh(merged, matWood, bodies.count);
              caps.name = 'prop-lantern-caps'; // e2e 诊断：存在即说明 GLB 升级回调已执行
              for (let i = 0; i < bodies.count; i++)
                (bodies.getMatrixAt(i, _m4), caps.setMatrixAt(i, _m4));
              caps.instanceMatrix.needsUpdate = true;
              cityGroup.add(caps);
            }
          }
        },
        undefined,
        () => {
          /* 加载失败静默：程序化椭球灯体兜底 */
        },
      );
    }
  }

  /* ---- 传送门 ----
   * P7：12 座 × 4 mesh = 48 DC → 4 DC。石台（共用 matStone）与地面辉光
   * （逐门色 → 顶点色）烘世界矩阵后各合并成 1 个 mesh；光环与旋转纹盘实例化
   * —— ring 每帧只写实例矩阵（脉动），disc 用 instanceColor 传色、aPhase 传
   * 相位，全局只剩一个 uTime uniform。原实现里 ring.rotation.z 转的是圆环
   * 对称轴、material.opacity 每帧写同值，都是死代码，不再保留。 */
  function createPortal(x, z, color, yaw) {
    return { x, z, color, yaw };
  }

  const portals = [];

  // 皇城传送门（数枢殿前，坐标来自 city-layout.json 的 portal.main）
  {
    const p = createPortal(MAIN_PORTAL.x, MAIN_PORTAL.z, MAIN_PORTAL.color, 0);
    portals.push({
      nodeKey: MAIN_PORTAL.nodeKey,
      name: MAIN_PORTAL.name,
      sub: MAIN_PORTAL.sub,
      x: MAIN_PORTAL.x,
      z: MAIN_PORTAL.z,
      route: MAIN_PORTAL.route,
      ...p,
      main: true,
    });
  }

  // 八方宫殿传送门（位置与光色在库里对应 sc_node_world.portal_*）
  palaces.forEach((pal) => {
    const p = createPortal(pal.portal.x, pal.portal.z, pal.portal.color, pal.yaw);
    portals.push({
      nodeKey: pal.nodeKey,
      name: pal.name,
      sub: pal.sub,
      x: pal.portal.x,
      z: pal.portal.z,
      route: pal.route,
      palace: pal,
      ...p,
    });
  });

  /* 传送门 mesh 装配：portal 数据收集完再建，48 DC → 4 DC（几何见 portals.ts） */
  const {
    ringMesh: portalRingMesh,
    discUTime: portalDiscUTime,
    ringBase: portalRingBase,
  } = buildPortals(scene, portals, matStone);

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
  const labelsRoot = document.getElementById('bww-labels');

  /* ---- 城内 NPC ---- */
  const npcs = createNpcs();
  npcs.group.name = 'bww-npcs';
  scene.add(npcs.group);

  const npcLabels = new Map();
  /** 名牌写的是人，语言一换就得重写；元素留着，只改文本 */
  function paintNpcLabels(): void {
    for (const n of npcs.list) {
      const el = npcLabels.get(n.def.id);
      if (!el) {
        continue;
      }
      el.innerHTML = `<b>${ct(n.def.name)}</b><span>${ct(n.def.role)}</span>`;
    }
  }
  for (const n of npcs.list) {
    const el = document.createElement('div');
    el.className = 'bww-nlabel';
    labelsRoot.appendChild(el);
    npcLabels.set(n.def.id, el);
  }
  paintNpcLabels();

  /* ---- 城民委托 ----
   * 状态机自己管存档（localStorage），这里只管三件事：把玩家位置喂进去、
   * 把头顶标记画对、把追踪面板刷新。 */
  const quests = createQuestSystem();

  /** 头顶委托标记：! 可接 · ? 可交 · · 进行中（只画状态，不带数字，远处也认得出） */
  function paintQuestMarks() {
    for (const n of npcs.list) {
      const el = npcLabels.get(n.def.id);
      if (!el) {
        continue;
      }
      const mine = quests.forGiver(n.def.id);
      let mark = '';
      let kind = '';
      if (mine.some((q) => quests.stateOf(q.id) === 'ready')) {
        mark = '?';
        kind = 'ready';
      } else if (mine.some((q) => quests.stateOf(q.id) === 'available')) {
        mark = '!';
        kind = 'offer';
      } else if (mine.some((q) => quests.stateOf(q.id) === 'active')) {
        mark = '·';
        kind = 'active';
      }
      let badge = el.querySelector('.bww-nlabel-quest');
      if (!mark) {
        badge?.remove();
        delete el.dataset.quest;
        continue;
      }
      if (!badge) {
        badge = document.createElement('div');
        badge.className = 'bww-nlabel-quest';
        el.appendChild(badge);
      }
      badge.textContent = mark;
      el.dataset.quest = kind;
    }
  }

  /* ---- 委托追踪面板（右侧、城图之下） ---- */
  const questHud = document.getElementById('bww-quest');
  /** questId -> 这一行的距离元素，每帧只改 textContent，不重建 DOM */
  const questHudRows = new Map();

  function renderQuestHud() {
    if (!questHud) {
      return;
    }
    questHudRows.clear();
    const list = quests.active();
    if (list.length === 0) {
      questHud.innerHTML = '';
      questHud.classList.remove('bww-show');
      return;
    }
    questHud.innerHTML = list
      .map((item) => {
        const goal = item.nextStep ? ct(item.nextStep.label) : ct('回去向委托人复命');
        return `<div class="bww-quest-row${item.nextStep ? '' : ' is-ready'}" data-quest-row="${item.quest.id}">
        <div class="bww-quest-row-top"><b>${ct(item.quest.title)}</b><i>${item.done}/${item.total}</i></div>
        <div class="bww-quest-row-goal">${goal}</div>
        <div class="bww-quest-row-dist" data-quest-dist="${item.quest.id}">—</div>
      </div>`;
      })
      .join('');
    questHud.classList.add('bww-show');
    for (const item of list) {
      const el = questHud.querySelector(`[data-quest-dist="${item.quest.id}"]`);
      if (el) {
        questHudRows.set(item.quest.id, { el, item });
      }
    }
  }

  /** 距离刷新节流：每帧改 DOM 文字没有意义，4Hz 足够读 */
  let questDistTimer = 0;
  function updateQuestHud(dt) {
    if (questHudRows.size === 0) {
      return;
    }
    questDistTimer -= dt;
    if (questDistTimer > 0) {
      return;
    }
    questDistTimer = 0.25;
    for (const row of questHudRows.values()) {
      const step = row.item.nextStep;
      // 可交时目标不再是地点，而是"人在哪儿"——所以改报委托人距离
      let tx = 0;
      let tz = 0;
      let ok = false;
      if (step) {
        tx = step.x;
        tz = step.z;
        ok = true;
      } else {
        const giver = npcs.list.find((n) => n.def.id === row.item.quest.giver);
        if (giver) {
          tx = giver.pos.x;
          tz = giver.pos.z;
          ok = true;
        }
      }
      if (!ok) {
        row.el.textContent = '';
        continue;
      }
      const d = Math.hypot(player.pos.x - tx, player.pos.z - tz);
      // 可交时不再报"还差多少米"，那句话已经没意义了
      // 距离每秒重算四遍，所以走 ctf 直接换模板 + 填数，不经过词表里再登记一条带数字的句子
      row.el.textContent = step
        ? ctf('还差 {dist} 米', { dist: Math.round(d) })
        : ctf('委托人 {dist} 米外', { dist: Math.round(d) });
    }
  }

  /** 接取/交付后统一收尾：标记、面板、对话里的卡片一起刷新 */
  function syncQuestUi() {
    paintQuestMarks();
    renderQuestHud();
    npcChat?.refreshQuests();
  }

  function questGiverName(npcId) {
    const name = npcs.list.find((n) => n.def.id === npcId)?.def.name;
    return ct(name ?? '委托人');
  }

  /** 交给问话面板的委托卡（面板只画，不做判断） */
  function questCardsFor(npcId) {
    const list = quests.active();
    return quests.forGiver(npcId).map((def) => {
      const state = quests.stateOf(def.id);
      const view = list.find((v) => v.quest.id === def.id);
      /* actionId 与 actionLabel 分开：文案随语言变（Accept / 接下此事），
         协议不能变——拿显示文案当动作标识，切一次语言按钮就点不动了。 */
      if (state === 'available') {
        return {
          id: def.id,
          title: ct(def.title),
          state: 'offer',
          text: ct(def.offer),
          actionLabel: ct('接下此事'),
          actionId: 'accept',
        };
      }
      if (state === 'ready') {
        return {
          id: def.id,
          title: ct(def.title),
          state: 'ready',
          text: ct(def.report),
          actionLabel: ct('回禀'),
          actionId: 'report',
          done: view ? view.done : def.steps.length,
          total: def.steps.length,
        };
      }
      const next =
        view && view.nextStep ? ctf('还差：{label}', { label: ct(view.nextStep.label) }) : '';
      return {
        id: def.id,
        title: ct(def.title),
        state: 'active',
        text: next,
        done: view ? view.done : 0,
        total: def.steps.length,
      };
    });
  }

  function handleQuestAction(npcId, questId, action) {
    const def = quests.defs.find((q) => q.id === questId);
    if (!def) {
      return;
    }
    if (action === 'accept') {
      quests.accept(questId);
      showToast(
        ctf('接下委托 · {title}', { title: ct(def.title) }),
        ctf('{count} 处要走 · 右键点地即可前往', { count: def.steps.length }),
      );
      npcChat?.say(ct('路上留神。都走完了回来找我。'));
      whaleSay(
        ctf('接着了：{title}。头一处是「{label}」。', {
          title: ct(def.title),
          label: ct(def.steps[0].label),
        }),
      );
    } else if (action === 'report') {
      quests.complete(questId);
      npcChat?.say(ct(def.done));
      showToast(ctf('委托已成 · {title}', { title: ct(def.title) }), ct(def.reward));
      whaleSay(
        ctf('{name}把「{reward}」给主公了。', {
          name: questGiverName(npcId),
          reward: ct(def.reward),
        }),
      );
    }
    syncQuestUi();
  }

  /* ---- 推进：每帧喂位置，达成一步给一次回执 ---- */
  function updateQuests(dt) {
    const events = quests.tick(player.pos.x, player.pos.z);
    for (const ev of events) {
      if (ev.kind === 'step') {
        showToast(ctf('委托 · {title}', { title: ct(ev.quest.title) }), `${ct(ev.label)} ✓`);
      } else {
        showToast(
          ctf('委托可回禀 · {title}', { title: ct(ev.quest.title) }),
          ctf('回去找{name}复命', { name: questGiverName(ev.quest.giver) }),
        );
      }
    }
    if (events.length > 0) {
      syncQuestUi();
    }
    updateQuestHud(dt);
  }

  /* ---- 城中声景 ----
   * 浏览器禁止无手势播放，所以这里只建对象不出声，等第一次按键/点击再 unlock。
   * 天气环境床先按当前天气设好目标值，解锁那一刻起就在正确音量上。 */
  const audio = createWorldAudio();
  audio.setWeather(world.weather);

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

  /** 由 id 派生稳定的形象差异，避免所有人长一样 */
  function hashOf(value: string): number {
    let hash = 0;
    for (let i = 0; i < value.length; i++) {
      hash = (hash * 31 + value.charCodeAt(i)) | 0;
    }
    return Math.abs(hash);
  }

  /**
   * 其他玩家按 id 增量维护：联机模式下 peers 会随进出场景变化，
   * 早期把数组与模型一一绑定（静态 map）在有人进场时就会漏人。
   */
  const peerRigs = new Map();
  function createPeerRig(peer) {
    const seed = hashOf(peer.id);
    const rig = createAvatar({
      ...DEFAULT_AVATAR,
      name: peer.name,
      robe: peer.robe,
      hairStyle: seed % 3,
      accessory: seed % 2 === 0 ? 1 : 0,
      beard: seed % 5 === 0,
    });
    rig.group.name = 'bww-peer';
    scene.add(rig.group);
    const el = document.createElement('div');
    el.className = 'bww-nlabel is-peer';
    // 昵称来自 WS 下行、可被其他玩家自设，只能走 textContent；
    // 用 innerHTML 拼字符串会让 `<svg onload=...>` 这类昵称在本机执行脚本。
    const nameEl = document.createElement('b');
    nameEl.textContent = ct(peer.name);
    const stateEl = document.createElement('span');
    stateEl.textContent = ct('在线');
    el.append(nameEl, stateEl);
    labelsRoot.appendChild(el);
    return { peer, rig, el, nameEl };
  }

  /**
   * 重画他人名牌。
   *
   * <p>名字**照常过 ct()**：系统给的假路人（云中客 / 阿箬）在词表里有英文名，
   * 真人昵称查不到词条就原样保留——「查不到即原文」这条规则让两者共用一条路径，
   * 不必给 PeerState 加一个 "isFake" 标记。</p>
   */
  function paintPeerLabels(): void {
    for (const item of peerRigs.values()) {
      item.nameEl.textContent = ct(item.peer.name);
    }
  }

  function syncPeerRigs(dt) {
    const alive = new Set();
    for (const peer of channel.peers) {
      alive.add(peer.id);
      let item = peerRigs.get(peer.id);
      if (!item) {
        item = createPeerRig(peer);
        peerRigs.set(peer.id, item);
      }
      item.peer = peer;
      const gh = terrainHeight(peer.x, peer.z);
      item.rig.group.position.set(peer.x, gh, peer.z);
      item.rig.group.rotation.y = peer.yaw;
      item.rig.update(dt, peer.speed);
    }
    for (const [id, item] of peerRigs) {
      if (!alive.has(id)) {
        // 离场即回收角色几何/材质，否则长时间运行下显存会随进出次数单调上涨。
        item.rig.dispose();
        scene.remove(item.rig.group);
        item.el.remove();
        peerRigs.delete(id);
      }
    }
  }

  /* ---- 城图 ---- */
  const minimapCanvas = document.getElementById('bww-minimap');
  const minimap = minimapCanvas ? createMinimap(minimapCanvas) : null;
  const mapPanel = document.getElementById('bww-map-panel');
  let mapVisible = true;

  function toggleMap() {
    mapVisible = !mapVisible;
    if (mapPanel) {
      mapPanel.classList.toggle('bww-hidden', !mapVisible);
    }
    if (mapVisible) {
      requestAnimationFrame(() => minimap?.resize());
    }
  }

  const minimapPortals = portals.map((p) => ({ x: p.x, z: p.z, color: p.color }));
  const minimapPalaces = palaces.map((p) => ({ x: p.x, z: p.z }));
  let mapTick = 0;

  function updateMinimap() {
    if (!minimap || !mapVisible) {
      return;
    }
    /* 殿内不画城图：玩家坐标在城池外 600 米，画出来只会是一个跑到边框外的点 */
    if (indoorActive) {
      return;
    }
    mapTick++;
    if (mapTick % 3 !== 0) {
      return;
    }
    minimap.render({
      player: { x: player.pos.x, z: player.pos.z, yaw: player.yaw },
      portals: minimapPortals,
      palaces: minimapPalaces,
      npcs: npcs.list.map((n) => ({ x: n.pos.x, z: n.pos.z })),
      peers: channel.peers.map((p) => ({ x: p.x, z: p.z })),
    });
  }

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

  /* ---- 殿前牌坊：八殿各挂一块，写该殿所辖系统的实况 ---- */
  const glyphs = createGlyphs(PALACES, terrainHeight);
  scene.add(glyphs.group);

  /* ---- 数据厅（S3）：只读数据走 WebGL 层，数据全部来自上面这套 metrics 采集 ----
     把 GlyphCard 映射成厅配置。tone 取该牌所有指标里最"严重"的一档（bad>warn>good>flat），
     没有指标时跟状态走——这样厅名匾下的状态灯与该殿牌坊永远同色。 */
  let dataHall = null;
  const hallTone = (card) => {
    const order = { flat: 0, good: 1, warn: 2, bad: 3 };
    let tone = 'flat';
    for (const m of card.metrics) {
      if (order[m.tone ?? 'flat'] > order[tone]) tone = m.tone ?? 'flat';
    }
    if (card.metrics.length === 0) {
      if (card.state === 'unreachable') tone = 'bad';
      else if (card.state === 'stale' || card.state === 'denied') tone = 'warn';
    }
    return tone;
  };
  const palaceName = (nodeKey) => {
    const palace = PALACES.find((p) => p.nodeKey === nodeKey);
    return cityName(nodeKey, palace?.name ?? nodeKey);
  };
  /* 契约概览（S4）覆盖：只替换登记在 OVERVIEW_HALLS 里的殿，其余仍是 S3 的 metrics 口径。
     概览没数时不覆盖——回落 metrics，而不是把厅变成空壳（宁可显示旧口径的真数）。 */
  const overviewHallData = new Map();
  const mapHallData = () => {
    const rows = [...metrics.cards.values()].map((card) => {
      const row = {
        nodeKey: card.nodeKey,
        name: palaceName(card.nodeKey),
        sub: PALACES.find((p) => p.nodeKey === card.nodeKey)?.sub ?? card.nodeKey,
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
  const renderHallHint = (nodeKey) => {
    if (nodeKey === null) return;
    const hallName = palaceName(nodeKey);
    showToast(`${hallName} · ${ct('数据厅')}`, ct('← → 切厅 · Esc 出厅 · 30s 自动刷新'));
  };

  const metrics = createWorldMetrics(PALACES, {
    // 与问话共用同一套令牌/权限来源；debug 注入的令牌也让牌坊受益
    getToken: () => debugToken() ?? opts.getToken?.() ?? null,
    getPermissions: opts.getPermissions,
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
  let hallRefreshTimer = null;
  const stopHallRefresh = () => {
    if (hallRefreshTimer !== null) {
      window.clearInterval(hallRefreshTimer);
      hallRefreshTimer = null;
    }
  };
  const startHallRefresh = () => {
    stopHallRefresh();
    void metrics.refresh();
    hallRefreshTimer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      void metrics.refresh();
    }, 30_000);
  };
  const onHallEngaged = (nodeKey) => {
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

  dataHall = createDataHall({
    scene,
    camera,
    domElement: renderer.domElement,
    getFollowPose: () => ({ position: followPos.clone(), target: followTarget.clone() }),
    onEngagedChange: onHallEngaged,
  });
  dataHall.setData(mapHallData());

  /* 契约概览采集（S4）：与城池采集共用令牌/权限来源，只覆盖已接入的殿。
     进出厅时与 metrics 交替启停，避免同一批数字被刷两遍。 */
  const hallOverview = createHallOverview({
    palaces: PALACES,
    mainHall: { nodeKey: MAIN_HALL.nodeKey, name: MAIN_HALL.name, sub: '总控' },
    getToken: () => debugToken() ?? opts.getToken?.() ?? null,
    getPermissions: opts.getPermissions,
    onChange: (halls) => {
      halls.forEach((hall, nodeKey) => overviewHallData.set(nodeKey, hall));
      dataHall?.setData(mapHallData());
    },
  });

  const brain = createWorldBrain({
    getToken: () => debugToken() ?? opts.getToken?.() ?? null,
    getPermissions: opts.getPermissions,
  });
  const chatEl = document.getElementById('bww-chat-panel');
  const npcChat: NpcChatHandle | null = chatEl
    ? mountNpcChat(chatEl, {
        brain,
        // 面板只负责画：能不能接、能不能交，全由 quests 状态机说了算
        quests: (npcId) => questCardsFor(npcId),
        onQuestAction: (npcId, questId, action) => handleQuestAction(npcId, questId, action),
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
  paintQuestMarks();
  renderQuestHud();

  /** 正在对话的 NPC：停步并转身看向玩家 */
  let talkingId = null;
  function setTalking(id) {
    talkingId = id;
    for (const n of npcs.list) {
      n.hold = id === n.def.id;
    }
  }

  function nearestNpc(maxDist = 5.2) {
    let best = null;
    let bestDist = maxDist;
    for (const n of npcs.list) {
      const d = Math.hypot(player.pos.x - n.pos.x, player.pos.z - n.pos.z);
      if (d < bestDist) {
        bestDist = d;
        best = n;
      }
    }
    return best;
  }

  function talkToNearestNpc() {
    if (!npcChat) {
      return;
    }
    const npc = nearestNpc();
    if (!npc) {
      showToast(ct('四下无人'), ct('走近城民再按 F 交谈'));
      return;
    }
    const persona = npcPersona(npc.def);
    // 他手上有事交代时，开场白不能还是那句寒暄：
    // 可回禀就说交付那句，进行中就说催问那句——否则玩家得自己在面板里找按钮
    const mine = quests.forGiver(npc.def.id);
    const ready = mine.find((q) => quests.stateOf(q.id) === 'ready');
    const active = mine.find((q) => quests.stateOf(q.id) === 'active');
    if (ready) {
      persona.greeting = ready.report;
    } else if (active) {
      persona.greeting = active.remind;
    }
    npcChat.open(persona);
  }

  function talkToPet() {
    npcChat?.open(PET_PERSONA);
  }

  /* ---- NPC 搭话 ---- */
  let npcTalkCooldown = 0;
  const npcSayTimers = new Set();

  function updateNpcTalk(dt) {
    npcTalkCooldown -= dt;
    // 正在问话：别让本地台词插进面板，也免得气泡跟着人走
    if (npcTalkCooldown > 0 || disposed || npcChat?.isOpen()) {
      return;
    }
    for (const n of npcs.list) {
      const d = Math.hypot(player.pos.x - n.pos.x, player.pos.z - n.pos.z);
      if (d > 5.2) {
        continue;
      }
      const el = npcLabels.get(n.def.id);
      if (el) {
        let say = el.querySelector('.bww-nlabel-say');
        if (!say) {
          say = document.createElement('div');
          say.className = 'bww-nlabel-say';
          el.appendChild(say);
        }
        /* 走近时城民自己嘟囔的那句也要翻译：词条在 city-terms（lines 与身份同表） */
        say.textContent = ct(n.def.lines[Math.floor(Math.random() * n.def.lines.length)]);
        el.classList.add('is-talking');
        const timer = window.setTimeout(() => {
          el.classList.remove('is-talking');
          npcSayTimers.delete(timer);
        }, 4200);
        npcSayTimers.add(timer);
      }
      npcTalkCooldown = 10;
      return;
    }
  }

  /* ---- 每帧推进 NPC 与其他玩家 ---- */
  function updateActors(dt) {
    npcs.update(dt, terrainHeight);
    channel.update(dt);
    syncPeerRigs(dt);
    updateNpcTalk(dt);
    // 对话对象转身面向玩家（hold 状态下 npc.update 不再改朝向，这里接管）
    if (talkingId) {
      const npc = npcs.list.find((n) => n.def.id === talkingId);
      if (npc) {
        const yaw = Math.atan2(player.pos.x - npc.pos.x, player.pos.z - npc.pos.z);
        npc.yaw = yaw;
        npc.handle.group.rotation.y = yaw;
      }
    }
    updateTalkHint();
  }

  /* ---- 走近提示：按 F 交谈 ---- */
  const talkHint = document.getElementById('bww-talk-hint');
  function updateTalkHint() {
    if (!talkHint) {
      return;
    }
    const npc = npcChat?.isOpen() ? null : nearestNpc();
    if (npc) {
      talkHint.innerHTML = ctf('按 <b>F</b> 与 {name} 交谈', {
        name: `<span>${ct(npc.def.name)}</span>`,
      });
      talkHint.classList.add('bww-show');
    } else {
      talkHint.classList.remove('bww-show');
    }
  }

  /* ---- 名字标签投影 ---- */
  const _labelV = new THREE.Vector3();
  function projectLabel(el, x, y, z, maxDist = 58) {
    _labelV.set(x, y, z);
    const dist = camera.position.distanceTo(_labelV);
    const p = _labelV.project(camera);
    if (p.z > 1 || dist > maxDist) {
      setLabelOpacity(el, '0');
      return;
    }
    const w = renderer.domElement.clientWidth;
    const h = renderer.domElement.clientHeight;
    const sx = (p.x * 0.5 + 0.5) * w;
    const sy = (-p.y * 0.5 + 0.5) * h;
    el.style.transform = `translate(-50%,-100%) translate(${sx}px,${sy}px)`;
    const fade = 1 - Math.max(0, dist - maxDist * 0.65) / (maxDist * 0.35);
    setLabelOpacity(el, String(clamp(fade, 0.12, 1)));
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
    for (const n of npcs.list) {
      const el = npcLabels.get(n.def.id);
      if (el) {
        projectLabel(el, n.pos.x, n.pos.y + 2.95, n.pos.z);
      }
    }
    for (const item of peerRigs.values()) {
      const gh = terrainHeight(item.peer.x, item.peer.z);
      projectLabel(item.el, item.peer.x, gh + 2.95, item.peer.z, 50);
    }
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
  const keys = new Set();
  let dragging = false;
  let lastPointer = { x: 0, y: 0 };

  /** 焦点在输入类控件上时，键盘事件不参与世界操作 */
  function isTypingTarget(target) {
    if (!(target instanceof HTMLElement)) {
      return false;
    }
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
  }

  renderer.domElement.addEventListener('pointerdown', (e) => {
    // 拖拽本身也是用户手势，顺手解锁音频（否则第一次听到声音要等到按键）
    kickAudio();
    // 右键是"设目的地"，不参与转视角；否则右键一按就顺手把镜头也拖歪了
    if (e.button === 2) {
      return;
    }
    dragging = true;
    lastPointer = { x: e.clientX, y: e.clientY };
    renderer.domElement.setPointerCapture(e.pointerId);
  });
  renderer.domElement.addEventListener('pointerup', (e) => {
    dragging = false;
    if (renderer.domElement.hasPointerCapture(e.pointerId)) {
      renderer.domElement.releasePointerCapture(e.pointerId);
    }
  });
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastPointer.x;
    const dy = e.clientY - lastPointer.y;
    lastPointer = { x: e.clientX, y: e.clientY };
    cam.yaw -= dx * 0.005;
    cam.pitch = clamp(cam.pitch + dy * 0.0035, 0.08, 1.15);
  });
  renderer.domElement.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      /* 屏风接管相机期间不准变焦：屏风铺满视野时，用户在纸面外滚两下
         会把 cam.dist 改掉，退出屏风的瞬间镜头突然弹到另一个距离。 */
      if (screens.isControlling()) return;
      cam.dist = clamp(cam.dist + e.deltaY * 0.014, 8, 48);
    },
    { passive: false },
  );

  /* 右键 = 设目的地。
   * 落点用射线与 y=0 平面求交：城内 terrainHeight 恒为 0（缓坡权重从 96 米外才起），
   * 所以这个平面在可达范围内就是地面本身；点在牌坊/宫殿顶上也能落到它脚下的广场。 */
  const pickRay = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const pickNdc = new THREE.Vector2();
  const pickHit = new THREE.Vector3();

  renderer.domElement.addEventListener('contextmenu', (e) => {
    // 不拦就会弹浏览器菜单——游戏里右键变成"另存为图片"，等于这个功能不存在
    e.preventDefault();
    kickAudio();
    /* 殿内不做点地寻路：射线打的是城外 y=0 的地面，落点在几百米外，
       寻路网格与室内墙盒也不是同一套，算出来的路一定走不通。 */
    if (indoorActive) {
      return;
    }
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    pickNdc.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    pickRay.setFromCamera(pickNdc, camera);
    if (!pickRay.ray.intersectPlane(groundPlane, pickHit)) {
      // 视线打不到地面（相机接近平视且点在上半屏）：不动，别把落点算到身后去
      return;
    }
    setWalkTarget(pickHit.x, pickHit.z);
  });

  on(window, 'keydown', (e) => {
    kickAudio();
    // 问话面板的输入框本身是 typing target：Esc 要能整块收起，而不是只让输入框失焦
    if (e.code === 'Escape' && npcChat?.isOpen()) {
      npcChat.close();
      return;
    }
    // 喊话面板同理：Esc 收面板（输入框有焦点时也要整块收起）
    if (e.code === 'Escape' && sayPanel?.isOpen()) {
      sayPanel.close();
      return;
    }
    // 面板输入中不劫持按键，否则在姓名框里打 W 会驱动角色走路
    if (isTypingTarget(e.target)) {
      if (e.code === 'Escape' && e.target instanceof HTMLElement) {
        e.target.blur();
      }
      return;
    }
    /* 数据厅内：方向键/A/D 切厅、Esc 出厅，先于行走与面板快捷键消费掉，
       否则按 ← 切厅的同时角色也会横移（厅在 y=400，位移看不见但状态会脏）。 */
    if (dataHall?.isActive() && dataHall.handleKey(e.code)) {
      return;
    }
    /* 殿内 Esc = 出殿。必须在"停步/收面板"之前判定：站在厅里按 Esc，
       玩家要的是出去，不是把自动寻路的标记擦掉。贴脸看屏风时 Esc 由屏风层
       在捕获阶段截走（它 stopPropagation），所以这里只在非贴脸时生效。 */
    if (e.code === 'Escape' && indoorActive && !screens.isControlling()) {
      exitHall();
      return;
    }
    keys.add(e.code);
    /* 进入数据厅（S3）：按 V 开第一厅。玩家若站在某殿坊前，优先开那一厅。 */
    if (e.code === 'KeyV') {
      /* 殿内不开数据厅：两者都是"室内场景"，同时激活会出现两间厅叠在一起 */
      if (indoorActive) return;
      let idx = 0;
      const keys = [...metrics.cards.keys()];
      let best = Infinity;
      for (let i = 0; i < PALACES.length; i++) {
        const p = PALACES[i];
        const at = keys.indexOf(p.nodeKey);
        if (at < 0) continue;
        const dist = Math.hypot(player.pos.x - p.x, player.pos.z - p.z);
        if (dist < best) {
          best = dist;
          idx = at;
        }
      }
      dataHall?.open(idx);
      return;
    }
    if (e.code === 'KeyE') {
      /* 屏风优先于传送门：玩家既然已经站到屏风前，想做的就是看这块屏风。
         没有近处屏风时才回到"开传送门"的旧行为。 */
      if (nearbyScreen) {
        nearbyScreen.enter();
      } else if (!indoorActive) {
        /* 城门楼（S5/T5.10）：E 在这里仍然是"过门"（开传送门列表），
           但先补一句解释——否则站在门洞里按 E 弹出一张殿宇清单，
           会被读成"门楼里还藏着一座殿"，而它其实只是通道。 */
        if (nearbyGate) {
          showToast(
            ctf('城门楼 · {name}', { name: ct(nearbyGate.spec.name) }),
            ct(nearbyGate.spec.duty),
          );
        }
        togglePortalPanel();
      }
    }
    /* 入殿：Enter 是"推门而入"，与 E（阅卷）分开，两者在屏风前可以并存 */
    if (e.code === 'Enter' && !indoorActive && !indoorBusy && nearbyHallEntry) {
      enterHall(nearbyHallEntry);
      return;
    }
    if (e.code === 'KeyF') talkToNearestNpc();
    if (e.code === 'KeyT') talkToPet();
    if (e.code === 'KeyG' && !indoorActive) toggleGuide();
    if (e.code === 'KeyQ' && !indoorActive) {
      closePortalPanel();
      charPanel?.close();
      npcChat?.close();
      sayPanel?.toggle();
    }
    if (e.code === 'Escape') {
      closePortalPanel();
      charPanel?.close();
      npcChat?.close();
      sayPanel?.close();
      // Esc 也是"停步"：自动寻路中按一下就停在原地（标记会跟着淡出）
      cancelAutoWalk('已停止寻路');
      // 导览中按 Esc 直接收工（不弹提示，HUD 消失本身就是反馈）
      if (guide.isActive()) {
        guide.stop();
        renderGuideHud();
      }
    }
    if (e.code === 'KeyR') {
      /* 视角复位：殿内回到"肩后看公案"的构图，不要复位成城外那套 16 米远 */
      cam.yaw = indoorActive ? player.yaw + Math.PI : 0;
      cam.pitch = indoorActive ? 0.3 : 0.44;
      cam.dist = indoorActive ? 4.6 : 16;
    }
    if (e.code === 'KeyC') {
      closePortalPanel();
      charPanel?.toggle();
    }
    if (e.code === 'KeyM') toggleMap();
    if (e.code === 'KeyN') toggleSound();
    const num = e.code.match(/^Digit([1-9])$/);
    if (num && !indoorActive) {
      const idx = Number(num[1]) - 1;
      if (portals[idx]) teleportTo(portals[idx]);
    }
  });
  on(window, 'keyup', (e) => keys.delete(e.code));
  on(window, 'blur', () => keys.clear());

  /* ==========================================================================
   * 12. 传送
   * ========================================================================== */
  const fadeEl = document.getElementById('bww-fade');
  let teleporting = false;

  function teleportTo(portal) {
    if (teleporting) return;
    teleporting = true;
    closePortalPanel();
    fadeEl.style.opacity = '1';
    audio.portal();
    setTimeout(() => {
      // 主门（数枢殿）落在门南侧、面朝北进皇城；宫殿门面向宫殿
      const yaw = portal.palace ? faceCenter(portal.x, portal.z) : Math.PI;
      // 落在传送门外侧
      const out = portal.palace
        ? {
            x: portal.x + Math.sin(portal.palace.yaw) * 6.5,
            z: portal.z + Math.cos(portal.palace.yaw) * 6.5,
          }
        : { x: portal.x, z: portal.z + 7 };
      player.pos.set(out.x, 0, out.z);
      player.yaw = yaw;
      player.speed = 0;
      cam.yaw = yaw + Math.PI;
      whale.position.set(out.x + 4, 4, out.z + 3);
      cam.dist = 13;
      cam.pitch = 0.55;
      showToast(
        ctf('已传送至 · {name}', { name: cityName(portal.nodeKey, portal.name) }),
        citySub(portal.nodeKey, portal.sub),
      );
      fadeEl.style.opacity = '0';
      setTimeout(() => {
        teleporting = false;
      }, 420);
    }, 420);
  }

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
    const ty = player.pos.y + 2.4 + cam.rise;
    const cp = Math.cos(cam.pitch);
    camera.position.set(
      player.pos.x + Math.sin(cam.yaw) * cam.dist * cp,
      ty + Math.sin(cam.pitch) * cam.dist,
      player.pos.z + Math.cos(cam.yaw) * cam.dist * cp,
    );
    camera.lookAt(player.pos.x, ty, player.pos.z);
  }

  /**
   * 入殿：遮罩 → 换一套世界（室内厅堂 + 室内碰撞 + 把该殿屏风搬进来）→ 落座 → 开遮罩。
   *
   * <p>屏风是<b>搬</b>进来的：同一面屏风、同一份页面与鉴权，只是换了个立处。
   * 出殿时按进殿前记下的坐标搬回去，玩家看到的就是"刚才那块屏风还在原处"。</p>
   */
  function enterHall(entry: HallEntry) {
    if (indoorActive || indoorBusy || teleporting || screens.isControlling()) {
      return;
    }
    indoorBusy = true;
    closePortalPanel();
    charPanel?.close();
    npcChat?.close();
    sayPanel?.close();
    cancelAutoWalk('入殿');

    indoorReturn = {
      x: player.pos.x,
      z: player.pos.z,
      yaw: player.yaw,
      camYaw: cam.yaw,
      camPitch: cam.pitch,
      camDist: cam.dist,
    };
    const screen = screenForHall(entry);

    fadeEl.style.opacity = '1';
    audio.portal();
    setTimeout(() => {
      indoorActive = true;
      indoorNodeKey = entry.nodeKey;

      /* 匾额按当前语言重画；色调取该殿屋顶色（殿外殿内是同一座殿，不该判若两处） */
      interior.present({
        nodeKey: entry.nodeKey,
        name: cityName(entry.nodeKey, entry.name),
        sub: citySub(entry.nodeKey, entry.sub),
        accent: entry.accent,
      });
      interior.group.visible = true;

      const spawn = interior.spawn();
      player.pos.set(spawn.x, INTERIOR_ORIGIN.y, spawn.z);
      player.yaw = spawn.yaw;
      player.speed = 0;
      /* 相机在玩家背后、略高一点：室内层高 7 米，pitch 0.28 / dist 5.2 时
         镜头在 3.4 米高、离屏风约 9 米，整个公案与屏风都在画面里。 */
      cam.yaw = spawn.yaw + Math.PI;
      cam.pitch = 0.28;
      cam.dist = 4.4;

      if (screen) {
        const c = screen.center();
        indoorScreen = { handle: screen, pos: [c.x, c.y, c.z], facing: screen.facing() };
        screen.move(
          [
            INTERIOR_ORIGIN.x + INTERIOR_SCREEN.x,
            INTERIOR_ORIGIN.y + INTERIOR_SCREEN.y,
            INTERIOR_ORIGIN.z + INTERIOR_SCREEN.z,
          ],
          0,
        );
      }

      /* 小鲸宝是"城里头顶那条鲸"，跟着进殿会穿墙；天象粒子（雨雪）也会跟着相机
         在室内生成。两者都只在城内有意义，进殿先隐掉。 */
      whale.visible = false;
      document.body.classList.add('bww-indoor');
      snapCamera();
      showToast(
        ctf('已入殿 · {name}', { name: cityName(entry.nodeKey, entry.name) }),
        screen ? ct('走近公案按 E 阅卷 · Esc 出殿') : ct('本殿暂无内页 · 四处看看 · Esc 出殿'),
      );
      fadeEl.style.opacity = '0';
      setTimeout(() => {
        indoorBusy = false;
      }, 420);
    }, 420);
  }

  /** 出殿：遮罩 → 回到进殿前的落脚点 → 屏风搬回原位 → 开遮罩 */
  function exitHall() {
    if (!indoorActive || indoorBusy) {
      return;
    }
    indoorBusy = true;
    /* 若正贴脸看屏风，先退回厅内，否则出殿后屏风还挂在平面化层上 */
    if (screens.isControlling()) {
      screens.exit();
    }
    fadeEl.style.opacity = '1';
    audio.portal();
    setTimeout(() => {
      indoorActive = false;
      indoorNodeKey = null;
      interior.group.visible = false;

      if (indoorReturn) {
        player.pos.set(indoorReturn.x, 0, indoorReturn.z);
        player.pos.y = terrainHeight(indoorReturn.x, indoorReturn.z);
        player.yaw = indoorReturn.yaw;
        cam.yaw = indoorReturn.camYaw;
        cam.pitch = indoorReturn.camPitch;
        cam.dist = indoorReturn.camDist;
        indoorReturn = null;
      }

      if (indoorScreen) {
        indoorScreen.handle.move(indoorScreen.pos, indoorScreen.facing);
        indoorScreen = null;
      }

      whale.visible = true;
      document.body.classList.remove('bww-indoor');
      snapCamera();
      fadeEl.style.opacity = '0';
      setTimeout(() => {
        indoorBusy = false;
      }, 420);
    }, 420);
  }

  /* ==========================================================================
   * 13. HUD
   * ========================================================================== */
  const hudTime = document.getElementById('bww-hud-time');
  const hudDate = document.getElementById('bww-hud-date');
  const petBubble = document.getElementById('bww-pet-bubble');
  const petText = document.getElementById('bww-pet-text');
  const portalHint = document.getElementById('bww-portal-hint');
  const portalPanel = document.getElementById('bww-portal-panel');
  const portalList = document.getElementById('bww-portal-list');
  const toast = document.getElementById('bww-toast');
  const toastTitle = document.getElementById('bww-toast-title');
  const toastSub = document.getElementById('bww-toast-sub');
  const hudOnline = document.getElementById('bww-hud-online');
  const guideHud = document.getElementById('bww-guide');

  /* 时辰 / 季候 / 天象词表与 HUD 文案见 hud-text.ts */

  let toastTimer = 0;
  function showToast(title, sub = '') {
    toastTitle.textContent = title;
    toastSub.textContent = sub;
    toast.classList.add('bww-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('bww-show'), 2600);
  }

  const WHALE_LINES = [
    '主公，皇城里的「数枢殿」今日灯火通明。',
    '户部那边账目已平，要不要去看看？',
    '我闻到河风了……城北的水面在发光呢。',
    '这里的四季，是我游过最好的风景。',
    '跨过传送门就能到别的宫殿，我帮你看着风向。',
    '若是找不到路，跟着我背上的光就行。',
    '城外的山，冬天会披上一层白。',
    '主公，走累了就在石阶上坐一会儿吧。',
  ];
  let whaleTimer = 6;
  function whaleSay(text) {
    petText.textContent = text;
    petBubble.classList.add('bww-show');
    clearTimeout(whaleSay.timer);
    whaleSay.timer = setTimeout(() => petBubble.classList.remove('bww-show'), 5200);
  }

  /* ---- 带路导览：小鲸宝领着绕八方宫署走一圈，最后进数枢殿 ---- */
  // 站点顺序直接用 PALACES 的既有顺序（就是传送门数字键 2–9 的顺序，天然是绕环一圈），
  // 末尾补数枢殿：八殿是并列的业务入口，先走完再看总账才讲得通。
  //
  // 站点表存**原文**（中文），显示用的 name/line 每次按当前语言现算：
  // 语言切换只改这两项，导览进度（第几站、走没走完）不受影响。
  const GUIDE_STOPS_ZH = [
    ...PALACES.map((p) => ({
      nodeKey: p.nodeKey,
      zhName: p.name,
      zhSub: p.sub,
      zhLine: GUIDE_LINES[p.nodeKey] ?? fallbackLine(p.name, p.sub),
      x: p.portal.x,
      z: p.portal.z,
    })),
    {
      nodeKey: MAIN_PORTAL.nodeKey,
      zhName: MAIN_PORTAL.name,
      zhSub: MAIN_PORTAL.sub,
      zhLine: GUIDE_LINES[MAIN_PORTAL.nodeKey] ?? fallbackLine(MAIN_PORTAL.name, MAIN_PORTAL.sub),
      x: MAIN_PORTAL.x,
      z: MAIN_PORTAL.z,
    },
  ];
  const GUIDE_STOPS = GUIDE_STOPS_ZH.map((stop) => ({
    nodeKey: stop.nodeKey,
    name: cityName(stop.nodeKey, stop.zhName),
    line: guideLine(
      stop.nodeKey,
      stop.zhLine,
      cityName(stop.nodeKey, stop.zhName),
      citySub(stop.nodeKey, stop.zhSub),
    ),
    x: stop.x,
    z: stop.z,
  }));

  /** 按当前语言重写站点名与讲解词（就地改，导览进度不动） */
  function relabelGuideStops() {
    GUIDE_STOPS_ZH.forEach((stop, i) => {
      const target = GUIDE_STOPS[i];
      target.name = cityName(stop.nodeKey, stop.zhName);
      target.line = guideLine(
        stop.nodeKey,
        stop.zhLine,
        target.name,
        citySub(stop.nodeKey, stop.zhSub),
      );
    });
  }

  const guide = createGuide(GUIDE_STOPS);

  function renderGuideHud() {
    if (!guideHud) {
      return;
    }
    const s = guide.status();
    if (!s.active) {
      guideHud.classList.remove('bww-show');
      return;
    }
    // 走完最后一站会立刻 done，index 已等于 total，夹一下避免显示「10/9」。
    // 文案写「下一站」而不是只写站名：到站瞬间进度已经指向下一站，而鲸鱼还在讲这一站，
    // 只写站名会出现「鲸鱼讲兵部、面板写翰林院」的错位，加个动词就不会误读了。
    const step = Math.min(s.index + 1, s.total);
    guideHud.innerHTML = `<b>${ctf('导览 {step}/{total}', { step, total: s.total })}</b><span>${ctf(
      '下一站 · {name}',
      { name: s.name },
    )}</span><i>${ct('按 G 结束')}</i>`;
    guideHud.classList.add('bww-show');
  }

  function toggleGuide() {
    if (guide.isActive()) {
      guide.stop();
      renderGuideHud();
      whaleSay(ct('那就先到这儿。主公想再走，按 G 唤我。'));
      return;
    }
    const intro = guide.start();
    if (intro) {
      whaleSay(ct(intro));
    }
    renderGuideHud();
  }

  // 传送面板
  function buildPortalList() {
    portalList.innerHTML = '';
    portals.forEach((p, i) => {
      const btn = document.createElement('button');
      btn.className = 'bww-portal-item';
      btn.innerHTML = `<span class="bww-pi-idx">${i + 1}</span>
      <span class="bww-pi-name">${cityName(p.nodeKey, p.name)}</span>
      <span class="bww-pi-sub">${citySub(p.nodeKey, p.sub)}</span>
      <button type="button" class="bww-pi-enter">${ct('进入 ›')}</button>`;
      btn.style.setProperty('--pc', `#${new THREE.Color(p.color).getHexString()}`);
      btn.addEventListener('click', () => teleportTo(p));
      const enterBtn = btn.querySelector('.bww-pi-enter');
      if (enterBtn) {
        enterBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          closePortalPanel();
          if (opts.poweredByQiankun) {
            opts.navigate(p.route);
          } else {
            showToast(ct('独立运行模式'), ct('2D 宫殿跳转需在平台基座内访问 /world'));
          }
        });
      }
      portalList.appendChild(btn);
    });
  }
  buildPortalList();

  function togglePortalPanel() {
    portalPanel.classList.toggle('bww-open');
  }
  function closePortalPanel() {
    portalPanel.classList.remove('bww-open');
  }

  // 传送门世界坐标标签
  const portalLabels = portals.map((p) => {
    const el = document.createElement('div');
    el.className = 'bww-plabel';
    const label = cityName(p.nodeKey, p.name);
    el.textContent = label;
    document.getElementById('bww-labels').appendChild(el);
    return {
      el,
      pos: new THREE.Vector3(p.x, 7.4, p.z),
      nodeKey: p.nodeKey,
      zhName: p.name,
      name: label,
    };
  });

  /* 工具栏 */
  uiRoot.querySelectorAll('[data-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const a = btn.dataset.action;
      if (a === 'lang') {
        // 切换只写共享偏好并广播；刷新统一由下面的订阅完成，避免两处重复拉接口
        setUiLanguage(getUiLanguage() === 'en-US' ? 'zh-CN' : 'en-US');
      }
      if (a === 'weather') {
        world.weather = (world.weather + 1) % 4;
        audio.setWeather(world.weather);
        showToast(ctf('天象 · {weather}', { weather: ct(WEATHER[world.weather]) }));
        refreshToolbarLabels();
      }
      if (a === 'season') {
        world.season = (world.season + 1) % 4;
        showToast(ctf('时节 · {season}', { season: ct(SEASONS[world.season]) }));
        refreshToolbarLabels();
        applySeason();
      }
      if (a === 'speed') {
        world.daySpeed = world.daySpeed > 1 / 100 ? 1 / 900 : 1 / 150;
        showToast(ct(world.daySpeed > 1 / 300 ? '时辰 · 常速' : '时辰 · 疾行'));
        refreshToolbarLabels();
      }
      if (a === 'portal') togglePortalPanel();
      if (a === 'pet') talkToPet();
      if (a === 'guide') {
        closePortalPanel();
        toggleGuide();
      }
      if (a === 'say') {
        closePortalPanel();
        charPanel?.close();
        npcChat?.close();
        sayPanel?.toggle();
      }
      if (a === 'char') {
        closePortalPanel();
        sayPanel?.close();
        charPanel?.toggle();
      }
      if (a === 'map') toggleMap();
      if (a === 'reset') {
        cam.yaw = 0;
        cam.pitch = 0.44;
        cam.dist = 16;
      }
      if (a === 'sound') toggleSound();
    });
  });

  /* 工具栏四块牌子（天象 / 时节 / 时辰 / 声音）的状态文案由城里托管：
     React 只留空按钮，避免语言切换重渲染时把"天象：雨"刷回 JSX 里的"天象：晴"。
     静音偏好存在 localStorage，重进页面时按钮也得跟上，否则写着"声：开"其实还是静音。 */
  function refreshToolbarLabels(): void {
    uiRoot.querySelectorAll('[data-action="weather"]').forEach((b) => {
      b.textContent = ctf('天象：{weather}', { weather: ct(WEATHER[world.weather]) });
    });
    uiRoot.querySelectorAll('[data-action="season"]').forEach((b) => {
      b.textContent = ctf('时节：{season}', { season: ct(SEASONS[world.season]) });
    });
    uiRoot.querySelectorAll('[data-action="speed"]').forEach((b) => {
      b.textContent = ct(world.daySpeed > 1 / 300 ? '时辰：常速' : '时辰：疾行');
    });
    uiRoot.querySelectorAll('[data-action="sound"]').forEach((b) => {
      b.textContent = ct(audio.isMuted() ? '声：静' : '声：开');
    });
  }
  refreshToolbarLabels();

  const seasonScratch = new THREE.Color();
  function applySeason() {
    const c = vegetation.colorSeason[world.season];
    for (let i = 0; i < vegetation.crowns.count; i++) {
      crownColor(c, i, seasonScratch);
      vegetation.crowns.setColorAt(i, seasonScratch);
    }
    if (vegetation.crowns.instanceColor) vegetation.crowns.instanceColor.needsUpdate = true;
    groundMat.color.setHex(SEASON_GROUND_TINT[world.season]);
  }

  /* ==========================================================================
   * 14. 昼夜与天气
   *
   * <p>日角、天光色、雾浓度、云量、星空强度的数学全在 climate.ts（纯函数，
   * 有单测）；这里只负责把一帧快照 copy 到灯光 / 雾 / envState / postfx 上。
   * ========================================================================== */
  const skyFrame = createSkyFrame();
  const LANTERN_BASE = new THREE.Color(LANTERN_BASE_COLOR);
  const LANTERN_LIT = new THREE.Color(LANTERN_LIT_COLOR);

  function updateSky() {
    const f = computeSky(skyFrame, world);
    world.sunDir.copy(f.sunDir);

    /* 平行光方向由 position→target 决定：位置只在阴影更新帧同步（见 animate
       的节流块）——若每帧移动灯光却不重渲阴影贴图，贴图内容会与灯位错位。 */
    sunLight.intensity = f.sunIntensity;
    sunLight.color.copy(f.sunColor);
    moonLight.position.copy(f.sunDir).multiplyScalar(-220);
    moonLight.intensity = f.moonIntensity;

    hemi.intensity = f.hemiIntensity;
    hemi.color.copy(f.hemiColor);

    scene.fog.color.copy(f.fogColor);
    scene.fog.density = f.fogDensity;

    // 灯笼夜间点亮
    matLantern.color.copy(LANTERN_BASE).lerp(LANTERN_LIT, f.lanternOn);
    matLanternGlow.opacity = 0.05 + f.lanternOn * 0.2;

    /* 门楼檐灯的照明：一盏点光跟到最近的门楼外侧，50m 内才点（超出即熄灭）。
     * 灯位取门楼中轴外 7m、高 13m——城台立面、匾额、门洞上沿都在照射角内。 */
    if (gateAnchors.length) {
      let bestD2 = Infinity;
      let best = null;
      for (const a of gateAnchors) {
        const d2 = (a.x - player.pos.x) ** 2 + (a.z - player.pos.z) ** 2;
        if (d2 < bestD2) {
          bestD2 = d2;
          best = a;
        }
      }
      const d = Math.sqrt(bestD2);
      if (best && d < 50) {
        gateLight.position.set(
          best.x + Math.sin(best.yaw) * 7,
          13,
          best.z + Math.cos(best.yaw) * 7,
        );
        gateLight.intensity = f.lanternOn * 120 * clamp(1 - d / 50, 0, 1);
      } else {
        gateLight.intensity = 0;
      }
    }

    waterUniforms.uSky.value.copy(f.horizon).multiplyScalar(1.0);
    visibleSky.mesh.position.copy(camera.position);

    /* ---------------------------------------------------------------- 渲染增强同步
     * 后处理昼夜风味 + IBL 节流重烘。IBL 接管漫射后 hemi 只补死角（上面已压到 0.06~0.2）。 */
    postfx.setBloom(f.bloom);
    postfx.setVignette(f.vignette);
    gradeShadowTint.copy(f.shadowTint);
    postfx.setTint(gradeShadowTint, gradeHighTint, f.tintBlend);

    /* ---------------------------------------------------- envState（批3 合并）
     * 可见天空与 PMREM env 共用一份快照：白天太阳方向烘日景，夜里换月亮方向——
     * env-sky 的 moonK 判据 uSunIntensity<1 会自动带月盘月海与星空，环境光与
     * 主天空永远同源。visibleSky 每帧 update（uniform 拷贝，开销可忽略）。 */
    envState.top.copy(f.top);
    envState.horizon.copy(f.horizon);
    envState.ground.copy(f.horizon).multiplyScalar(0.3);
    envState.sunDir.copy(f.envSunDir);
    envState.sunColor.copy(f.envSunColor);
    envState.sunIntensity = f.envSunIntensity;
    envState.stars = f.envStars;
    envState.haze = f.haze;
    envState.cloud = f.cloud;
    envState.cloudLight = f.cloudLight.getHex();
    envState.cloudShade = f.cloudShade.getHex();
    visibleSky.update(envState);
    visibleSky.tick(clock.t);

    /* 水面碎金/月路与天空同源：夜里 uSunIntensity 0.15 + 月色，碎金自动变月路 */
    waterUniforms.uSunDir.value.copy(envState.sunDir);
    waterUniforms.uSunColor.value.copy(envState.sunColor);
    waterUniforms.uSunIntensity.value = envState.sunIntensity;

    if (env && clock.t - lastEnvAt > envIntervalSec) {
      lastEnvAt = clock.t;
      scene.environment = env.update(envState);
      scene.environmentIntensity = f.environmentIntensity;
    }
  }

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

  /* ==========================================================================
   * 14.5 殿内（S9）：每座殿都能走进去
   *
   * <p>原来每殿只有"殿前一面屏风"——玩家永远站在院子里看数，殿只是一个
   * 挡路的实心体块。这里补上另一半：殿正面、屏风更外侧设一处门槛，
   * 按 <b>Enter</b> 进殿；殿内是一间可自由行走的厅堂（{@link createInterior}），
   * 该殿业务屏风被搬进公案之后，走近按 E 仍是同一块屏风、同一份鉴权，
   * 只是这次是"在殿里阅卷"。Esc 出殿，落回进殿前的位置。</p>
   *
   * <p><b>为什么门槛在屏风外侧：</b>屏风立在台基前 2 米，入殿点若与它重合，
   * E 键（阅卷）与 Enter（入殿）会互相抢；把门槛退到屏风外 7.5 米，
   * 玩家从御道走来先看到"可入殿"，再走近才切到"可阅卷"，两条动线不打架。</p>
   * ========================================================================== */
  interface HallEntry {
    nodeKey: string;
    name: string;
    sub: string;
    x: number;
    z: number;
    yaw: number;
    accent: number;
  }

  /** 门槛离台基外缘的距离（米）：屏风在 +2 米处，这里再退 7.5 米 */
  const ENTRY_GAP = 7.5;

  const HALL_ENTRIES: HallEntry[] = [];
  {
    const collect = (
      nodeKey: string,
      name: string,
      sub: string,
      x: number,
      z: number,
      yaw: number,
      halfZ: number,
      accent: number,
    ) => {
      const gap = halfZ + ENTRY_GAP;
      HALL_ENTRIES.push({
        nodeKey,
        name,
        sub,
        x: x + Math.sin(yaw) * gap,
        z: z + Math.cos(yaw) * gap,
        yaw,
        accent,
      });
    };
    for (const p of PALACES) {
      collect(p.nodeKey, p.name, p.sub, p.x, p.z, p.yaw, p.collider.halfZ, p.roof);
    }
    for (const h of [MAIN_HALL, ...SIDE_HALLS]) {
      collect(h.nodeKey, h.name, '', h.x, h.z, h.yaw, h.collider.halfZ, h.roof);
    }
  }

  const interior = createInterior(scene);
  /** 是否正在殿内（决定玩家碰撞、相机、天气、提示走哪一套） */
  let indoorActive = false;
  /** 进出殿过场中：过场期间吞掉再次触发，避免连按 Enter 把状态打乱 */
  let indoorBusy = false;
  /** 进殿前的落脚点：出殿要回到原处，而不是回到"殿门前的某个默认点" */
  let indoorReturn: {
    x: number;
    z: number;
    yaw: number;
    camYaw: number;
    camPitch: number;
    camDist: number;
  } | null = null;
  /** 被搬进殿内的那面屏风与原位（出殿要搬回去，含朝向） */
  let indoorScreen: {
    handle: ScreenHandle;
    pos: [number, number, number];
    facing: number;
  } | null = null;
  /** 当前所处的殿（探针与出殿提示用） */
  let indoorNodeKey: string | null = null;
  /** 每帧算出的"脚下最近的殿门槛"，供 Enter 与提示条用 */
  let nearbyHallEntry: HallEntry | null = null;

  /**
   * 屏风 id → 殿 nodeKey。
   *
   * <p><b>为什么不按"离入口最近"猜：</b>出生点两侧同时立着「入城须知」与
   * 「数枢殿总控」两块屏，二者到数枢殿门槛的距离相近；而内城坊的屏风与
   * 相邻坊的门槛也可能只差几米。位置猜测在单殿时永远是对的，在密集布局里
   * 会随机认错——而认错的后果是"进了户部，屏风上写的是兵部"。
   * 这里显式登记，新增一殿时在 setupScreens 里加一块屏风、在这张表里加一行。</p>
   */
  const SCREEN_HALL: Record<string, string> = {
    shushu: 'shushu-hall',
    'hubu-erp': 'hubu-hall',
    gongbu: 'gongbu-hall',
    libu: 'libu-hall',
    'libu-ritual': 'libu-ritual-hall',
    bingbu: 'bingbu-hall',
    xingtan: 'xingtan-hall',
    jiangzuo: 'jiangzuo-bureau',
    yingzao: 'yingzao-bureau',
    mengfu: 'mengfu-hall',
    xuanfu: 'xuanfu-court',
    hanlin: 'hanlin-academy',
    shibo: 'shibosi-hall',
    yuefang: 'yuefang-stage',
    yingxi: 'yingxi-stage',
    qingyi: 'qingyi-stage',
    youyi: 'youyi-stage',
    chuanxin: 'chuanxin-stage',
    yutu: 'yutu-stage',
    guanxing: 'guanxing-stage',
    zhinang: 'zhinang-stage',
    wenku: 'wenku-stage',
    shumi: 'shumi-hall',
    duzhi: 'duzhi-hall',
    cangshu: 'cangshu-hall',
    shichen: 'shichen-hall',
    zhengshi: 'zhengshi-hall',
    kaogong: 'kaogong-hall',
    tongzheng: 'tongzheng-hall',
    qiju: 'qiju-hall',
  };

  /** 取某殿的业务屏风；没有登记（如典籍阁、玉衡阁）返回 null */
  function screenForHall(entry: HallEntry): ScreenHandle | null {
    for (const [screenId, nodeKey] of Object.entries(SCREEN_HALL)) {
      if (nodeKey === entry.nodeKey) {
        return screens.get(screenId);
      }
    }
    return null;
  }

  /** 找离玩家最近的殿门槛（半径内） */
  function entryNear(x: number, z: number, radius: number): HallEntry | null {
    let best: HallEntry | null = null;
    let bestDist = radius;
    for (const e of HALL_ENTRIES) {
      const d = Math.hypot(e.x - x, e.z - z);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  /**
   * 寻路边界与 updatePlayer 里的 clamp 取同一个数（OUTER - 4）。
   * 若用更大的 WORLD_BOUND，A* 会把落点安排在贴墙外侧，玩家看着有标记却永远走不到。
   */
  const nav = createNavGrid(BLOCKERS, { bound: OUTER - 4 });
  const autoWalk = createAutoWalkState();

  /* ---- 目的地光环：落地一圈脉冲 + 一道淡光柱，让"点哪儿"有回执 ----
   * 尺寸是实机截图调出来的：最初 0.82~1.06 米、纯青色 0.9 的半透明环，
   * 在草地上几乎看不见（颜色被地面吃掉），等于没有反馈。现在做成"厚环 + 外发光"，
   * 外圈用 additive 混出光晕，远一点也认得出落点在哪。 */
  const markerMats = [];
  const markerRoot = new THREE.Group();
  markerRoot.visible = false;
  /** 造标记材质：基础透明度记在 userData 上，淡入淡出时按比例缩放（各层不同） */
  const mkMat = (baseOpacity, additive = false) => {
    const m = new THREE.MeshBasicMaterial({
      color: 0x9ff0ff,
      transparent: true,
      opacity: baseOpacity,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    m.userData.baseOpacity = baseOpacity;
    markerMats.push(m);
    return m;
  };
  const markerRing = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.26, 56), mkMat(0.9));
  markerRing.rotation.x = -Math.PI / 2;
  const markerHalo = new THREE.Mesh(new THREE.RingGeometry(1.3, 1.46, 56), mkMat(0.55, true));
  markerHalo.rotation.x = -Math.PI / 2;
  markerHalo.position.y = 0.01;
  const markerCore = new THREE.Mesh(new THREE.CircleGeometry(0.34, 28), mkMat(0.4));
  markerCore.rotation.x = -Math.PI / 2;
  markerCore.position.y = 0.02;
  const markerBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.44, 6, 16, 1, true),
    mkMat(0.2, true),
  );
  markerBeam.position.y = 3;
  markerRoot.add(markerRing, markerHalo, markerCore, markerBeam);
  scene.add(markerRoot);

  /** 标记透明度：出发淡入，抵达/取消淡出 */
  let markerFade = 0;

  function showMarker(x, z) {
    markerRoot.position.set(x, terrainHeight(x, z) + 0.04, z);
    markerRoot.visible = true;
    markerFade = 0.001;
  }

  function updateWalkMarker(dt) {
    if (!markerRoot.visible) {
      return;
    }
    const target = autoWalk.active ? 1 : 0;
    markerFade += (target - markerFade) * Math.min(1, dt * 6);
    if (!autoWalk.active && markerFade < 0.02) {
      markerRoot.visible = false;
      return;
    }
    const pulse = 1 + Math.sin(clock.t * 5) * 0.07;
    // 环是绕 x 轴躺平的，局部 x/y 就对应世界 x/z，所以缩 x/y 才是"绕地扩大"
    markerRing.scale.set(pulse, pulse, 1);
    markerHalo.scale.set(pulse, pulse, 1);
    markerRing.rotation.z += dt * 0.7;
    for (const m of markerMats) {
      m.opacity = m.userData.baseOpacity * markerFade;
    }
  }

  /* 自动行走状态机见 autowalk.ts（太近不起步 / 提前转向 / 按位移判卡住都有单测）；
     这里只把场景侧的玩家、导航、提示与落点光环绑定进去。 */
  const autoWalkDeps = {
    nav,
    toast: showToast,
    playerPos: () => ({ x: player.pos.x, z: player.pos.z }),
    playerSpeed: () => player.speed,
    showMarker,
  };
  const setWalkTarget = (x, z) => setWalkTargetImpl(autoWalkDeps, autoWalk, x, z);
  const cancelAutoWalk = (reason) => cancelAutoWalkImpl(autoWalkDeps, autoWalk, reason);
  const steerAutoWalk = (dt, dir) => steerAutoWalkImpl(autoWalkDeps, autoWalk, dt, dir);
  const updateAutoWalkGuard = (dt) => updateAutoWalkGuardImpl(autoWalkDeps, autoWalk, dt);

  /* ==========================================================================
   * 15. 主循环
   * ========================================================================== */
  const moveDir = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const camTarget = new THREE.Vector3();
  const tmpV = new THREE.Vector3();

  function updatePlayer(dt) {
    const forward = tmpV.set(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw));
    const right = new THREE.Vector3(-forward.z, 0, forward.x);

    moveDir.set(0, 0, 0);
    let manual = false;
    if (keys.has('KeyW') || keys.has('ArrowUp')) {
      moveDir.add(forward);
      manual = true;
    }
    if (keys.has('KeyS') || keys.has('ArrowDown')) {
      moveDir.sub(forward);
      manual = true;
    }
    if (keys.has('KeyA') || keys.has('ArrowLeft')) {
      moveDir.sub(right);
      manual = true;
    }
    if (keys.has('KeyD') || keys.has('ArrowRight')) {
      moveDir.add(right);
      manual = true;
    }

    // 一按方向键就交还控制权：自动寻路是"省手"，不是"接管"
    if (manual) {
      cancelAutoWalk('已切回手动');
    }
    const auto = !manual && steerAutoWalk(dt, moveDir);

    const running = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const maxSpeed = auto ? AUTO_SPEED : running ? 16 : 7.5;
    const moving = moveDir.lengthSq() > 0.001;
    if (moving) moveDir.normalize();

    const targetSpeed = moving ? maxSpeed : 0;
    player.speed = lerp(player.speed, targetSpeed, 1 - Math.exp(-dt * 9));

    if (moving) {
      const targetYaw = Math.atan2(moveDir.x, moveDir.z);
      let diff = targetYaw - player.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      player.yaw += diff * Math.min(1, dt * 12);
    }

    const step = player.speed * dt;
    player.pos.x += Math.sin(player.yaw) * step;
    player.pos.z += Math.cos(player.yaw) * step;

    // 城墙与建筑边界（简单推挤；freeRoam 为截图/探针用，正常玩法恒为城内钳位）
    if (indoorActive) {
      /* 殿内不套城池钳位（厅在 z=600，套上会被一帧拖回城外），
         改用室内墙盒推挤。地板高度是厅的局部 0，即驻地 y。 */
      resolveCollide(interior.blockers(), player.pos);
      player.pos.y = INTERIOR_ORIGIN.y;
    } else {
      const lim = freeRoam ? 1e4 : OUTER - 4;
      player.pos.x = clamp(player.pos.x, -lim, lim);
      player.pos.z = clamp(player.pos.z, -lim, lim);
      collide(player.pos);
      player.pos.y = terrainHeight(player.pos.x, player.pos.z);
    }

    // 走不动了就重算/放弃（必须在移动之后再判，否则第一帧就会被误判为卡住）
    if (auto) {
      updateAutoWalkGuard(dt);
    }

    // 世界频道上报（内部按 10Hz 节流；单机模式下只更新本地缓存）
    channel.report(player.pos.x, player.pos.z, player.yaw, player.speed);

    avatar.position.copy(player.pos);
    avatar.rotation.y = player.yaw;

    // 行走动画（姿态由 avatar 模块托管，含呼吸与静止张望）
    playerRig.update(dt, player.speed);
  }

  /** 建筑碰撞：几何全部由 collision 模块按布局生成，这里只保留调用点 */
  function collide(pos) {
    resolveCollide(indoorActive ? interior.blockers() : BLOCKERS, pos);
  }

  /** 相机避让：落入墙体/建筑缓冲区则视为阻挡（殿内换成室内墙盒，缓冲收到 0.4 米） */
  function camBlocked(x, z) {
    return indoorActive
      ? isCamBlocked(interior.blockers(), x, z, 0.4)
      : isCamBlocked(BLOCKERS, x, z);
  }

  /** 自由相机（截图评审用）：为真时 updateCamera 不再接管相机 */
  let freeCam = false;

  function updateCamera(dt) {
    if (freeCam) return;
    /* 殿内视线压低到 1.95 米：厅里要看的是公案与屏风（屏心 1.9 米），
       按城里的 2.4 米取景会把屏风顶出画面上沿。 */
    camTarget
      .copy(player.pos)
      .add(new THREE.Vector3(0, (indoorActive ? 1.95 : 2.4) + cam.rise, 0));
    const cp = Math.cos(cam.pitch);
    // 玩家在城内时，相机不允许越过外墙（避免城墙挡镜头）；殿内没有外墙，
    // 只按室内墙盒避让。两个分支的退出条件必须分开写，否则厅会被城池边界判成"外面"。
    let d = cam.dist;
    const targetInside = indoorActive || Math.max(Math.abs(camTarget.x), Math.abs(camTarget.z)) < OUTER - 2;
    if (targetInside) {
      for (let k = 0; k < 16; k++) {
        const px = camTarget.x + Math.sin(cam.yaw) * d * cp;
        const pz = camTarget.z + Math.cos(cam.yaw) * d * cp;
        const outOfCity = indoorActive ? false : Math.max(Math.abs(px), Math.abs(pz)) >= OUTER - 2.5;
        if (!camBlocked(px, pz) && !outOfCity) break;
        d *= 0.8;
      }
    }
    camPos.set(
      camTarget.x + Math.sin(cam.yaw) * d * cp,
      camTarget.y + Math.sin(cam.pitch) * d,
      camTarget.z + Math.cos(cam.yaw) * d * cp,
    );
    // 不穿地
    const gh = terrainHeight(camPos.x, camPos.z) + 1.6;
    if (camPos.y < gh) camPos.y = gh;

    camera.position.lerp(camPos, 1 - Math.exp(-dt * 9));
    camera.lookAt(camTarget);
    /* 记下这一帧的跟随位姿：退出屏风时按它插值回去。
       不重算一遍是因为 updateCamera 里有一整套相机避让（不穿墙、不入地），
       复刻一份必然出现"两处算法不一致"的经典故障。 */
    followPos.copy(camera.position);
    followTarget.copy(camTarget);
  }

  function updateWhale(dt) {
    const t = clock.t;
    const idle = whaleIdlePose(t);
    const guiding = guide.isActive();

    // 导览时鲸鱼不再是"跟着玩家"，而是"领着玩家"：先飞到该站等，主公到了再讲解、再走下一站
    let tick = null;
    if (guiding) {
      tick = guide.update(player.pos.x, player.pos.z, whale.position.x, whale.position.z);
      if (tick.signal) {
        whaleSay(tick.signal.stop.line);
        renderGuideHud();
        if (tick.signal.kind === 'done') {
          showToast(ct('导览结束'), ct('八方宫署走完，往后主公自己认路'));
        }
      }
    }

    const target = new THREE.Vector3();
    if (guiding && tick?.target) {
      const gx = tick.target.x;
      const gz = tick.target.z;
      target.set(gx, terrainHeight(gx, gz) + 3.2, gz);
    } else {
      const off = new THREE.Vector3(3.0, 3.1, 2.6).applyAxisAngle(Y_AXIS, player.yaw);
      target.copy(player.pos).add(off);
    }
    target.y += idle.bob;

    whale.position.lerp(target, 1 - Math.exp(-dt * 2.6));

    // 朝向：领路时朝目标飞，平时的朝向仍看着主公
    const faceX = guiding && tick?.target ? target.x : player.pos.x;
    const faceZ = guiding && tick?.target ? target.z : player.pos.z;
    const desired = Math.atan2(faceX - whale.position.x, faceZ - whale.position.z);
    let diff = desired - whale.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    whale.rotation.y += diff * Math.min(1, dt * 2.4);

    whale.rotation.z = idle.roll;
    whale.rotation.x = idle.pitch;
    whaleTail.rotation.x = idle.tail;

    // 定时说话：导览中闭嘴，否则闲聊会把讲解词顶掉
    if (guiding) {
      return;
    }
    whaleTimer -= dt;
    if (whaleTimer <= 0) {
      whaleTimer = 16 + Math.random() * 12;
      if (Math.random() < 0.7)
        whaleSay(ct(WHALE_LINES[Math.floor(Math.random() * WHALE_LINES.length)]));
    }
  }

  const _pulseMat = new THREE.Matrix4();
  const _pulseVec = new THREE.Vector3();
  function updatePortals(dt) {
    let nearest = null;
    let nearestDist = 1e9;
    portalDiscUTime.value += dt * 1.6;
    for (let i = 0; i < portals.length; i++) {
      const p = portals[i];
      // 脉动只写实例矩阵：原逐 mesh scale/rotation 降为 1 次 draw call 内的矩阵更新
      const s = 1 + Math.sin(clock.t * 2 + i) * 0.03;
      _pulseVec.setScalar(s);
      _pulseMat.copy(portalRingBase[i]).scale(_pulseVec);
      portalRingMesh.setMatrixAt(i, _pulseMat);

      const d = Math.hypot(player.pos.x - p.x, player.pos.z - p.z);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = p;
      }
      p.near = d < 9;
    }
    portalRingMesh.instanceMatrix.needsUpdate = true;
    /* 这里只记"最近的传送门是谁"，不再直接写提示条：
       提示条只有一条，谁该占它由 updateInteractionHint 统一裁决。 */
    nearestPortal = nearest;
    nearestPortalDist = nearestDist;
  }

  /* 交互提示条的唯一裁决者（S5/T5.10 收口）。
     优先级：屏风（4.6m）> 传送门（7m）> 城门楼（11m）。
     三条都写同一块 #bww-portal-hint，各自 if 就写会在同一帧里互相覆盖——
     旧写法靠"后调用的赢"，加第三条时必然打起来，索性一次算完。 */
  /* 提示条的唯一写入口（S8 性能批）：四条分支全走这里，状态与 HTML 都不变就
     不碰 DOM——以前贴近屏风时每帧重写 innerHTML，等于每帧一次重解析。 */
  let hintShownCache: boolean | null = null;
  let hintHtmlCache = '';

  function setPortalHint(show: boolean, html: string) {
    if (show !== hintShownCache) {
      portalHint.classList.toggle('bww-show', show);
      hintShownCache = show;
    }
    if (show && html !== hintHtmlCache) {
      portalHint.innerHTML = html;
      hintHtmlCache = html;
    }
  }

  function updateInteractionHint() {
    if (screens.isControlling()) {
      nearbyScreen = null;
      nearbyGate = null;
      nearbyHallEntry = null;
      setPortalHint(false, '');
      return;
    }

    /* 殿内：只剩两条提示——阅卷 / 出殿。传送门、城门楼、导览在殿里都无意义，
       一并清空，免得玩家在厅里看到"按 E 打开传送门"却找不到门。 */
    if (indoorActive) {
      nearbyScreen = screens.nearest(player.pos.x, player.pos.z, 4.6);
      nearbyHallEntry = null;
      nearbyGate = null;
      if (nearbyScreen) {
        const title = nearbyScreen.el.querySelector('.bws-title')?.textContent ?? ct('屏风');
        setPortalHint(
          true,
          ctf('按 <b>E</b> 阅卷 · {title}', { title: `<span>${title}</span>` }),
        );
      } else {
        setPortalHint(true, ct('WASD 游览 · 走近公案按 <b>E</b> 阅卷 · <b>Esc</b> 出殿'));
      }
      return;
    }

    /* 门槛在屏风外侧 7.5 米：先看到"可入殿"，再走近才切到"可阅卷"。
       两者同时命中时不抢提示，合并成一条——玩家站在屏风前也能直接进殿。 */
    nearbyHallEntry = entryNear(player.pos.x, player.pos.z, 6.5);
    nearbyScreen = screens.nearest(player.pos.x, player.pos.z, 4.6);
    if (nearbyScreen) {
      const title = nearbyScreen.el.querySelector('.bws-title')?.textContent ?? ct('屏风');
      const base = ctf('按 <b>E</b> 或点击进入 · {title}', {
        title: `<span>${title}</span>`,
      });
      setPortalHint(true, nearbyHallEntry ? `${base} &nbsp;·&nbsp; ${ct('按 <b>Enter</b> 入殿')}` : base);
      nearbyGate = null;
      return;
    }
    if (nearbyHallEntry) {
      const entryName = `<span>${cityName(nearbyHallEntry.nodeKey, nearbyHallEntry.name)}</span>`;
      /* 传送门就落在殿门槛半径内（户部实测两者只差 2.5 米）：只报"入殿"，
         玩家不知道脚下还能按 E 开传送门；两条都成立时并列写出来。 */
      const portalHere = nearestPortal && nearestPortalDist < 7;
      setPortalHint(
        true,
        portalHere
          ? ctf('按 <b>Enter</b> 入殿 · 按 <b>E</b> 打开传送门 · {name}', { name: entryName })
          : ctf('按 <b>Enter</b> 入殿 · {name}', { name: entryName }),
      );
      nearbyGate = null;
      return;
    }
    if (nearestPortal && nearestPortalDist < 7) {
      setPortalHint(
        true,
        ctf('按 <b>E</b> 打开传送门 · {name}', {
          name: `<span>${cityName(nearestPortal.nodeKey, nearestPortal.name)}</span>`,
        }),
      );
      nearbyGate = null;
      return;
    }
    /* 城门楼（S5/T5.10）：网关在城里的化身，只有地标、没有内页。
       文案刻意不写"进入"——写"过门"才是真的（按 E 开的是传送门列表）。 */
    nearbyGate = nearestGate(player.pos.x, player.pos.z);
    if (nearbyGate) {
      const hint = gateHintText(nearbyGate.spec);
      setPortalHint(true, `${ct(hint.lead)} · <span>${ct(hint.name)}</span>`);
      return;
    }
    setPortalHint(false, '');
  }

  function updateLabels() {
    const w = renderer.domElement.clientWidth;
    const h = renderer.domElement.clientHeight;
    for (const l of portalLabels) {
      const p = tmpV.copy(l.pos).project(camera);
      const d = camera.position.distanceTo(l.pos);
      // 远处传送门的标签会在屏幕顶聚成一排遮住 HUD，这里收到 60m 内
      const visible = p.z < 1 && d < 42;
      if (!visible) {
        setLabelOpacity(l.el, '0');
        continue;
      }
      const x = (p.x * 0.5 + 0.5) * w;
      const y = (-p.y * 0.5 + 0.5) * h;
      l.el.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px)`;
      setLabelOpacity(l.el, String(clamp(1 - (d - 26) / 16, 0.12, 1)));
    }
  }

  /* ---- HUD 三槽位缓存（S8 性能批）：时间串每模拟分钟才变一次，天气/季候只在天象
     切换时变，在线人数只在人手进出时变——每帧拼串再写 textContent 纯属浪费。
     语言切换会改 ct()/ctf() 的输出，缓存自然失效，无需另接 relabel。 */
  let hudTimeCache = '';
  let hudDateCache = '';
  let hudOnlineCache = '';
  let hudOnlineModeCache = '';

  function updateHUD() {
    const timeText = hudClockText(world.time);
    if (timeText !== hudTimeCache) {
      hudTime.textContent = timeText;
      hudTimeCache = timeText;
    }
    const dateText = hudDateText(world.season, world.weather);
    if (dateText !== hudDateCache) {
      hudDate.textContent = dateText;
      hudDateCache = dateText;
    }
    if (hudOnline) {
      const onlineText = hudOnlineText(
        channel.peers.length + 1,
        npcs.list.length,
        channel.mode,
      );
      if (onlineText !== hudOnlineCache) {
        hudOnline.textContent = onlineText;
        hudOnlineCache = onlineText;
      }
      // 模式切换要单独跟：人数不变（如 1 人）时单机↔联机也得变色
      if (channel.mode !== hudOnlineModeCache) {
        hudOnline.classList.toggle('is-online', channel.mode === 'ws');
        hudOnlineModeCache = channel.mode;
      }
    }
  }

  function updateWeather(dt) {
    stepWeatherMix(world.weatherMix, world.weather, dt);
    const wet = world.weatherMix[1];
    weatherFx.update(dt, wet, world.weatherMix[2], camera, clock.t);
    // 城里的人不是纸片：雨天自己撑伞（雪天暂不撑，雪不湿衣）
    npcs.setWet(wet);
  }

  /** 乐坊舞台（S7/T7.1）：静态数据，查找提到帧循环外（S8 性能批） */
  const yuefangStage = PALACES.find((p) => p.nodeKey === 'yuefang-stage') ?? null;

  /** 帧率指数滑动平均（S8 性能基线）：真机采数用；EWMA 系数 0.05 ≈ 一秒半收敛，无每帧分配 */
  let shadowSince = 0;
  const shadowAnchor = new THREE.Vector3(0, 0, 66);

  /* 帧诊断（S8）：fps 用「帧间隔的 EWMA 再取倒数」而非 1/dt 的 EWMA——后者
     会被短帧放大、系统性高估。jsMs 是本帧 JS 段（到提交渲染为止）的耗时，
     与真实帧间隔对比可区分 CPU 计算瓶颈 vs GPU/合成阻塞。 */
  let frameDtEma = 1 / 60;
  let jsMsEma = 0;
  /* 累计帧数：e2e 判「走不动了」必须按帧算而不是按墙钟——软渲染下只有 1–2fps，
     位置隔 1–3 秒才更新一次，按时间采样会把「正在走」误判成「被挡住」。 */
  let frameCount = 0;

  function animate() {
    rafId = requestAnimationFrame(animate);
    const frameStart = performance.now();
    frameCount += 1;
    const now = frameStart;
    const rawDt = (now - clock.last) / 1000;
    clock.last = now;
    /* 上下文丢失期间整帧跳过：此时 draw call 全是空操作，继续跑只会让
       clock.t 照常推进（模拟时间凭空流走）、恢复后 dt 攒成一个巨值。
       clock.last 已在上面刷新，所以恢复的第一帧 dt 是正常量级。 */
    if (contextLost) return;
    if (rawDt > 0) {
      frameDtEma += (rawDt - frameDtEma) * 0.05;
    }
    /* 集显自适应调档（S8/B9，P6 改真实时间冷却）：帧间隔 EWMA 每 2.5s 评一次。
       <17fps 降档压 GPU 成本（renderScale→env 间隔→阴影 512→关 bloom 渐进），
       连续两窗 >26fps 才升档（防抖动）。降/升档后 6s 真实时间冷却给 EWMA
       收敛留时间（改档后 renderScale 立即生效，~60 帧 EWMA 即收敛）；
       刚入城的加载尖峰由首评延迟（tuneAt 初始 0，第 8s 才可能首次降档）挡住。 */
    if (autoTune && quality === 'mid' && !document.hidden) {
      tuneWatch += rawDt;
      if (tuneWatch >= 2.5) {
        tuneWatch = 0;
        const fpsNow = 1 / frameDtEma;
        const tReal = now / 1000;
        if (tReal - tuneAt > 6) {
          if (fpsNow < 17 && tuneLevel < TUNE_LEVELS.length - 1) {
            applyTune(tuneLevel + 1);
            tuneAt = tReal;
            upStreak = 0;
          } else if (fpsNow > 26) {
            upStreak++;
            if (upStreak >= 2 && tuneLevel > 0) {
              applyTune(tuneLevel - 1);
              tuneAt = tReal;
              upStreak = 0;
            }
          } else {
            upStreak = 0;
          }
        }
      }
    }
    const dt = Math.min(rawDt, 0.05);
    clock.t += dt;
    renderer.info.reset();

    if (!world.paused) world.time = (world.time + dt * world.daySpeed) % 1;
    waterUniforms.uTime.value = clock.t;

    updateSky();
    // 阴影节流（S8/B8）：2048→1024 + 每 0.5s / 玩家每走 3m 才重渲一次。
    // 灯位只在更新帧同步，否则贴图内容与灯位错位（updateSky 已不再逐帧挪灯）。
    // 昼夜 150s 一圈，0.5s 内太阳只走 1.2°，阴影转向看不出来；±44m 阴影盒
    // 走 3m 仍在中心附近，边缘不穿帮。
    shadowSince += dt;
    if (shadowSince >= 0.5 || player.pos.distanceToSquared(shadowAnchor) >= 9) {
      sunLight.target.position.set(player.pos.x, 0, player.pos.z);
      sunLight.position.copy(sunLight.target.position).addScaledVector(world.sunDir, 220);
      sunLight.target.updateMatrixWorld();
      renderer.shadowMap.needsUpdate = true;
      shadowAnchor.copy(player.pos);
      shadowSince = 0;
    }
    // 天气粒子跟着相机生成：殿内会直接下在屋里，所以进殿后停更
    if (!indoorActive) {
      updateWeather(dt);
    }
    /* 屏风接管相机时（过场中或已进殿），玩家停步、跟随镜头让位。
       只冻结"输入与相机"，NPC、天气、昼夜、传送门照常跑——城里不该因为
       有人站在屏风前看数就静止。 */
    /* 数据厅（S3）激活时同样冻结输入与跟随相机：厅在 y=400，相机 snap 到固定机位
       后若还跑 updateCamera 会立刻被拉回玩家身上，展厅直接穿帮。 */
    const hallActive = Boolean(dataHall?.isActive());
    const screenBusy = screens.isControlling() || domFocused;
    if (hallActive || screenBusy) {
      player.speed = 0;
      if (!hallActive) screens.updateCamera();
    } else {
      updatePlayer(dt);
    }
    // 位置更新之后才判达成：这一帧走到门口就该这一帧算数
    if (!indoorActive) {
      updateQuests(dt);
      updateWalkMarker(dt);
    }
    // 脚步声跟速度走：静止时 update 内部会自己归零，不必在外面判。
    // 殿内统一按"金砖地"（stone）：厅在 z=600，按城外地形取样会拿到草地，
    // 屋里踩着草地声是明显的错。
    audio.update(
      dt,
      player.speed,
      indoorActive ? 'stone' : groundAt(player.pos.x, player.pos.z),
    );
    // 乐坊琴音（S7/T7.1 空间音频）：距离衰减 + 按玩家朝向的立体声方位。
    // 不进 update 签名——只有乐坊用得上，别为九分之一的需求改所有人的调用。
    // 舞台是静态数据，查找提到循环外（S8 性能批），别每帧扫 PALACES。
    if (yuefangStage) {
      const dx = yuefangStage.x - player.pos.x;
      const dz = yuefangStage.z - player.pos.z;
      const bearing = Math.atan2(dx, dz) - player.yaw;
      audio.setStageProximity(Math.hypot(dx, dz), bearing);
    }
    // 影戏院幕布（S7/T7.2 视频纹理）：按玩家距离决定放不放映。
    // 与乐坊同一处置：不进 update 签名，只有这一坊需要距离参数。
    const stageScreen = cityScreens.state.stageScreen;
    if (stageScreen) {
      const stagePos = stageScreen.group.position;
      stageScreen.update(dt, Math.hypot(stagePos.x - player.pos.x, stagePos.z - player.pos.z));
    }
    /* 浑天仪（S7/T7.7 3D 场景嵌入）：三环与星点慢转。与乐坊/影戏院同一处置——
       只有这一坊需要逐帧，别为九分之一的需求改所有人的调用签名。 */
    cityScreens.state.guanxingOrrery?.update(dt);
    /* 城里的人与物在殿内一律停更：NPC 会走到厅的坐标上来、小鲸宝会从墙里游过、
       传送门的光环会在脚下闪。厅里只留玩家与那面屏风。 */
    if (!indoorActive) {
      updateActors(dt);
    }
    if (!screenBusy && !hallActive) updateCamera(dt);
    if (!indoorActive) {
      updateWhale(dt);
      updatePortals(dt);
    }
    updateInteractionHint();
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
    updateMinimap();
    // JS 段结束——后面的 rAF 等待时间归入 GPU/合成，不混入 jsMs
    jsMsEma += (performance.now() - frameStart - jsMsEma) * 0.05;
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
      portalLabels.forEach((item) => {
        item.name = cityName(item.nodeKey, item.zhName);
        item.el.textContent = item.name;
      });
      buildPortalList();
      relabelGuideStops();
      renderGuideHud();
      paintNpcLabels();
      paintPeerLabels();
      renderQuestHud();
      npcChat?.relabel();
      charPanel?.relabel();
      sayPanel?.relabel();
      dataHall?.relabel();
      glyphs.relabel();
      refreshToolbarLabels();
      updateHUD();
      minimap?.redraw();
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

  /* ==========================================================================
   * S8 静态建筑合批（B8 真机基线驱动）
   *
   * 真机（HD 630）实测：1486 个 Mesh、1154 份独立几何、全帧 1100+ draw calls，
   * 其中 static-palace 620 / static-district 168 / static-city 84 全是恒不动的
   * 建筑。门楼已在批4 做过按材质合桶，这里把同一招推广到三大静态容器。
   *
   * 口径：
   *   - 按「材质对象 + 投影标志 + 接收阴影 + 几何属性签名」分桶——不同材质的
   *     瓦/墙/柱不能并，否则材质分配丢失；匾额自带贴图各自独立，天然不误并。
   *   - 半透明、InstancedMesh、带 onBeforeRender 的有为对象跳过（前者排序会乱，
   *     后者已被实例化，后者还有运行时回调）。
   *   - 子节点的局部变换先 updateMatrixWorld，再 applyMatrix4 烘进几何；合批后
   *     mesh 挂回原容器，容器本身无位移，世界位置不变。
   *   - mergeGeometries 要求所有几何属性一致，签名相同才并；万一并失败（属性
   *     数量/类型不符）整桶原样保留，绝不丢可见性。
   *   - 原几何 dispose 前去重：廊柱等常共享一份 geometry，重复 dispose 无害但
   *     这里用 Set 规避；dispose 前确认没有别的 bucket 还在用。
   * ========================================================================== */
  function batchStaticContainer(
    root: THREE.Group,
    label: string,
  ): { merged: number; saved: number } {
    root.updateMatrixWorld(true);
    const buckets = new Map<string, THREE.Mesh[]>();
    // 只取直接挂在容器子树里的 Mesh；嵌套 Group（如每座宫殿的 g）也遍历进去
    root.traverse((o) => {
      const mesh = o;
      if (!mesh.isMesh || mesh.isInstancedMesh || mesh.isSkinnedMesh) return;
      if (
        typeof mesh.onBeforeRender === 'function' &&
        mesh.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender
      ) {
        return;
      }
      const mat = mesh.material;
      if (Array.isArray(mat) || !mat || mat.transparent || mat.opacity < 1) return;
      // 属性签名：mergeGeometries 只并属性集合完全一致的几何
      const attrs = Object.keys(mesh.geometry.attributes).sort().join(',');
      const indexed = mesh.geometry.index ? 'i' : 'n';
      const groups = mesh.geometry.groups.length > 0 ? `g${mesh.geometry.groups.length}` : 'g0';
      const key = `${mat.uuid}|${mesh.castShadow ? 1 : 0}${mesh.receiveShadow ? 1 : 0}|${attrs}|${indexed}|${groups}`;
      const list = buckets.get(key);
      if (list) list.push(mesh);
      else buckets.set(key, [mesh]);
    });

    let merged = 0;
    let saved = 0;
    for (const [key, list] of buckets) {
      if (list.length < 3) continue; // 2 个以下合并收益不抵拷贝开销
      const geos = list.map((m) => m.geometry.clone().applyMatrix4(m.matrixWorld));
      let combined: THREE.BufferGeometry;
      try {
        const result = mergeGeometries(geos, false);
        if (!result) {
          geos.forEach((g) => g.dispose());
          continue;
        }
        combined = result;
      } catch {
        geos.forEach((g) => g.dispose());
        continue;
      }
      const template = list[0];
      const batch = new THREE.Mesh(combined, template.material);
      batch.name = `batch-${label}-${key.slice(0, 8)}`;
      batch.castShadow = template.castShadow;
      batch.receiveShadow = template.receiveShadow;
      batch.matrixAutoUpdate = false;
      batch.updateMatrix();
      // 几何已烘焙世界变换，再挂到 root（root 无位移/旋转）不会二次偏移
      root.add(batch);
      const oldGeos = new Set(list.map((m) => m.geometry));
      list.forEach((m) => m.parent?.remove(m));
      oldGeos.forEach((g) => g.dispose());
      merged++;
      saved += list.length - 1;
    }
    return { merged, saved };
  }

  /* 开场 */
  applySeason();
  // 静态建筑合批：必须在 setupScreens 之后——屏风的遮挡体也来自 post，别把
  // 运行中要被读几何的节点并掉。三大容器本身不动，合并后世界位置不变。
  const batchStats = [
    batchStaticContainer(cityGroup, 'city'),
    batchStaticContainer(palaceGroup, 'palace'),
    batchStaticContainer(districtGroup, 'district'),
  ];
  console.info('[world] static batch:', JSON.stringify(batchStats));
  world.time = 0.34;
  animate();
  setTimeout(() => {
    document.getElementById('bww-loading').classList.add('bww-done');
    whaleSay(ct('主公，欢迎回城。我是小鲸宝，跟着我走。'));
  }, 700);
  /* 遮罩收起 = 「用户真的看到城了」，所以是 max(最短展示 1.6s, 首个出画帧)。
     原先固定 1600ms：机器要 3s 才出帧时会先露出一段空场景再补上；
     反过来快机也不会多等——两个条件同时满足才收。软渲染实测首帧 1.5s（提前于
     1.6s，行为不变），真机若更慢则自动等到真出画。interactiveMs 即此处的耗时。 */
  const loadingEl = document.getElementById('bww-loading');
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
    window.__bwwDebug = () => ({
      x: Number(player.pos.x.toFixed(2)),
      z: Number(player.pos.z.toFixed(2)),
      yaw: Number(player.yaw.toFixed(2)),
      npcs: npcs.list.length,
      peers: channel.peers.length,
      profile: { ...profile },
      brainMode: brain.mode,
      brainReason: brain.reason,
      chat: { open: Boolean(npcChat?.isOpen()), persona: npcChat?.personaId() ?? null },
      online: channel.mode,
    });
    /* 画质档探针（视觉合并批1）：读当前档位 / 手动切换（low 直渲，mid/high 走后处理）。
       手动切档即退出集显自适应（S8/B9）；__bwwAutoTune 可重新打开。 */
    window.__bwwQuality = () => quality;
    window.__bwwSetQuality = (q: 'high' | 'mid' | 'low') => {
      autoTune = false;
      setQuality(q);
      return { quality, autoTune };
    };
    window.__bwwAutoTune = (on = true) => {
      autoTune = on;
      tuneAt = clock.t;
      tuneWatch = 0;
      return {
        autoTune,
        tuneLevel,
        renderScale,
        envSec: envIntervalSec,
        shadow: sunLight.shadow.mapSize.x,
        bloom: TUNE_LEVELS[tuneLevel].bloom,
      };
    };
    /* 性能基线探针（S8/B8）：真机采帧率与渲染负载用。fps 为指数滑动平均（约一秒半
       收敛）；drawCalls/triangles 读 three 内建统计——采数时先跑动十几秒再读，
       别拿刚入城的第一帧当基线。hidden 用于识别后台节流（rAF 停跑，fps 不可信）。 */
    window.__bwwPerf = () => ({
      fps: Number((1 / frameDtEma).toFixed(1)),
      jsMs: Number(jsMsEma.toFixed(1)),
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      programs: renderer.info.programs?.length ?? 0,
      quality,
      dpr: renderer.getPixelRatio(),
      autoTune,
      tuneLevel,
      renderScale,
      envSec: envIntervalSec,
      shadow: sunLight.shadow.mapSize.x,
      bloomOn: TUNE_LEVELS[tuneLevel].bloom,
      hidden: document.hidden,
      // 累计帧数（e2e 按帧判停滞，不按墙钟）
      frames: frameCount,
      // T8.5 首屏：模块求值→首个出画帧 / 遮罩收起（用户可操作）
      firstFrameMs: firstFrameMs === null ? null : Math.round(firstFrameMs),
      interactiveMs: interactiveMs === null ? null : Math.round(interactiveMs),
      // T8.8：显卡上下文丢失中（true 时整帧跳过，等 restored）
      contextLost,
    });
    /* 阴影调参探针（S8 真机 A/B）：auto=false 定格阴影贴图，省掉 324 个 casters
       的每帧重绘；size(n) 改分辨率并强制重建 FBO。仅 ?debug=1 暴露。 */
    window.__bwwShadow = (auto, once = false) => {
      renderer.shadowMap.autoUpdate = auto;
      if (once) renderer.shadowMap.needsUpdate = true;
      return { auto, enabled: renderer.shadowMap.enabled, size: sunLight.shadow.mapSize.x };
    };
    window.__bwwShadowSize = (size) => {
      sunLight.shadow.mapSize.set(size, size);
      sunLight.shadow.map?.dispose();
      sunLight.shadow.map = null;
      renderer.shadowMap.needsUpdate = true;
      return sunLight.shadow.mapSize.x;
    };
    /* P5 A/B 探针：按名显隐顶层组、整体开关阴影贴图——量化各块 DC/fps 贡献，
       先测再改，别凭猜下刀。开关联动材质重编译（shadowMap.enabled 变更要
       material.needsUpdate），首帧会顿一下，采样窗口要跳过它。 */
    window.__bwwSetVisible = (namePart, visible) => {
      const hits = [];
      scene.children.forEach((c) => {
        if ((c.name || '').includes(namePart)) {
          c.visible = visible;
          hits.push(c.name);
        }
      });
      return hits;
    };
    window.__bwwShadowMap = (enabled) => {
      renderer.shadowMap.enabled = enabled;
      renderer.shadowMap.needsUpdate = true;
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          for (const mm of mats) mm.needsUpdate = true;
        }
      });
      return enabled;
    };
    /* P7：子树明细下钻——合批前先看清「这组 mesh 是谁、几个面、共用什么材质、
       动不动」。namePart 匹配顶层组名；'anon' 特指无名顶层组。depth 1 只看直属子。 */
    window.__bwwDump = (namePart: string) => {
      const out: Array<Record<string, unknown>> = [];
      scene.children.forEach((c) => {
        const nm = c.name || '';
        const hit = namePart === 'anon' ? !nm : nm.includes(namePart);
        if (!hit) return;
        const walk = (o: THREE.Object3D, d: number) => {
          let meshes = 0;
          let tris = 0;
          const mats = new Set<string>();
          o.traverse((x) => {
            const m = x as THREE.Mesh;
            if (m.isMesh || m.isLine || m.isPoints || m.isSprite) {
              meshes++;
              const g = m.geometry;
              if (g) {
                tris += Math.floor(
                  (g.index ? g.index.count : (g.attributes?.position?.count ?? 0)) / 3,
                );
              }
              const mm = m.material;
              const list = Array.isArray(mm) ? mm : mm ? [mm] : [];
              for (const q of list) {
                const qm = q as THREE.Material;
                mats.add(qm.name || qm.type || '?');
              }
            }
          });
          out.push({
            d,
            name: o.name || '(anon)',
            type: o.type,
            meshes,
            tris,
            mats: [...mats].slice(0, 8),
            pos: `${o.position.x.toFixed(0)},${o.position.z.toFixed(0)}`,
          });
          if (d > 0) o.children.forEach((ch) => walk(ch, d - 1));
        };
        walk(c, 1);
      });
      return out;
    };
    /* 场景构成探针（S8）：drawCalls 大头出自哪类对象、挂在哪个顶层容器。
       byType 按 geometry.type 分组（≈未合批 draw call 上限），byRoot 按场景
       直系子节点归组——cityGroup/palaceGroup/districtGroup 是静态建筑，
       npcs/avatar/whale/粒子组是动态的，优化只挑静态且未实例化的组。 */
    window.__bwwScene = () => {
      const byType = {};
      const byRoot = {};
      const byRootChild = {};
      const assets = {};
      const geomUsers = new Map();
      const matUsers = new Map();
      let meshes = 0;
      let instanced = 0;
      let instances = 0;
      let shadowCasters = 0;
      scene.traverse((o) => {
        const mesh = o;
        if (!mesh.isMesh && !mesh.isLine && !mesh.isPoints && !mesh.isSprite) return;
        meshes++;
        const type = mesh.geometry?.type ?? mesh.type;
        byType[type] = (byType[type] ?? 0) + 1;
        // 找场景直系祖先：静态建筑三大容器 vs 动态对象（NPC/鲸/粒子）
        let root = mesh;
        while (root.parent && root.parent !== scene) root = root.parent;
        const rootName = root === mesh ? mesh.type : root.name || root.type;
        byRoot[rootName] = (byRoot[rootName] ?? 0) + 1;
        // P5 诊断：顶层匿名组再下钻一层（rootName → 直系子节点名），
        // 「Group 469」这种大头必须知道具体挂的是谁才能下刀
        let child = mesh;
        while (child.parent && child.parent !== root && child.parent !== scene)
          child = child.parent;
        const childKey = `${rootName}/${child.name || child.type}`;
        byRootChild[childKey] = (byRootChild[childKey] ?? 0) + 1;
        if (mesh.isInstancedMesh) {
          instanced++;
          instances += mesh.count;
        }
        if (mesh.castShadow) shadowCasters++;
        // S9：loadModelBatch 合并网格以源资产文件名命名——用于 e2e 验证换模到位；
        // prop-* 前缀用于实例化点缀（灯笼等）的同目的诊断
        if (mesh.name.endsWith('.glb') || mesh.name.startsWith('prop-'))
          assets[mesh.name] = (assets[mesh.name] ?? 0) + 1;
        if (mesh.geometry) geomUsers.set(mesh.geometry, (geomUsers.get(mesh.geometry) ?? 0) + 1);
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) matUsers.set(m, (matUsers.get(m) ?? 0) + 1);
        }
      });
      const reuse = (map) => ({
        unique: map.size,
        shared: [...map.values()].filter((n) => n > 1).length,
        maxUsers: Math.max(0, ...map.values()),
      });
      // P5 诊断：顶层匿名组逐子节点明细（名字 + 含 mesh 数）——「Group 469」归谁
      const rootDump = scene.children
        .filter((c) => !c.name || c.name === 'Group')
        .flatMap((c) => {
          let n = 0;
          c.traverse((o) => {
            if (o.isMesh || o.isLine || o.isPoints || o.isSprite) n++;
          });
          const self = {
            name: c.name || '(anon)',
            type: c.type,
            meshes: n,
            children: c.children.length,
            pos: c.position.x.toFixed(0) + ',' + c.position.z.toFixed(0),
          };
          // 大组再下钻一层孙节点
          const subs = c.children.map((s) => {
            let m = 0;
            s.traverse((o) => {
              if (o.isMesh || o.isLine || o.isPoints || o.isSprite) m++;
            });
            return {
              name: s.name || '(anon)',
              type: s.type,
              meshes: m,
              pos: s.position.x.toFixed(0) + ',' + s.position.z.toFixed(0),
            };
          });
          return n >= 20 ? [self, ...subs.slice(0, 10)] : [];
        });
      return {
        meshes,
        instanced,
        instances,
        shadowCasters,
        assets,
        geometryReuse: reuse(geomUsers),
        materialReuse: reuse(matUsers),
        byType: Object.fromEntries(
          Object.entries(byType)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 20),
        ),
        byRoot: Object.fromEntries(
          Object.entries(byRoot)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 20),
        ),
        byRootChild: Object.fromEntries(
          Object.entries(byRootChild)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 40),
        ),
        rootDump,
      };
    };
    /* 数据厅探针（S3）：读厅状态 / 开关 / 切厅 / 导出卡面位图（e2e 与截图评审用） */
    window.__bwwDataHall = () => ({
      active: Boolean(dataHall?.isActive()),
      current: dataHall?.current() ?? null,
      hallCount: metrics.cards.size,
      refreshing: metrics.isRunning(),
      hallRefresh: hallRefreshTimer !== null,
      cameraY: Number(camera.position.y.toFixed(1)),
      // S4 契约概览：接了哪些节点、采集器是否在跑（e2e 断言"离厅即停"）
      overviewNodes: OVERVIEW_HALLS.length,
      overviewRunning: hallOverview?.isRunning() ?? false,
      overviewHalls: [...overviewHallData.keys()],
    });
    window.__bwwHallOpen = (index) => dataHall?.open(index ?? 0);
    window.__bwwHallClose = () => dataHall?.close();
    window.__bwwHallNext = () => dataHall?.next();
    window.__bwwHallPrev = () => dataHall?.prev();
    window.__bwwHallFace = (kind, index) => dataHall?.faceOf(kind, index) ?? null;
    /* 演示数据探针：无后端/无权限时图表全是"无可比数据"，评审看不到真出图。
       这里注入一份确定的假数据（只在 ?debug=1 下存在、只喂数据厅、不碰牌坊与正常路径），
       连喂 5 次让折线积累 5 个采样点，便于截图评审 KPI/曲线/柱/环在"有数"时的样子。 */
    window.__bwwHallMock = () => {
      const keys = [...metrics.cards.keys()];
      // 连喂 5 次，每次微增主指标，让折线积累 5 个真实采样点
      for (let k = 0; k < 5; k++) {
        const demo = [];
        for (let n = 0; n < keys.length; n++) {
          const key = keys[n];
          const revenue = 12.4 + n * 0.7 + k * 0.3;
          demo.push({
            nodeKey: key,
            name: palaceName(key),
            sub: PALACES.find((p) => p.nodeKey === key)?.sub ?? key,
            state: 'live',
            tone: n === 2 ? 'warn' : 'good',
            note: '演示数据',
            updatedAt: Date.now(),
            metrics: [
              // 演示值也按语言给单位：截图评审时「13.6万」会让英文界面显得没收口
              {
                label: '营收',
                value:
                  getUiLanguage() === 'en-US'
                    ? `${Math.round(revenue * 10)}K`
                    : `${revenue.toFixed(1)}万`,
                tone: 'good',
              },
              { label: '订单', value: `${2840 + n * 137}`, tone: 'flat' },
              { label: '预警', value: `${n % 3}`, tone: n % 3 > 0 ? 'warn' : 'good' },
              { label: '达成', value: `${(88 + n).toFixed(1)}%`, tone: 'good' },
            ],
          });
        }
        dataHall?.setData(demo);
      }
    };
    /* 时段探针（视觉合并批3）：直接设 world.time（0..1，0.5=正午 0.25=日出 0.75=日落）。
     * e2e 与截图评审需要确定的昼夜相位，靠等 150s 一天的真实周期不可靠。 */
    window.__bwwSetTime = (t: number) => {
      world.time = t;
    };
    /* 出城探针（视觉合并批4）：门楼外立面/城外河道的机位都被 OUTER-4 的钳位
     * 挡住，截图脚本必须先开这个。只在 ?debug=1 下存在。 */
    window.__bwwFreeRoam = (v: boolean) => {
      freeRoam = Boolean(v);
    };
    /* 牌坊状态探针：给 e2e 断言"哪个殿拿到了真数、哪个殿降级了" */
    window.__bwwGlyphs = () =>
      [...metrics.cards.values()].map((card) => ({
        nodeKey: card.nodeKey,
        state: card.state,
        note: card.note,
        metrics: card.metrics.map((m) => `${m.label}=${m.value}`),
      }));
    /* 导出牌面位图：牌立着但远处读不清时，直接看画出来的那张图 */
    window.__bwwGlyphFace = (nodeKey) => glyphs.faceOf(nodeKey);
    /* 喊话探针：不经过 UI 直接发一句（验证通道），以及读当前屏幕上的气泡 */
    window.__bwwSay = (text) => channel.say(text);
    window.__bwwSpeeches = () =>
      [...document.querySelectorAll('#bww-speech .bww-speech')].map((el) => el.textContent ?? '');
    window.__bwwWarp = (x, z) => {
      // 传送式挪位会作废现有路径，先停掉自动行走，否则会朝旧目标倒着走回去
      cancelAutoWalk(null);
      player.speed = 0;
      player.pos.set(x, 0, z);
    };
    /* 城门楼地标探针（S5/T5.10）：地标表、脚下最近的门楼、以及提示条当前文案。
       门楼没有内页，能自动验的只有"认得出 + 说明没骗人"这两件事。 */
    window.__bwwLandmarks = () => ({
      gates: GATE_TOWERS.map((gate) => ({
        nodeKey: gate.nodeKey,
        name: gate.name,
        tier: gate.tier,
        landmark: gate.landmark,
        x: gate.x,
        z: gate.z,
        gateHalf: gate.gateHalf,
      })),
      // 用玩家真实坐标算，而不是复用每帧缓存：e2e 的 warp 与下一帧之间可能还没跑
      near: (() => {
        const hit = nearestGate(player.pos.x, player.pos.z);
        return hit
          ? {
              nodeKey: hit.spec.nodeKey,
              name: hit.spec.name,
              distance: Number(hit.distance.toFixed(2)),
            }
          : null;
      })(),
      hint: {
        shown: portalHint.classList.contains('bww-show'),
        text: (portalHint.textContent ?? '').replace(/\s+/g, ' ').trim(),
      },
      panelOpen: portalPanel.classList.contains('bww-open'),
    });
    /* 城图派生尺度：断言"城图 = 布局数据"，不去读画布像素（软渲染下像素不可靠） */
    window.__bwwMinimap = () => ({
      ...(minimap ? minimap.geometry() : null),
      visible: mapVisible,
    });
    /* 导航探针：某个世界坐标"格网说能走"与"实际会被推出"是不是一致的。

       这两个判断用的是同一批碰撞盒，但**格网是轴对齐近似、碰撞按真实旋转盒**，
       所以角落上可能出现"格网放行、人却被顶住"的格子——A* 会把路走到那种格上，
       角色顶着墙推不进去，最后放弃在路中间。跑长距离走位失败时先问这个探针：
       `grid:true` 且 `hits` 非空就是这类格子。 */
    window.__bwwNav = (x: number, z: number) => {
      const hits: string[] = [];
      for (const [index, box] of BLOCKERS.entries()) {
        const yaw = (box as { yaw?: number }).yaw ?? 0;
        const dx = x - box.x;
        const dz = z - box.z;
        const cos = Math.cos(-yaw);
        const sin = Math.sin(-yaw);
        const lx = dx * cos - dz * sin;
        const lz = dx * sin + dz * cos;
        if (Math.abs(lx) <= box.hx + 0.55 && Math.abs(lz) <= box.hz + 0.55) {
          hits.push(
            `${index}:${(box as { kind?: string }).kind ?? '?'}@${box.x.toFixed(1)},${box.z.toFixed(1)}`,
          );
        }
      }
      return { x, z, grid: nav.walkable(x, z), hits };
    };
    /* 自动寻路探针：读状态，以及不经鼠标直接设目标（单独验算路） */
    window.__bwwPath = () => ({
      active: autoWalk.active,
      index: autoWalk.index,
      total: autoWalk.points.length,
      goalX: Number(autoWalk.goal.x.toFixed(2)),
      goalZ: Number(autoWalk.goal.z.toFixed(2)),
      nextX: autoWalk.points[autoWalk.index]
        ? Number(autoWalk.points[autoWalk.index].x.toFixed(2))
        : null,
      nextZ: autoWalk.points[autoWalk.index]
        ? Number(autoWalk.points[autoWalk.index].z.toFixed(2))
        : null,
    });
    window.__bwwWalkTo = (x, z) => setWalkTarget(x, z);
    /* 殿内探针（S9）：进出殿是 400 米瞬移，截图与 e2e 都靠它定位与断言。
       不带 nodeKey 时按"离玩家最近的殿"入殿，方便脚本用 warp 定位后直接进。 */
    window.__bwwIndoor = () => ({
      active: indoorActive,
      busy: indoorBusy,
      nodeKey: indoorNodeKey,
      entries: HALL_ENTRIES.length,
      screenId: indoorScreen ? indoorScreen.handle.id : null,
      /* 屏风落点与 DOM 实际矩形：搬进室内后若"看不见"，先看这三个数——
         rect 在屏幕外 = transform 没更新；opacity 0 = 距离淡入没恢复；
         face=back = 正反面判错。 */
      screenDetail: (() => {
        const handle = indoorScreen?.handle;
        if (!handle) return null;
        const stat = screens.stats().list.find((item) => item.id === handle.id) ?? null;
        const rect = handle.el.getBoundingClientRect();
        return {
          stat,
          opacity: handle.el.style.opacity,
          face: handle.el.dataset.face ?? null,
          display: getComputedStyle(handle.el).display,
          rect: {
            x: Math.round(rect.x),
            y: Math.round(rect.y),
            w: Math.round(rect.width),
            h: Math.round(rect.height),
          },
        };
      })(),
      player: {
        x: Number(player.pos.x.toFixed(2)),
        y: Number(player.pos.y.toFixed(2)),
        z: Number(player.pos.z.toFixed(2)),
      },
    });
    window.__bwwEnterHall = (nodeKey?: string) => {
      const byKey = nodeKey ? HALL_ENTRIES.find((e) => e.nodeKey === nodeKey) : null;
      const target = byKey ?? entryNear(player.pos.x, player.pos.z, 9999) ?? HALL_ENTRIES[0];
      if (!target) return false;
      enterHall(target);
      return true;
    };
    window.__bwwExitHall = () => exitHall();
    /* 目的地光环探针：e2e 断言"点了有回执、到了就消失"。视觉对不对仍需人眼，但
       "根本没画出来"这种失败必须能被自动抓到。 */
    window.__bwwMarker = () => ({
      visible: markerRoot.visible,
      x: Number(markerRoot.position.x.toFixed(2)),
      z: Number(markerRoot.position.z.toFixed(2)),
      fade: Number(markerFade.toFixed(2)),
      opacity: Number((markerMats[0]?.opacity ?? 0).toFixed(2)),
    });
    /* 世界点 → 屏幕像素：e2e 要用真正的鼠标右键（而不是直接调函数）验证事件绑定 */
    window.__bwwScreenOf = (x, z) => {
      const v = new THREE.Vector3(x, terrainHeight(x, z), z).project(camera);
      const rect = renderer.domElement.getBoundingClientRect();
      return {
        x: rect.left + ((v.x + 1) / 2) * rect.width,
        y: rect.top + ((1 - v.y) / 2) * rect.height,
        front: v.z < 1,
      };
    };
    /* 屏风页探针（S4 / T4.5）：读业务页状态（概览/标签/列表/详情），
       以及"进屏风 / 注入演示数据"两个动作。只在 ?debug=1 下存在，
       正常路径既不暴露业务字段，也不会注入任何假数据。

       S5 收尾时皇城共十块业务屏风（户部 / 数枢殿 / 枢密殿 / 度支殿 / 藏书殿 / 时辰殿 /
       政事殿 / 考功殿 / 通政殿 / 起居殿），S6 起逐坊增加内城坊（工部 / 吏部 / 礼部 / 兵部 / 杏坛 …），
       按 id 分派；不给 id 时仍落到户部（S4 的老脚本靠这个默认）。 */
    /* 屏风 id → 业务页句柄。默认给户部：老脚本不带 id 调探针时的历史行为。 */
/* 屏风 id → 业务页句柄的分派在 ./city-screens（同一张 switch，只是搬了家） */
    const pageOf = cityScreens.pageOf;
    /* 老脚本不带 id 调探针时落到户部；这条默认值在模块里维护。 */
    window.__bwwScreenPage = (id?: string) => pageOf(id)?.probe() ?? null;
    window.__bwwScreenOpen = (id: string) => screens.get(id)?.enter();
    window.__bwwScreenExit = () => screens.exit();
    /* 关掉屏风距离/视线收放：单殿 e2e 加载后直接点屏风读内容，不先走位；
       收放会把 30m 外的屏风设成 pointer-events:none，点不动。收放本身由
       world-screen-fade.mjs 专门验收，这里只是给内容类用例一个开关。 */
    window.__bwwScreenFadeOff = () => screens.setFadeEnabled(false);
    /* 屏风实体感计数（P9 问题④）：正反面切换与脚下接触阴影都不在 DOM 尺寸上，
       e2e 只能读计数——shadows 少于 screens 就是有屏风浮在地上。 */
    window.__bwwScreenSolid = () => screens.stats();
    /* 只留一面屏风（连它的亭子），用于给某座告示亭拍干净的特写 */
    window.__bwwScreenSolo = (id: string | null) => screens.debugSolo(id);
    /* 相机世界坐标：屏风翻面是按"相机在法线哪一侧"判的，e2e 要拿它独立复算。
       第三人称相机在殿前会被建筑碰撞拉近，靠 warp 角色绕不到屏风背面，
       只能读相机实际位置来验。 */
    window.__bwwCamera = () => ({
      x: camera.position.x,
      y: camera.position.y,
      z: camera.position.z,
    });
    window.__bwwScreenMock = (id?: string) => pageOf(id)?.mock();
    /* 声景探针：e2e 无法"听"，只能读状态（是否解锁、是否静音）与脚下地面判定 */
    window.__bwwAudio = () => ({
      ready: audio.isReady(),
      muted: audio.isMuted(),
      ground: groundAt(player.pos.x, player.pos.z),
      /* 乐坊琴音目标增益：走到乐坊跟前 > 0，走远归 0（e2e 无法听，只能读状态） */
      stageGain: audio.stageGain(),
    });
    /* 影戏院幕布探针：e2e 无法"看"，读帧计数（在涨=真的在放）、
       放映方式（video=VideoTexture / canvas=降级）与走远是否已停。 */
    window.__bwwStageScreen = () => {
      const stageScreen = cityScreens.state.stageScreen;
      if (!stageScreen) {
        return null;
      }
      return {
        ...stageScreen.probe(),
        x: stageScreen.group.position.x,
        z: stageScreen.group.position.z,
      };
    };
    window.__bwwSound = () => toggleSound();
    /* 舆图司地面舆图探针：e2e 无法"看"，读模式（live/empty/denied/error）、
       围栏与形状数、画布亮度标准差（纯纸底约 2~3，画了围栏明显更高）。 */
    window.__bwwMapGround = () => {
      const yutuGround = cityScreens.state.yutuGround;
      if (!yutuGround) {
        return null;
      }
      /* 世界坐标要从父组取：mesh 自己被摆平（rotation.x = -90°），位置留在组上；
         直接读 mesh.position 永远是 (0,0,0)，e2e 会以为舆图铺在皇城正中。 */
      const world = new THREE.Vector3();
      yutuGround.mesh.getWorldPosition(world);
      return {
        ...yutuGround.probe(),
        x: Number(world.x.toFixed(2)),
        z: Number(world.z.toFixed(2)),
      };
    };
    window.__bwwOrrery = () => cityScreens.state.guanxingOrrery?.probe() ?? null;
    /* 天象探针：e2e 无法"看"，只能读强度与可见性——真好不好看仍需人眼 */
    window.__bwwWeather = () => {
      const fx = weatherFx.probe();
      return {
        weather: world.weather,
        wet: Number(world.weatherMix[1].toFixed(3)),
        snow: Number(world.weatherMix[2].toFixed(3)),
        splashes: fx.active,
        splashVisible: fx.visible,
        /* 第一个活跃水花的实际状态：看不见时用来分辨"没画"还是"太淡" */
        splashSample: fx.sample,
        umbrella: Number(npcs.wetOpacity().toFixed(3)),
      };
    };
    window.__bwwSetWeather = (kind) => {
      world.weather = kind;
      audio.setWeather(kind);
      uiRoot.querySelectorAll('[data-action="weather"]').forEach((b) => {
        b.textContent = `天象：${WEATHER[kind]}`;
      });
      // 渐变是逐帧插值的，e2e 不必等 3 秒：直接把目标值顶到位
      world.weatherMix = [0, 0, 0, 0];
      world.weatherMix[kind] = 1;
    };
    /* 委托探针：状态快照 + 面板文字，e2e 据此断言"接了才推进、交付才清零" */
    window.__bwwQuests = () => quests.snapshot();
    window.__bwwQuestHud = () => ({
      visible: Boolean(questHud?.classList.contains('bww-show')),
      text: (questHud?.textContent ?? '').replace(/\s+/g, ' ').trim(),
    });
    /* 头顶标记：读 name/role 标签上的 data-quest，验证"可接/可交"是否真的画到人头上 */
    window.__bwwQuestMarks = () =>
      npcs.list.map((n) => ({
        id: n.def.id,
        mark: npcLabels.get(n.def.id)?.dataset.quest ?? null,
        text: npcLabels.get(n.def.id)?.querySelector('.bww-nlabel-quest')?.textContent ?? '',
      }));
    window.__bwwQuestAccept = (id) => {
      quests.accept(id);
      syncQuestUi();
    };
    window.__bwwQuestComplete = (id) => {
      quests.complete(id);
      syncQuestUi();
    };
    window.__bwwQuestReset = () => {
      quests.reset();
      syncQuestUi();
    };
    /* NPC 坐标：e2e 要"走到韩五身边按 F"，而他是巡逻的，位置不固定 */
    window.__bwwNpcs = () =>
      npcs.list.map((n) => ({
        id: n.def.id,
        name: n.def.name,
        x: Number(n.pos.x.toFixed(2)),
        z: Number(n.pos.z.toFixed(2)),
      }));
    /* 导览探针：读进度与当前目标，以及不按键直接开始（e2e 走完整条路线用） */
    window.__bwwGuide = () => {
      const s = guide.status();
      return {
        active: s.active,
        index: s.index,
        total: s.total,
        name: s.name,
        targetX: Number(s.targetX.toFixed(2)),
        targetZ: Number(s.targetZ.toFixed(2)),
        done: s.done,
      };
    };
    window.__bwwGuideStops = () =>
      GUIDE_STOPS.map((s) => ({ nodeKey: s.nodeKey, name: s.name, x: s.x, z: s.z }));
    /* 直接定轨道相机：e2e 需要"站在某点、朝某处看"的确定视角，靠拖拽估算角度不可靠。
       注意这里的 yaw 是**相机**绕玩家的方位（cam.yaw），不是角色朝向（player.yaw） */
    /* 取景探针（视觉合并批4）：把相机环绕点抬到 rise 米，用于评审匾额/屋顶。
     * 正常操作里的 pitch 是俯角且不许为负，抬高处的构件只能靠这个看。 */
    window.__bwwLookAt = (yaw, pitch, dist, rise = 0) => {
      cam.yaw = yaw;
      cam.pitch = clamp(pitch, -0.6, 1.15);
      cam.dist = Math.max(3, dist);
      cam.rise = rise;
    };
    /* 自由相机：第三人称相机永远把角色放在画面中心，给某座亭子拍特写时
       角色会把屏风整个挡住；截图评审需要"相机就在那里"的能力。
       __bwwFreeCamOff() 交还给跟随逻辑。 */
    window.__bwwFreeCam = (x, y, z, tx, ty, tz) => {
      freeCam = true;
      camera.position.set(x, y, z);
      camera.lookAt(tx, ty, tz);
      camera.updateMatrixWorld();
    };
    window.__bwwFreeCamOff = () => {
      freeCam = false;
    };
    /* 射线探针：从相机朝某点打一条线，列出前几个命中物。
       用来回答"这东西到底在不在画面里、被谁挡着"——比看截图快得多。 */
    window.__bwwRaycast = (x: number, y: number, z: number) => {
      const dir = new THREE.Vector3(x, y, z).sub(camera.position).normalize();
      const rc = new THREE.Raycaster(camera.position.clone(), dir);
      /* 只对 Mesh 求交：Sprite / CSS3DObject 的 raycast 会踩到未初始化的
         matrixWorld（Sprite.raycast 读 worldPosition），整个调用直接抛错。 */
      const meshes: THREE.Object3D[] = [];
      scene.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) meshes.push(o);
      });
      return rc
        .intersectObjects(meshes, false)
        .slice(0, 6)
        .map((h) => `${h.object.name || h.object.type}@${h.distance.toFixed(2)}`);
    };
    window.__bwwLook = (yaw, pitch, dist) => {
      cam.rise = 0;
      cam.yaw = yaw;
      if (typeof pitch === 'number') {
        cam.pitch = clamp(pitch, 0.08, 1.15);
      }
      if (typeof dist === 'number') {
        cam.dist = Math.max(3, dist);
      }
    };
    /* 问话链路探针：定位到某个 NPC 身旁（真实走 F 键的邻近判定），或直接点名要问谁 */
    window.__bwwNpcAt = (id) => {
      const npc = npcs.list.find((n) => n.def.id === id) ?? null;
      if (!npc) {
        return null;
      }
      return {
        id: npc.def.id,
        name: npc.def.name,
        x: Number(npc.pos.x.toFixed(2)),
        z: Number(npc.pos.z.toFixed(2)),
      };
    };
    window.__bwwTalk = (id) => {
      if (id === 'pet-whale') {
        talkToPet();
        return true;
      }
      const npc = npcs.list.find((n) => n.def.id === id);
      if (!npc) {
        return false;
      }
      npcChat?.open(npcPersona(npc.def));
      return true;
    };
    window.__bwwAsk = (text) => {
      npcChat?.ask(text);
    };
    window.__bwwChatLog = () =>
      Array.from(document.querySelectorAll('#bww-chat-panel .bww-chat-msg')).map((el) => ({
        who: el.className.includes('is-me') ? 'me' : 'npc',
        text: el.textContent ?? '',
      }));
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(rafId);
    if (hallRefreshTimer !== null) {
      window.clearInterval(hallRefreshTimer);
      hallRefreshTimer = null;
    }
    dataHall?.dispose();
    dataHall = null;
    /* 殿内厅堂：几何是按材质合批出来的，scene.traverse 逐个 dispose 会把共享材质
       释放多次。交给它自己的 dispose（各材质只放一次）。 */
    interior.dispose();
    cleanups.forEach((fn) => fn());
    cleanups.length = 0;
    clearTimeout(toastTimer);
    clearTimeout(whaleSay.timer);
    npcSayTimers.forEach((timer) => clearTimeout(timer));
    npcSayTimers.clear();
    charPanel?.destroy();
    charPanel = null;
    npcChat?.destroy();
    brain.dispose();
    metrics.dispose();
    hallOverview?.dispose();
    glyphs.dispose();
    sayPanel?.destroy();
    speech?.dispose();
    audio.dispose();
    /* 幕布 / 地面舆图 / 浑天仪连同它们的重试定时器，交给屏风模块自己收：
       幕布的 MediaStream 与 <video> 不在场景图里，scene.traverse 回收不到，
       漏了就是 qiankun 卸载后还在放、还在解码。 */
    cityScreens.dispose();
    playerRig.dispose();
    npcs.dispose();
    channel.dispose();
    for (const item of peerRigs.values()) {
      item.rig.dispose();
    }
    peerRigs.clear();
    minimap?.dispose();
    screens.dispose();
    /* 天气粒子：几何/材质/贴图由它自己持有，先收再走 scene.traverse */
    weatherFx.dispose();
    scene.traverse((obj) => {
      const o = obj;
      if (o.geometry) o.geometry.dispose();
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const mat of mats) {
        for (const v of Object.values(mat)) {
          if (v && v.isTexture) v.dispose();
        }
        mat.dispose();
      }
    });
    scene.clear();
    postfx.dispose();
    env?.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  }

  return { dispose };
}
