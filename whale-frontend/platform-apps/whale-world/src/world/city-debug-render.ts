/**
 * 渲染 / 性能调试探针（P5.2 第三十六片，自 `city.ts` 抽出，纳入类型检查）。
 *
 * <p>这一批探针是**真机取数**的唯一入口：画质档、集显自适应、阴影 A/B、按名显隐顶层组、
 * 场景构成与 DC/tri 明细。它们原先和内联的城池主循环挤在同一个 3,000 行文件里，
 * 于是有三类老问题：</p>
 * <ul>
 *   <li>探针读的是闭包里可变的 `quality` / `renderScale` / `firstFrameMs`，换个初始化
 *       顺序就会读到旧值，且 `@ts-nocheck` 下没人报错；</li>
 *   <li>`__bwwSetVisible` / `__bwwShadowMap` 会改场景对象，把主循环改坏时只能靠人眼发现；</li>
 *   <li>e2e 与截图脚本按名字调用这些函数，改名/改字段没有任何编译期保护。</li>
 * </ul>
 *
 * <p>抽出后每个值都走 getter 注入（探针拿到的一定是「此刻」的值），对外只留
 * `installRenderProbes(target, deps)`：目标对象（浏览器里是 `window`）由调用方给，
 * 所以 node 环境能用普通对象直接断言，不需要 jsdom。</p>
 *
 * <p><b>不改口径</b>：函数名、参数、返回字段与搬出前逐字一致——所有 `e2e/tools/*.mjs`
 * 都在按这些名字取数，改一个字段就等于悄悄改掉验收基线。</p>
 */

import type * as THREE from 'three';
import type { CityTune } from './city-tune';
import { fpsOf, type FrameStats } from './frame-policy';
import {
  estimateSceneBudget,
  listSceneAssets,
  type AssetListing,
  type SceneBudget,
} from './scene-budget';
import { dumpSubtree, sceneStats } from './scene-probe';
import type { PlaqueLazyStats } from './plaque-lazy';
import type { PlaqueAtlasStats } from './plaque-atlas';

/** 画质档：与 `city.ts` 里的同名联合类型一致（low 直渲，mid/high 走后处理链） */
export type RenderQuality = 'high' | 'mid' | 'low';

/** 挂探针的目标：浏览器里是 `window`，单测里是普通对象 */
export type ProbeTarget = Record<string, unknown>;

export interface RenderProbeDeps {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  sunLight: THREE.DirectionalLight;
  /** 自适应调档控制器：开关 / 当前档 / 档位表都在里面 */
  tune: CityTune;
  /** 帧统计（fps 用 EWMA，jsMs 是 JS 段耗时） */
  frameStats: FrameStats;
  quality: () => RenderQuality;
  setQuality: (quality: RenderQuality) => void;
  renderScale: () => number;
  envSec: () => number;
  firstFrameMs: () => number | null;
  interactiveMs: () => number | null;
  contextLost: () => boolean;
  /** 页面是否在后台（rAF 停跑时 fps 不可信，探针要把这件事带出去） */
  pageHidden: () => boolean;
  /**
   * 匾额懒建读数（P5.3 第九片）。开场建城就存在，`?plaque=all` 时 `total` 为 0。
   *
   * <p>为什么不在这里直接读 `pendingPlaques()`：待画表是模块级单例，多开一局就会
   * 串味；驱动句柄是每局的，读数跟着这一局走。</p>
   */
  plaqueLazy: () => PlaqueLazyStats;
  /** 殿匾图集读数（P5.3 第廿一片）：合批后新增，供 e2e 核对块数与图集尺寸 */
  plaqueAtlas?: () => PlaqueAtlasStats;
}

/**
 * 档位回执：`__bwwAutoTune` 与 `__bwwPerf` 共用同一份读数。
 *
 * <p>四个数必须**同一帧取**：`renderScale` / `envSec` 是变档时写进闭包的，
 * `shadow` / `bloom` 来自档位表与灯对象——分行取会在变档中途读到半新半旧的一组。</p>
 */
interface TuneSnapshot {
  autoTune: boolean;
  tuneLevel: number;
  renderScale: number;
  envSec: number;
  shadow: number;
}

/** `__bwwAutoTune` 的完整回执：档位四数 + 当前档是否开 bloom */
interface TuneReply extends TuneSnapshot {
  bloom: boolean;
}

/**
 * `__bwwBudget` 的回执：场景资产体量 + 阴影贴图 + 渲染器计数。
 *
 * <p>三者放一份回执里，是为了让「预算」这件事只有一个读数来源：几何/纹理字节来自
 * 场景遍历（`scene-budget.ts`），阴影贴图按 `mapSize² × 4` 估，DC/tri 直接抄
 * `renderer.info`——e2e 不必分三次取样，也就不会取到三个不同帧的数。</p>
 */
export interface BudgetReply extends SceneBudget {
  /** 太阳阴影贴图的估算字节（PCF 用 RGBA8 深度，一像素 4 字节） */
  shadowBytes: number;
  /** 本帧提交的绘制数 / 三角形数（抄 `renderer.info.render`） */
  drawCalls: number;
  triangles: number;
  /** 渲染器登记在案的几何 / 纹理张数（含未被场景引用的残留） */
  rendererGeometries: number;
  rendererTextures: number;
  /** 着色器程序数：串味（同材质反复 needsUpdate）会让它一路涨 */
  programs: number;
}

/** `__bwwTex` 的一项：一张 Canvas 贴图的原样导出 */
export interface TextureDumpEntry {
  /** 挂着这张贴图的 mesh 名（在场景里能直接搜到） */
  mesh: string;
  material: string;
  /** 贴图像素尺寸（**不是**它在场景里的米数） */
  w: number;
  h: number;
  /** PNG dataURL：评审"降分辨率会不会糊"时看的是这个，不是截图 */
  url: string;
}

/**
 * 安装渲染类探针，返回实际挂上去的名字（按注册顺序）。
 *
 * <p>只赋值这一个目标对象，不碰 `window` 全局：调用方决定是否暴露（`?debug=1`），
 * 正常路径下城池不挂任何调试口。</p>
 */
export function installRenderProbes(target: ProbeTarget, deps: RenderProbeDeps): string[] {
  const snapshot = (): TuneSnapshot => ({
    autoTune: deps.tune.autoTune(),
    tuneLevel: deps.tune.level(),
    renderScale: deps.renderScale(),
    envSec: deps.envSec(),
    shadow: deps.sunLight.shadow.mapSize.x,
  });

  const probes: Record<string, unknown> = {
    /* 画质档读 / 切换：手动切档即退出集显自适应（S8/B9），`__bwwAutoTune` 可重新打开 */
    __bwwQuality: () => deps.quality(),
    __bwwSetQuality: (q: RenderQuality) => {
      deps.tune.setAutoTune(false);
      deps.setQuality(q);
      return { quality: deps.quality(), autoTune: deps.tune.autoTune() };
    },
    __bwwAutoTune: (on = true): TuneReply => {
      deps.tune.setAutoTune(on);
      return { ...snapshot(), bloom: deps.tune.config().bloom };
    },
    /* 性能基线（S8/B8）：fps 为指数滑动平均（约一秒半收敛）；DC/tri 读 three 内建统计，
       采数时先跑动十几秒再读，别拿刚入城的第一帧当基线。 */
    __bwwPerf: () => ({
      fps: Number(fpsOf(deps.frameStats).toFixed(1)),
      jsMs: Number(deps.frameStats.jsMsEma.toFixed(1)),
      drawCalls: deps.renderer.info.render.calls,
      triangles: deps.renderer.info.render.triangles,
      geometries: deps.renderer.info.memory.geometries,
      textures: deps.renderer.info.memory.textures,
      programs: deps.renderer.info.programs?.length ?? 0,
      quality: deps.quality(),
      dpr: deps.renderer.getPixelRatio(),
      ...snapshot(),
      bloomOn: deps.tune.config().bloom,
      hidden: deps.pageHidden(),
      /* 累计帧数：e2e 按帧判停滞，不按墙钟 */
      frames: deps.frameStats.frames,
      /* T8.5 首屏：模块求值 → 首个出画帧 / 遮罩收起（用户可操作） */
      firstFrameMs: roundOrNull(deps.firstFrameMs()),
      interactiveMs: roundOrNull(deps.interactiveMs()),
      /* T8.8：显卡上下文丢失中（true 时整帧跳过，等 restored） */
      contextLost: deps.contextLost(),
    }),
    /* 阴影调参（S8 真机 A/B）：auto=false 定格阴影贴图，省掉上百个 casters 的每帧重绘 */
    __bwwShadow: (auto: boolean, once = false) => {
      deps.renderer.shadowMap.autoUpdate = auto;
      if (once) deps.renderer.shadowMap.needsUpdate = true;
      return {
        auto,
        enabled: deps.renderer.shadowMap.enabled,
        size: deps.sunLight.shadow.mapSize.x,
      };
    },
    /**
     * 改阴影贴图边长：必须先 dispose 旧的 FBO 再置空。
     *
     * <p>three 只在 `map === null` 时重建渲染目标；留着旧 map 只改 `mapSize`，
     * 下一帧仍然按旧分辨率出图，探针会「改了但没变」。</p>
     */
    __bwwShadowSize: (size: number) => {
      deps.sunLight.shadow.mapSize.set(size, size);
      deps.sunLight.shadow.map?.dispose();
      deps.sunLight.shadow.map = null;
      deps.renderer.shadowMap.needsUpdate = true;
      return deps.sunLight.shadow.mapSize.x;
    },
    /* P5 A/B：按名显隐顶层组——量化各块 DC/fps 贡献，先测再改 */
    __bwwSetVisible: (namePart: string, visible: boolean) => {
      const hits: string[] = [];
      deps.scene.children.forEach((child) => {
        if ((child.name || '').includes(namePart)) {
          child.visible = visible;
          hits.push(child.name);
        }
      });
      return hits;
    },
    /* 整体开关阴影贴图：enabled 变更要联动材质重编译，否则首帧还是旧程序 */
    __bwwShadowMap: (enabled: boolean) => {
      deps.renderer.shadowMap.enabled = enabled;
      deps.renderer.shadowMap.needsUpdate = true;
      deps.scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh) return;
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const material of materials) material.needsUpdate = true;
      });
      return enabled;
    },
    /* P7：子树明细下钻（实现见 scene-probe.ts） */
    __bwwDump: (namePart: string) => dumpSubtree(deps.scene, namePart),
    /**
     * 导出一棵子树上挂的 Canvas 贴图（P5.3：评审"该不该降分辨率"的唯一硬证据）。
     *
     * <p>贴图是 `document.createElement('canvas')` 造的、从不挂进 DOM，所以
     * `querySelectorAll('canvas')` 一条都拿不到——只看渲染结果的话，"贴图没画"
     * 和"贴图被挡住了"在截图里长得一模一样。这里让 canvas 自己吐出 dataURL，
     * 该看的是画本身，不是它碰巧被摆在哪。</p>
     *
     * <p>只收 Canvas 贴图：压缩纹理（KTX 等）的 `image` 是 mip 数组，没有 `toDataURL`。</p>
     */
    __bwwTex: (namePart: string): TextureDumpEntry[] => {
      const out: TextureDumpEntry[] = [];
      deps.scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh || !(mesh.name || '').includes(namePart)) return;
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const material of materials) {
          const map = (material as THREE.MeshBasicMaterial).map;
          const image = map?.image as (HTMLCanvasElement & { toDataURL?: () => string }) | null;
          if (!image?.toDataURL) continue;
          out.push({
            mesh: mesh.name,
            material: material.name || material.type,
            w: image.width,
            h: image.height,
            url: image.toDataURL('image/png'),
          });
        }
      });
      return out;
    },
    /* 场景构成（S8，实现见 scene-probe.ts） */
    __bwwScene: () => sceneStats(deps.scene),
    /**
     * P5.3 加载预算：资产字节 + 阴影贴图 + 渲染器计数，**同一帧取**。
     *
     * <p>传顶层组名匹配串可只量一棵子树（殿内传 `'bww-interior'`），不传量整场。
     * 找不匹配时退回整场——宁可给大数，不要给 0，否则预算表会把「量错了」读成「很轻」。</p>
     */
    /**
     * P5.3 资产清单：全量条目 + 按归属聚合，回答「这 80 多兆是谁在占」。
     *
     * <p>`__bwwBudget().top` 只给前 8 名：判「有没有超标」够用，判「下一刀砍谁」不够——
     * 砍掉地面之后粉墨登场的又是另一批名字，而总量可能只动 1%。这里给全量，
     * 并且把同一归属（一座殿、一个 GLB、一根材质）的几何与贴图合起来算一行。</p>
     *
     * @param namePart 顶层组名匹配串（殿内传 `'bww-interior'`）；不传量整场
     * @param limit 只截断 `items`，合计与聚合始终是全量
     */
    __bwwAssets: (namePart?: string, limit = 40): AssetListing => {
      const root = namePart
        ? (deps.scene.children.find((c) => (c.name || '').includes(namePart)) ?? deps.scene)
        : deps.scene;
      return listSceneAssets(root, limit);
    },
    /**
     * P5.3 第九片：匾额懒建读数。判「这一局开局时有没有真的只发占位」，
     * 以及「走过之后还剩几块没画」。
     *
     * <p>三个数配着看：`total` 是开场登记的块数（`?plaque=all` 时为 0）、
     * `built` 是已换真图、`pending` 是仍挂占位。`unmatched` 恒应为 0——非 0 说明
     * 有匾的占位图没挂到任何网格上（合批吃掉或材质没进场景），那块匾会一直空着。</p>
     */
    __bwwPlaques: (): PlaqueLazyStats => deps.plaqueLazy(),
    /** P5.3 第廿一片：殿匾图集——块数 / 图集尺寸 / 材质名，确认合批生效 */
    __bwwPlaqueAtlas: (): PlaqueAtlasStats | null => deps.plaqueAtlas?.() ?? null,
    __bwwBudget: (namePart?: string): BudgetReply => {
      const root = namePart
        ? (deps.scene.children.find((c) => (c.name || '').includes(namePart)) ?? deps.scene)
        : deps.scene;
      const budget = estimateSceneBudget(root);
      const side = deps.sunLight.shadow.mapSize.x;
      return {
        ...budget,
        shadowBytes: deps.sunLight.shadow.map ? side * side * 4 : 0,
        drawCalls: deps.renderer.info.render.calls,
        triangles: deps.renderer.info.render.triangles,
        rendererGeometries: deps.renderer.info.memory.geometries,
        rendererTextures: deps.renderer.info.memory.textures,
        programs: deps.renderer.info.programs?.length ?? 0,
      };
    },
  };

  for (const [name, probe] of Object.entries(probes)) {
    target[name] = probe;
  }
  return Object.keys(probes);
}

function roundOrNull(value: number | null): number | null {
  return value === null ? null : Math.round(value);
}
