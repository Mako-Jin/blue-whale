/**
 * 场景主题包（城池进化）：古韵 / 霓虹。
 *
 * <p>主题 = 一张材质调色盘 + 一张天光调色盘 + 一个后处理高光色。**不含几何、布局、
 * 碰撞与资产**——换纪只换表面（[ADR-005](../../../../../../docs/design/adr/ADR-005-scene-theme-surface-only.md)）。</p>
 *
 * <p>古韵包直接引用 {@link CLASSIC_MATERIALS} / {@link CLASSIC_SKY_PALETTE} 两个默认表，
 * 不做拷贝：两者是同一份数据，拷贝会让"改了默认表却忘了改主题包"这类漂移有机会发生。</p>
 */
import * as THREE from 'three';
import { CLASSIC_MATERIALS, type MaterialPalette } from './city-materials';
import {
  CLASSIC_SKY_PALETTE,
  LANTERN_BASE_COLOR,
  LANTERN_LIT_COLOR,
  type SkyPalette,
} from './climate';
import { GATE_PLAQUE_CLASSIC, type GatePlaqueInk } from './plaque';
import { PLAQUE_CLASSIC_COLORS } from './textures';

/** 场景主题 ID（`stellar` 星河纪需要新资产，另立项） */
export type SceneThemeId = 'classic' | 'neon';

/** 主题的后处理风味：暗部由天光快照给，这里只补高光染色 */
export interface SceneGrade {
  /** 高光染色（古韵暖金 / 霓虹青绿） */
  highTint: number;
}

/**
 * 灯笼纸罩两色（未点亮 / 点亮）。
 *
 * <p>为什么必须进主题包：`city-daynight` 每帧都用这两色重写灯笼材质的 color
 * （按昼夜 `lanternOn` 插值），主题包里的 `materials.lantern` 会被覆盖——
 * 只改材质表不改这里，霓虹纪的灯笼仍是暖橙。</p>
 */
export interface SceneLanternColors {
  base: number;
  lit: number;
}

/**
 * 地面网格（霓虹纪专属装饰）。
 *
 * <p>地面本身是顶点色，不重算、不换贴图；换纪只在城内平地上叠一张网格平面
 * （城内 192×192 恒为 y=0，见 `terrain.ts` 红线），退纪即移除、零残留。</p>
 */
export interface SceneGroundGrid {
  color: number;
  /** 边长（米） */
  size: number;
  /** 格距（米）：`size / cell` 必须是整数，否则网格线不落边 */
  cell: number;
  opacity: number;
}

/** 一个完整的场景主题包 */
export interface SceneThemePack {
  id: SceneThemeId;
  /** 中文名（HUD 切换入口显示） */
  label: string;
  materials: MaterialPalette;
  sky: SkyPalette;
  grade: SceneGrade;
  /** 灯笼纸罩两色（逐帧被 `city-daynight` 用于昼夜插值） */
  lantern: SceneLanternColors;
  /**
   * 匾额配色：`bg/fg` 是漆地匾（殿匾图集与单张匾），`gate` 是城门楼金字面片。
   *
   * <p>两条绘制链的参数完全不同（前者地色+字色，后者渐变+边框+描边+落影+自发光），
   * 但它们同属"匾"，换纪时必须一起换——只换一半会得到"青殿匾 + 金城门匾"。</p>
   */
  plaque: { bg: string; fg: string; gate: GatePlaqueInk };
  /** 地面网格：不写则不加任何 draw call（古韵无网格） */
  ground?: SceneGroundGrid;
}

/** 古韵：与现状逐位一致，作为基准与回退 */
export const CLASSIC_SCENE_THEME: SceneThemePack = {
  id: 'classic',
  label: '古韵',
  materials: CLASSIC_MATERIALS,
  sky: CLASSIC_SKY_PALETTE,
  grade: { highTint: 0xffd2a0 },
  // 直接引用气候层的常量：灯笼两色只此一份，不在主题包里抄第二份
  lantern: { base: LANTERN_BASE_COLOR, lit: LANTERN_LIT_COLOR },
  // 同上：匾额两色引用贴图层常量，古韵与"没接主题"的绘制默认值必然一致
  plaque: { bg: PLAQUE_CLASSIC_COLORS.bg, fg: PLAQUE_CLASSIC_COLORS.fg, gate: GATE_PLAQUE_CLASSIC },
};

/**
 * 霓虹纪（赛博古城）：同一批古建几何，只换表面语言。
 *
 * <p>三条口径：礼制红转绛紫（保留文化锚点而不是全盘去色）、金色构件提高金属度做边光、
 * 灯笼/水面改自发光青（夜城的光源必须是自发光，靠主光打不出来）。</p>
 */
export const NEON_SCENE_THEME: SceneThemePack = {
  id: 'neon',
  label: '霓虹',
  materials: {
    wall: { color: 0x2b3440, roughness: 0.95 },
    wallDark: { color: 0x1d2530, roughness: 0.95 },
    stone: { color: 0x3a4756, roughness: 0.85 },
    ashlar: { color: 0x2f3a47, roughness: 0.9 },
    road: { color: 0x1a222c, roughness: 0.98 },
    red: { color: 0x6e2540, roughness: 0.8 },
    redDark: { color: 0x451a2c, roughness: 0.85 },
    gold: { color: 0xd9b45a, roughness: 0.32, metalness: 0.8 },
    wood: { color: 0x2a2d3a, roughness: 0.9 },
    woodDark: { color: 0x1f222c, roughness: 0.92 },
    leaf: { color: 0x1f4a44, roughness: 0.95 },
    zoneEntertain: { color: 0x3a2a44, roughness: 0.96 },
    zoneCourier: { color: 0x26323e, roughness: 0.96 },
    zoneObserve: { color: 0x243248, roughness: 0.96 },
    zoneAcademy: { color: 0x24413a, roughness: 0.96 },
    // 檐口霓虹线：琉璃瓦本体压暗，靠 emissive 勾出檐线（不加新 pass）
    royalRoof: {
      color: 0x2a3b52,
      roughness: 0.5,
      metalness: 0.3,
      emissive: 0x0e3a4a,
      emissiveIntensity: 0.6,
    },
    sideRoof: {
      color: 0x22384a,
      roughness: 0.5,
      metalness: 0.3,
      emissive: 0x0e3a4a,
      emissiveIntensity: 0.6,
    },
    // 夜水自发光：靠反射是照不出青色的
    water: {
      color: 0x0d3b4a,
      roughness: 0.12,
      metalness: 0.1,
      emissive: 0x0a2a33,
      emissiveIntensity: 1,
      transparent: true,
      opacity: 0.74,
    },
    lantern: { color: 0x22d3ee },
    lanternGlow: { color: 0x22d3ee, opacity: 0.22 },
  },
  sky: {
    // 日间偏冷青、夜间近黑蓝、黄昏紫到青的过渡
    dayTop: new THREE.Color(0x061428),
    dayBot: new THREE.Color(0x0e3a52),
    nightTop: new THREE.Color(0x02040a),
    nightBot: new THREE.Color(0x071622),
    duskTop: new THREE.Color(0x1b1140),
    duskBot: new THREE.Color(0x2aa0b8),
    sunLow: new THREE.Color(0x9fe8ff),
    sunNoon: new THREE.Color(0xdff6ff),
    sunDusk: new THREE.Color(0x8ad8ff),
    hemiNight: new THREE.Color(0x101a3a),
    hemiDay: new THREE.Color(0x6fa8d8),
    fogHaze: new THREE.Color(0x0a1a24),
    shadowBase: new THREE.Color(0x0a1b3a),
    shadowDusk: new THREE.Color(0x141c44),
    moon: new THREE.Color(0x9fb2ff),
    cloudLit: new THREE.Color(0xdfe9ff),
    cloudShade: new THREE.Color(0x3a4a5e),
    bloomDay: 0.3,
    bloomNight: 0.55,
    vignetteDay: 0.4,
    vignetteNight: 0.55,
    envNight: 0.55,
    envDay: 0.8,
    starsScale: 0.6,
    cloudBase: 0.15,
  },
  grade: { highTint: 0x2ee6a8 },
  // 未点亮时是深青的纸罩，点亮即青色霓虹（与 materials.lantern 同色）
  lantern: { base: 0x0e2a33, lit: 0x22d3ee },
  // 深蓝漆地 + 青色题字：夜里匾是"发光的招牌"，不是一块暖金木牌
  plaque: {
    bg: '#0b1424',
    fg: '#22d3ee',
    // 城门金漆换青：渐变上亮下沉保持不变，只把"金"换成"青"，描边落到深蓝
    gate: {
      border: 'rgba(34,211,238,0.62)',
      grad: ['#d6f9ff', '#67e8f9', '#22b8d4'],
      outline: 'rgba(6,16,28,0.8)',
      shadow: 'rgba(0,0,0,0.5)',
      emissive: 0x22d3ee,
    },
  },
  /* 24m 格距与城内 192m 边长整除（8 格）：网格线正好落在外墙内沿一圈 */
  ground: { color: 0x22d3ee, size: 192, cell: 24, opacity: 0.14 },
};

/** 已实现的主题包；`stellar` 尚无资产与数据，查不到时回退古韵 */
export const SCENE_THEMES: Partial<Record<SceneThemeId, SceneThemePack>> = {
  classic: CLASSIC_SCENE_THEME,
  neon: NEON_SCENE_THEME,
};

/**
 * 判断任意值是否是已实现的场景主题 ID。
 *
 * <p>URL `?theme=` 与本地偏好都可能带脏值（旧版本、手改），换纪前必须过这一道。</p>
 */
export function isSceneThemeId(value: unknown): value is SceneThemeId {
  return typeof value === 'string' && value in SCENE_THEMES;
}

/**
 * 按 ID 取主题包，未实现或非法时回退古韵。
 *
 * @param id 主题 ID（可为脏值）
 * @returns 主题包（永不为空）
 */
export function getSceneTheme(id: unknown): SceneThemePack {
  return isSceneThemeId(id) ? (SCENE_THEMES[id] as SceneThemePack) : CLASSIC_SCENE_THEME;
}
