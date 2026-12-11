/**
 * 场景主题「应用层」（3D N2b）：把一份 {@link SceneThemePack} 落到看得见的对象上。
 *
 * <p>主题包本身（`scene-theme.ts`）只有数据，这里回答"落到哪儿、怎么过渡"：</p>
 * <ul>
 *   <li><b>材质</b>：静态合批后全城共用同一批材质对象，就地改色即全城生效——不重建、
 *       不新增 draw call。过渡期逐帧把 20 项规格插值，落点仍走
 *       {@link applyMaterialPalette} 取精确值，避免浮点漂移越切越偏；</li>
 *   <li><b>贴图</b>：古韵挂砖/石/灰泥，霓虹摘下——古建纹理与霓虹色互相打架，而
 *       "换纪"只换表面语言，不该让砖缝继续定义材质。原图在建城时记一份，退纪即挂回；</li>
 *   <li><b>天光</b>：不重建快照、不加新 pass，只维护一份<i>可变</i>调色盘并逐帧插值，
 *       `computeSky(frame, input, liveSky)` 直接读它，天空/雾/日月/泛光/暗角一起走；</li>
 *   <li><b>地面网格</b>：城内 192×192 恒为 y=0（`terrain.ts` 红线），叠一条
 *       {@link THREE.GridHelper} 即 1 个 draw call；退纪移除，零残留；</li>
 *   <li><b>HUD</b>：只写 `<html data-scene-theme>`，配色覆盖全在 `index.css` 的
 *       一行选择器里，布局尺寸一个不动。</li>
 * </ul>
 *
 * <p>硬约束：换纪不换城。几何、布局、碰撞、任务、模型一概不碰；低画质档仍允许换色，
 * 但跳过地面网格（"低档是少图不是少色"的既有口径）。</p>
 */
import * as THREE from 'three';
import { CLASSIC_SKY_PALETTE, type SkyPalette } from './climate';
import {
  applyMaterialPalette,
  type CityMaterials,
  type MatSpec,
  type MaterialPalette,
} from './city-materials';
import {
  getSceneTheme,
  isSceneThemeId,
  type SceneGroundGrid,
  type SceneThemeId,
  type SceneThemePack,
} from './scene-theme';

/** 换纪过渡时长（秒）：看得清颜色在走，又不至于点完像没反应 */
export const SCENE_THEME_SWITCH_SECONDS = 0.6;

/** 本地偏好键（值与 `SceneThemeId` 同形，读坏了按古韵） */
export const SCENE_THEME_STORE_KEY = 'bww.scene-theme';

/** 网格抬高（米）：贴地会与地面 z-fighting，4cm 在 4000 远裁面下仍分得清 */
const GROUND_GRID_LIFT = 0.04;

/** 只依赖 getItem/setItem 的最小存储接口：测试传假实现，隐私模式传 null */
export interface SceneThemeStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function defaultStore(): SceneThemeStore | null {
  try {
    return window.localStorage;
  } catch {
    // Safari 隐私模式 / 禁用 Cookie 时连读属性都会抛
    return null;
  }
}

/** 读上次的纪年；读不到、读坏了都按古韵（首次进入不该是霓虹）。 */
export function readStoredSceneTheme(store: SceneThemeStore | null = defaultStore()): SceneThemeId {
  try {
    const raw = store?.getItem(SCENE_THEME_STORE_KEY);
    return isSceneThemeId(raw) ? raw : 'classic';
  } catch {
    return 'classic';
  }
}

/** 存纪年偏好；存不下不影响本次切换。 */
export function writeStoredSceneTheme(
  id: SceneThemeId,
  store: SceneThemeStore | null = defaultStore(),
): void {
  try {
    store?.setItem(SCENE_THEME_STORE_KEY, id);
  } catch {
    // 配额满 / 隐私模式：忽略
  }
}

/**
 * 解析 `?theme=` 验收参数。
 *
 * <p>只认已实现的 ID：脏值返回 null，调用方据此判断"没传主题参数"，
 * 而不会把脏值写进本地偏好。参数本身也**不写**偏好（`?theme=neon` 是一次演示，
 * 不是用户的选择）。</p>
 */
export function parseSceneThemeParam(value: string | null): SceneThemeId | null {
  const v = (value ?? '').trim().toLowerCase();
  return isSceneThemeId(v) ? v : null;
}

/* ==========================================================================
 * 天光调色盘：可变副本 + 拷贝 + 插值
 *
 * <p>主题包里的调色盘是只读单例（古韵包甚至直接引用 `CLASSIC_SKY_PALETTE`），
 * 所以运行时维护一份可写副本，`computeSky` 每帧读它；换纪插值只写副本。</p>
 * ========================================================================== */

/** 建一份可写副本（整场只建一次，逐帧覆写）。 */
export function createLiveSkyPalette(source: SkyPalette = CLASSIC_SKY_PALETTE): SkyPalette {
  return {
    dayTop: source.dayTop.clone(),
    dayBot: source.dayBot.clone(),
    nightTop: source.nightTop.clone(),
    nightBot: source.nightBot.clone(),
    duskTop: source.duskTop.clone(),
    duskBot: source.duskBot.clone(),
    sunLow: source.sunLow.clone(),
    sunNoon: source.sunNoon.clone(),
    sunDusk: source.sunDusk.clone(),
    hemiNight: source.hemiNight.clone(),
    hemiDay: source.hemiDay.clone(),
    fogHaze: source.fogHaze.clone(),
    shadowBase: source.shadowBase.clone(),
    shadowDusk: source.shadowDusk.clone(),
    moon: source.moon.clone(),
    cloudLit: source.cloudLit.clone(),
    cloudShade: source.cloudShade.clone(),
    bloomDay: source.bloomDay,
    bloomNight: source.bloomNight,
    vignetteDay: source.vignetteDay,
    vignetteNight: source.vignetteNight,
    envNight: source.envNight,
    envDay: source.envDay,
    starsScale: source.starsScale,
    cloudBase: source.cloudBase,
  };
}

/** 把 `source` 逐字段写进 `target`（不分配新对象）。 */
export function copySkyPalette(target: SkyPalette, source: SkyPalette): void {
  target.dayTop.copy(source.dayTop);
  target.dayBot.copy(source.dayBot);
  target.nightTop.copy(source.nightTop);
  target.nightBot.copy(source.nightBot);
  target.duskTop.copy(source.duskTop);
  target.duskBot.copy(source.duskBot);
  target.sunLow.copy(source.sunLow);
  target.sunNoon.copy(source.sunNoon);
  target.sunDusk.copy(source.sunDusk);
  target.hemiNight.copy(source.hemiNight);
  target.hemiDay.copy(source.hemiDay);
  target.fogHaze.copy(source.fogHaze);
  target.shadowBase.copy(source.shadowBase);
  target.shadowDusk.copy(source.shadowDusk);
  target.moon.copy(source.moon);
  target.cloudLit.copy(source.cloudLit);
  target.cloudShade.copy(source.cloudShade);
  target.bloomDay = source.bloomDay;
  target.bloomNight = source.bloomNight;
  target.vignetteDay = source.vignetteDay;
  target.vignetteNight = source.vignetteNight;
  target.envNight = source.envNight;
  target.envDay = source.envDay;
  target.starsScale = source.starsScale;
  target.cloudBase = source.cloudBase;
}

const mixNum = (a: number, b: number, t: number): number => a + (b - a) * t;

/** 从 `from` 插值到 `to`，写进 `target`（三份都是预分配对象）。 */
export function lerpSkyPalette(
  target: SkyPalette,
  from: SkyPalette,
  to: SkyPalette,
  t: number,
): void {
  target.dayTop.copy(from.dayTop).lerp(to.dayTop, t);
  target.dayBot.copy(from.dayBot).lerp(to.dayBot, t);
  target.nightTop.copy(from.nightTop).lerp(to.nightTop, t);
  target.nightBot.copy(from.nightBot).lerp(to.nightBot, t);
  target.duskTop.copy(from.duskTop).lerp(to.duskTop, t);
  target.duskBot.copy(from.duskBot).lerp(to.duskBot, t);
  target.sunLow.copy(from.sunLow).lerp(to.sunLow, t);
  target.sunNoon.copy(from.sunNoon).lerp(to.sunNoon, t);
  target.sunDusk.copy(from.sunDusk).lerp(to.sunDusk, t);
  target.hemiNight.copy(from.hemiNight).lerp(to.hemiNight, t);
  target.hemiDay.copy(from.hemiDay).lerp(to.hemiDay, t);
  target.fogHaze.copy(from.fogHaze).lerp(to.fogHaze, t);
  target.shadowBase.copy(from.shadowBase).lerp(to.shadowBase, t);
  target.shadowDusk.copy(from.shadowDusk).lerp(to.shadowDusk, t);
  target.moon.copy(from.moon).lerp(to.moon, t);
  target.cloudLit.copy(from.cloudLit).lerp(to.cloudLit, t);
  target.cloudShade.copy(from.cloudShade).lerp(to.cloudShade, t);
  target.bloomDay = mixNum(from.bloomDay, to.bloomDay, t);
  target.bloomNight = mixNum(from.bloomNight, to.bloomNight, t);
  target.vignetteDay = mixNum(from.vignetteDay, to.vignetteDay, t);
  target.vignetteNight = mixNum(from.vignetteNight, to.vignetteNight, t);
  target.envNight = mixNum(from.envNight, to.envNight, t);
  target.envDay = mixNum(from.envDay, to.envDay, t);
  target.starsScale = mixNum(from.starsScale, to.starsScale, t);
  target.cloudBase = mixNum(from.cloudBase, to.cloudBase, t);
}

/* ==========================================================================
 * 材质：逐帧插值（落点走 applyMaterialPalette 的精确口径）
 * ========================================================================== */

const scratchFrom = new THREE.Color();
const scratchTo = new THREE.Color();

/** 物理参数的出厂口径：与 {@link makeMaterial} / {@link applyMaterialPalette} 同一份 */
const DEFAULT_ROUGHNESS = 0.88;
const DEFAULT_METALNESS = 0.02;

/**
 * 把一张调色盘从当前材质读数里读出（换纪过渡的起点）。
 *
 * <p>不在过渡中直接拿"上一纪的主题包"当起点：连点两下时上一纪还没走完，
 * 从中途跳回上一纪整张色板会闪一下。读当前值即从"此刻所见"继续。</p>
 */
export function readMaterialPalette(materials: CityMaterials): MaterialPalette {
  const out = {} as MaterialPalette;
  for (const key of Object.keys(materials) as (keyof CityMaterials)[]) {
    const mat = materials[key];
    if (mat instanceof THREE.MeshStandardMaterial) {
      out[key] = {
        color: mat.color.getHex(),
        roughness: mat.roughness,
        metalness: mat.metalness,
        emissive: mat.emissive.getHex(),
        emissiveIntensity: mat.emissiveIntensity,
        transparent: mat.transparent,
        opacity: mat.opacity,
      };
    } else {
      out[key] = {
        color: mat.color.getHex(),
        transparent: mat.transparent,
        opacity: mat.opacity,
      };
    }
  }
  return out;
}

/**
 * 把两张调色盘按 `t` 插值写到材质对象上（换纪过渡的中间帧）。
 *
 * <p>未写的物理参数按出厂口径参与插值，理由与 {@link applyMaterialPalette} 相同：
 * 保留上一纪的数值会让往返切换越切越亮。</p>
 */
export function applyMaterialPaletteMix(
  materials: CityMaterials,
  from: MaterialPalette,
  to: MaterialPalette,
  t: number,
): void {
  for (const key of Object.keys(to) as (keyof CityMaterials)[]) {
    const a: MatSpec = from[key];
    const b: MatSpec = to[key];
    const mat = materials[key];
    mat.color.copy(scratchFrom.setHex(a.color)).lerp(scratchTo.setHex(b.color), t);
    if (mat instanceof THREE.MeshStandardMaterial) {
      mat.roughness = mixNum(a.roughness ?? DEFAULT_ROUGHNESS, b.roughness ?? DEFAULT_ROUGHNESS, t);
      mat.metalness = mixNum(a.metalness ?? DEFAULT_METALNESS, b.metalness ?? DEFAULT_METALNESS, t);
      mat.emissive
        .copy(scratchFrom.setHex(a.emissive ?? 0))
        .lerp(scratchTo.setHex(b.emissive ?? 0), t);
      mat.emissiveIntensity = mixNum(a.emissiveIntensity ?? 1, b.emissiveIntensity ?? 1, t);
      mat.transparent = b.transparent ?? false;
      mat.opacity = mixNum(a.opacity ?? 1, b.opacity ?? 1, t);
    } else if (a.opacity !== undefined || b.opacity !== undefined) {
      // 灯笼光晕的半透与叠加混合是几何层的设定：只插透明度，不动 blending
      mat.opacity = mixNum(a.opacity ?? 1, b.opacity ?? 1, t);
      mat.transparent = b.transparent ?? mat.transparent;
    }
  }
}

/* ==========================================================================
 * 地面网格
 * ========================================================================== */

export interface ThemeGridHandle {
  object: THREE.Object3D;
  dispose: () => void;
}

/**
 * 建一张主题地面网格（`LineSegments` 一条 = 1 个 draw call）。
 *
 * <p>抬高 {@link GROUND_GRID_LIFT} 贴地：城内地面是 y=0 的平顶点色网格，
 * 不抬高会与地面 z-fighting 出闪线。</p>
 */
export function createThemeGrid(grid: SceneGroundGrid): ThemeGridHandle {
  const divisions = Math.max(1, Math.round(grid.size / grid.cell));
  const helper = new THREE.GridHelper(grid.size, divisions, grid.color, grid.color);
  helper.name = 'scene-theme-grid';
  helper.position.y = GROUND_GRID_LIFT;
  const mat = helper.material;
  mat.transparent = true;
  mat.opacity = grid.opacity;
  mat.depthWrite = false;
  // 网格是换纪时增删的对象，不参与静态合批，也不需要逐帧重算矩阵
  helper.matrixAutoUpdate = false;
  helper.updateMatrix();
  return {
    object: helper,
    dispose: () => {
      helper.removeFromParent();
      helper.geometry.dispose();
      mat.dispose();
    },
  };
}

/* ==========================================================================
 * 控制器：换纪入口
 * ========================================================================== */

export interface SceneThemeSwitchDeps {
  /** 建城时的材质表（共享对象，就地改色即全城生效） */
  materials: CityMaterials;
  scene: THREE.Scene;
  quality: 'high' | 'mid' | 'low';
  /** 写 `data-scene-theme` 的根节点；默认 `<html>`，测试传 null */
  root?: HTMLElement | null;
  /** 切换生效（含起手那次）后回调：HUD 文案刷新等 */
  onChange?: (theme: SceneThemePack) => void;
  /** 过渡时长（秒），缺省 {@link SCENE_THEME_SWITCH_SECONDS} */
  durationSec?: number;
}

export interface SceneThemeSwitch {
  /** 当前（目标）主题包 */
  current: () => SceneThemePack;
  /** 天光调色盘：逐帧被插值，直接传给 `computeSky`（同一个对象） */
  sky: () => SkyPalette;
  /** 后处理高光染色：逐帧被插值，直接交给 `postfx.setTint` */
  highTint: () => THREE.Color;
  /** 灯笼纸罩两色（逐帧插值；`city-daynight` 用它重写灯笼材质色） */
  lanternBase: () => THREE.Color;
  lanternLit: () => THREE.Color;
  /** 换纪；`immediate` 用于起手落地（不播过渡） */
  apply: (id: SceneThemeId, immediate?: boolean) => void;
  /** 每帧推进过渡；无过渡时是一次比较就返回 */
  update: (dt: number) => void;
  dispose: () => void;
}

/**
 * 建换纪控制器。
 *
 * <p>建城时材质是古韵、贴图已挂好；调用方在首帧之前 `apply(初始主题, true)`
 * 落地一次即可（建城路径不必区分 theme，材质表仍只有一处入口）。</p>
 */
export function createSceneThemeSwitch(deps: SceneThemeSwitchDeps): SceneThemeSwitch {
  const { materials, scene } = deps;
  const duration = deps.durationSec ?? SCENE_THEME_SWITCH_SECONDS;
  const root =
    deps.root !== undefined
      ? deps.root
      : typeof document !== 'undefined'
        ? document.documentElement
        : null;

  /** 建城时各材质挂的贴图（退纪时原样挂回） */
  const originalMaps = new Map<keyof CityMaterials, THREE.Texture | null>();
  for (const key of Object.keys(materials) as (keyof CityMaterials)[]) {
    originalMaps.set(key, materials[key].map ?? null);
  }

  const liveSky = createLiveSkyPalette();
  const fromSky = createLiveSkyPalette();
  const liveHighTint = new THREE.Color();
  const fromHighTint = new THREE.Color();
  const scratchHighTint = new THREE.Color();
  /** 过渡起点：切换那一帧从材质里读出来的实际值（连点也不闪） */
  let fromMaterials: MaterialPalette = readMaterialPalette(materials);

  let pack: SceneThemePack = getSceneTheme('classic');
  liveHighTint.setHex(pack.grade.highTint);
  fromHighTint.copy(liveHighTint);
  /* 灯笼两色会被 city-daynight 每帧重写，这里同样逐帧插值后交给它 */
  const liveLanternBase = new THREE.Color(pack.lantern.base);
  const liveLanternLit = new THREE.Color(pack.lantern.lit);
  const fromLanternBase = new THREE.Color(pack.lantern.base);
  const fromLanternLit = new THREE.Color(pack.lantern.lit);

  let elapsed = duration;
  let grid: ThemeGridHandle | null = null;
  let gridTheme: SceneThemeId | null = null;

  const setDataset = (theme: SceneThemePack): void => {
    if (root) {
      root.dataset.sceneTheme = theme.id;
    }
  };

  /** 古韵挂砖/石/灰泥，霓虹摘下：换纪只换表面语言，不让砖缝继续定义材质 */
  const syncMaps = (theme: SceneThemePack): void => {
    const wantTextures = theme.id === 'classic';
    for (const [key, original] of originalMaps) {
      const mat = materials[key];
      const next = wantTextures ? original : null;
      if (mat.map === next) continue;
      mat.map = next;
      // map 从有到无会改 program 的 cacheKey，必须显式重编译，否则旧贴图采样仍在
      mat.needsUpdate = true;
    }
  };

  /** 网格只在有 `ground` 且非低画质档时存在；同主题重建没意义 */
  const syncGrid = (theme: SceneThemePack): void => {
    if (gridTheme === theme.id && (grid !== null || !theme.ground)) return;
    grid?.dispose();
    grid = null;
    gridTheme = theme.id;
    if (!theme.ground || deps.quality === 'low') return;
    grid = createThemeGrid(theme.ground);
    scene.add(grid.object);
  };

  /** 落到精确值（起手 / 过渡结尾 / 无过渡切换） */
  const snapTo = (theme: SceneThemePack): void => {
    copySkyPalette(liveSky, theme.sky);
    applyMaterialPalette(materials, theme.materials);
    liveHighTint.setHex(theme.grade.highTint);
    liveLanternBase.setHex(theme.lantern.base);
    liveLanternLit.setHex(theme.lantern.lit);
  };

  setDataset(pack);
  syncMaps(pack);
  syncGrid(pack);

  return {
    current: () => pack,
    sky: () => liveSky,
    highTint: () => liveHighTint,
    lanternBase: () => liveLanternBase,
    lanternLit: () => liveLanternLit,
    apply(id, immediate = false) {
      const next = getSceneTheme(id);
      if (next.id === pack.id) return;
      pack = next;
      syncMaps(next);
      syncGrid(next);
      // HUD 换肤立刻生效：按钮文案与 3D 的 0.6s 过渡并行，点完就有回应
      setDataset(next);
      if (immediate || duration <= 0) {
        snapTo(next);
        elapsed = duration;
      } else {
        // 起点取"此刻的可见值"：连点两下也不会跳回上一纪的完整色板
        fromMaterials = readMaterialPalette(materials);
        copySkyPalette(fromSky, liveSky);
        fromHighTint.copy(liveHighTint);
        fromLanternBase.copy(liveLanternBase);
        fromLanternLit.copy(liveLanternLit);
        elapsed = 0;
      }
      deps.onChange?.(next);
    },
    update(dt) {
      if (elapsed >= duration) return;
      elapsed = Math.min(duration, elapsed + dt);
      const raw = elapsed / duration;
      const t = raw * raw * (3 - 2 * raw);
      applyMaterialPaletteMix(materials, fromMaterials, pack.materials, t);
      lerpSkyPalette(liveSky, fromSky, pack.sky, t);
      liveHighTint.copy(fromHighTint).lerp(scratchHighTint.setHex(pack.grade.highTint), t);
      liveLanternBase.copy(fromLanternBase).lerp(scratchHighTint.setHex(pack.lantern.base), t);
      liveLanternLit.copy(fromLanternLit).lerp(scratchHighTint.setHex(pack.lantern.lit), t);
      if (elapsed >= duration) {
        // 结尾落精确值，避免插值误差累积成"越切越偏"
        snapTo(pack);
      }
    },
    dispose() {
      grid?.dispose();
      grid = null;
      gridTheme = null;
    },
  };
}
