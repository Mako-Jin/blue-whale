/**
 * 蓝鲸城拆除台账（P5.2 第四十九片）。
 *
 * <p>为什么要单独立账：qiankun 卸载、进出其他子应用、热重载都会走到 `dispose()`，
 * 而它原先是一段六十行的顺序调用。这类代码的特点是**错一步不报错**——
 * 少拆一个模块就是一块显存/一个定时器/一个 rAF 漏在页面上，症状是「来回切几次之后越来越卡」
 * 或者「卸载后还在放视频」。顺序也有讲究：</p>
 *
 * <ul>
 *   <li>先拆**持有外部资源**的（天气粒子、屏风幕布的 MediaStream），再走
 *       `scene.traverse` 扫几何——反过来扫完再拆，粒子池会拿着已释放的贴图再画一帧；</li>
 *   <li>`scene.traverse` 里同一份材质会被多个 Mesh 引用，必须靠 `Set` 去重
 *       （或由各模块自己保证只拆一次，见 `interior.dispose` 的注释）；</li>
 *   <li>渲染器最后：`renderer.dispose()` 之后任何一次 `render()` 都是未定义行为。</li>
 * </ul>
 *
 * <p>本模块只做「按台账顺序调用 + 场景扫尾」，不判断该不该拆——幂等由调用方
 * （`city.ts` 的 `disposed` 标记）负责。</p>
 */
import * as THREE from 'three';
import { isPooledAvatarGeometry, releaseAvatarGeometryPool } from './avatar';

/** 任何带 `dispose()` 的子模块。 */
export interface Disposable {
  dispose(): void;
}

/**
 * 带 `destroy()` 的面板类模块（问话 / 喊话 / 角色面板）。
 *
 * <p>这两套命名是历史遗留：DOM 面板当年就叫 `destroy`，场景模块叫 `dispose`。
 * 台账如实照抄，不做统一——改名的收益抵不上一次全仓替换的风险。</p>
 */
export interface Destroyable {
  destroy(): void;
}

/** 拆除台账：字段名即模块名，顺序在 {@link disposeCity} 里固定。 */
export interface CityTeardown {
  /** 牌坊 / 数据厅 / 契约概览（连 30s 厅刷新定时器一起收） */
  halls: Disposable;
  /** 殿内厅堂：几何按材质合批，交给它自己的 dispose 才不会重复释放共享材质 */
  interior: Disposable;
  /** 建城期登记的一次性清理函数（事件解绑、定时器等）；跑完要清空 */
  cleanups: Array<() => void>;
  /** NPC 搭话气泡的定时器 */
  npcTalk: Disposable;
  /** 角色面板要连带把句柄置空，所以是个回调而不是 Disposable */
  destroyCharPanel: () => void;
  npcChat: Destroyable | null;
  brain: Disposable;
  sayPanel: Destroyable | null;
  speech: Disposable | null;
  audio: Disposable;
  /** 屏风页：幕布 MediaStream 与 <video> 不在场景图里，必须它自己收 */
  cityScreens: Disposable;
  playerRig: Disposable;
  npcs: Disposable;
  channel: Disposable;
  peerActors: Disposable;
  minimap: Disposable;
  cityHud: Disposable;
  portalLabels: Disposable;
  npcLabels: Disposable;
  screens: Disposable;
  /** 天气粒子：几何/材质/贴图由它自己持有，先收再走 scene.traverse */
  weatherFx: Disposable;
  scene: THREE.Scene;
  postfx: Disposable;
  env: Disposable | null;
  renderer: THREE.WebGLRenderer;
}

/**
 * 按固定顺序拆除一座城。
 *
 * <p>顺序即台账，改动前先读文件头那三条：外部资源 → 场景图 → 后处理/env → 渲染器。</p>
 */
export function disposeCity(t: CityTeardown): void {
  // ① 业务模块：先收定时器与外部资源，避免扫尾之后它们还在回调里访问场景
  t.halls.dispose();
  t.interior.dispose();
  for (const fn of t.cleanups) fn();
  t.cleanups.length = 0;
  t.npcTalk.dispose();
  t.destroyCharPanel();
  t.npcChat?.destroy();
  t.brain.dispose();
  t.sayPanel?.destroy();
  t.speech?.dispose();
  t.audio.dispose();
  t.cityScreens.dispose();
  t.playerRig.dispose();
  t.npcs.dispose();
  t.channel.dispose();
  t.peerActors.dispose();
  t.minimap.dispose();
  t.cityHud.dispose();
  t.portalLabels.dispose();
  t.npcLabels.dispose();
  t.screens.dispose();
  t.weatherFx.dispose();

  // ② 场景图 sweep：几何 / 材质 / 贴图逐个释放，然后清空子节点
  sweepScene(t.scene);
  // 人物几何是全城共用的池（avatar.ts），sweep 故意跳过它——这里统一收，
  // 否则「退出再进」会拿到一批已释放的球体，表现是人物只剩一层壳
  releaseAvatarGeometryPool();

  // ③ 后处理与烘焙环境贴图，最后才是渲染器
  t.postfx.dispose();
  t.env?.dispose();
  t.renderer.dispose();
  t.renderer.domElement.remove();
}

/**
 * 场景扫尾：几何、材质、材质上挂的贴图。
 *
 * <p>用 `Set` 去重是必须的——合批之后一份材质会被几十个 Mesh 共用，
 * 逐个 `dispose()` 在 WebGL 层是幂等的，但会把 `dispose` 事件发几十次，
 * 任何监听该事件的模块都会被打乱。</p>
 */
export function sweepScene(scene: THREE.Scene): void {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  const texs = new Set<THREE.Texture>();

  scene.traverse((obj) => {
    const o = obj as THREE.Mesh;
    if (o.geometry) geos.add(o.geometry);
    const list = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const mat of list) {
      mats.add(mat);
      for (const v of Object.values(mat)) {
        const tex = v as THREE.Texture;
        if (tex && tex.isTexture) texs.add(tex);
      }
    }
  });

  for (const tex of texs) tex.dispose();
  for (const mat of mats) mat.dispose();
  for (const geo of geos) {
    // 人物几何来自共享池（avatar.ts）：它不归场景图所有，由 disposeCity 收池
    if (!isPooledAvatarGeometry(geo)) geo.dispose();
  }
  scene.clear();
}
