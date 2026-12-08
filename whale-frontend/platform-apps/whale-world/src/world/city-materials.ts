/**
 * 蓝鲸城材质工厂与全城材质表（P5.2 第四十八片）。
 *
 * <p>为什么单独成模块：二十种材质原先散在 `city.ts` 的建城段里，改一处配色要翻三千行；
 * 更要紧的是「哪些材质挂贴图、哪些必须留纯色」只写在注释里，low 档（软渲染 e2e）与
 * mid/high 的差别没有任何地方能断言。</p>
 *
 * <p>三条硬口径：</p>
 * <ul>
 *   <li>贴图**不承担颜色**，只做 ±8% 的雨痕 / 霉斑 / 颗粒调制——纯色 MeshStandardMaterial
 *       在 IBL + ACES 下大面积墙面是一块发光板，所以底色仍由材质 baseColor 给；</li>
 *   <li>`road` **不挂贴图**：环路 RingGeometry 的 UV 是圆盘映射，贴上去是放射状拉花；</li>
 *   <li>**low 档一律不挂**：512²×3 张 anisotropy=8 的贴图在 SwiftShader 下拖帧率，
 *       寻路 / 导览按帧推进会卡；e2e 断言不依赖像素，无图不影响冒烟。</li>
 * </ul>
 *
 * <p>贴图函数允许注入：`textures.ts` 用 `document.createElement('canvas')` 现画贴图，
 * 单测里没有 DOM。默认走真实实现，测试传替身即可断言「哪个档位挂了几张图、挂了谁」。</p>
 */
import * as THREE from 'three';
import { scaleBoxUV } from './city-geometry';
import { applyBrickMap, applyPlasterMap, applyStoneMap } from './textures';

/** 画质档：与 `city.ts` / `city-debug-render.ts` 的 `Quality` 同一口径。 */
export type MaterialQuality = 'high' | 'mid' | 'low';

/** `makeMaterial` 的选项：只暴露真正用到的几项，其余走 three 默认值。 */
export interface MatOptions {
  roughness?: number;
  metalness?: number;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
  flat?: boolean;
}

/**
 * 材质工厂。默认值刻意与 three 的出厂值不同（`roughness` 0.88 / `metalness` 0.02）：
 * 蓝鲸城是石木砖瓦的哑光世界，金属感只在 `gold` 这类构件上单独给。
 */
export function makeMaterial(color: number, opts: MatOptions = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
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
}

/** 全城材质表。键名去掉 `mat` 前缀，调用方按需改名接回（下游一处不用动）。 */
export interface CityMaterials {
  wall: THREE.MeshStandardMaterial;
  wallDark: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  /** 门洞抱框 / 台明用的整石：比 `stone` 暗两档，整面用它才不刺眼 */
  ashlar: THREE.MeshStandardMaterial;
  road: THREE.MeshStandardMaterial;
  red: THREE.MeshStandardMaterial;
  redDark: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  /** 深色木作：长凳腿、影戏台框这类小件 */
  woodDark: THREE.MeshStandardMaterial;
  /** 坊内前庭的树冠：只给院中小树用，别拿去刷山体植被 */
  leaf: THREE.MeshStandardMaterial;
  /** 外城四区地块（P3.1）：暖褐娱乐 / 青灰驿传 / 夜蓝观象 / 墨绿学园 */
  zoneEntertain: THREE.MeshStandardMaterial;
  zoneCourier: THREE.MeshStandardMaterial;
  zoneObserve: THREE.MeshStandardMaterial;
  zoneAcademy: THREE.MeshStandardMaterial;
  /** 皇城中轴专用黄琉璃瓦：只在皇城序列里用，避免污染其他殿的配色 */
  royalRoof: THREE.MeshStandardMaterial;
  /** 皇城配殿绿琉璃：等级腰檐与配殿 GLB 同色 */
  sideRoof: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  lantern: THREE.MeshBasicMaterial;
  lanternGlow: THREE.MeshBasicMaterial;
}

/** 贴图挂载三件套的注入面（单测替身用；默认走 `textures.ts` 真实实现）。 */
export interface MaterialTextures {
  brick: (mat: THREE.MeshStandardMaterial) => void;
  stone: (mat: THREE.Material) => void;
  plaster: (mat: THREE.Material) => void;
}

const DEFAULT_TEXTURES: MaterialTextures = {
  brick: applyBrickMap,
  stone: applyStoneMap,
  plaster: applyPlasterMap,
};

/**
 * 建一次全城材质表。
 *
 * <p>`quality` 只决定「挂不挂贴图」，不决定颜色与物理参数——低档是**少图**不是**少色**，
 * 否则同一场景在软渲染下会变成另一座城，截图与 A/B 都没法比。</p>
 */
export function createCityMaterials(
  quality: MaterialQuality,
  textures: MaterialTextures = DEFAULT_TEXTURES,
): CityMaterials {
  const wall = makeMaterial(0x8b8478, { roughness: 0.95 });
  const wallDark = makeMaterial(0x6f695f, { roughness: 0.95 });
  const stone = makeMaterial(0xd6cfbd, { roughness: 0.85 });
  /* matStone 是给压顶、栏板这类小构件做高光用的，整面用它在正午 IBL 下白得刺眼
   * （批4 首轮实拍），所以门洞抱框 / 台明另给一档更暗的整石。 */
  const ashlar = makeMaterial(0xb9b09b, { roughness: 0.9 });
  const road = makeMaterial(0x9a9384, { roughness: 0.98 });
  const red = makeMaterial(0x8f3a2c, { roughness: 0.8 });
  const redDark = makeMaterial(0x6b2a20, { roughness: 0.85 });
  const gold = makeMaterial(0xc9a13a, { roughness: 0.45, metalness: 0.55 });
  const wood = makeMaterial(0x5d3a25, { roughness: 0.9 });
  const woodDark = makeMaterial(0x3f2a1c, { roughness: 0.92 });
  const leaf = makeMaterial(0x3f6b45, { roughness: 0.95 });
  const zoneEntertain = makeMaterial(0x7a4a3c, { roughness: 0.96 });
  const zoneCourier = makeMaterial(0x4d5c66, { roughness: 0.96 });
  const zoneObserve = makeMaterial(0x3f4c63, { roughness: 0.96 });
  const zoneAcademy = makeMaterial(0x4f5d47, { roughness: 0.96 });
  const royalRoof = makeMaterial(0x9c7426, { roughness: 0.58, metalness: 0.18 });
  const sideRoof = makeMaterial(0x3c6b5a, { roughness: 0.55, metalness: 0.18 });
  const water = makeMaterial(0x2f5a66, {
    roughness: 0.16,
    metalness: 0.08,
    transparent: true,
    opacity: 0.74,
  });
  const lantern = new THREE.MeshBasicMaterial({ color: 0xff5a3c });
  const lanternGlow = new THREE.MeshBasicMaterial({
    color: 0xff6a3c,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  if (quality !== 'low') {
    textures.brick(wall);
    textures.brick(wallDark);
    textures.stone(stone);
    textures.plaster(red);
    textures.plaster(redDark);
  }

  return {
    wall,
    wallDark,
    stone,
    ashlar,
    road,
    red,
    redDark,
    gold,
    wood,
    woodDark,
    leaf,
    zoneEntertain,
    zoneCourier,
    zoneObserve,
    zoneAcademy,
    royalRoof,
    sideRoof,
    water,
    lantern,
    lanternGlow,
  };
}

/**
 * 盒体工厂：建 `BoxGeometry` 后按世界尺寸（米）缩 UV，再套材质并默认投影/受影。
 *
 * <p>UV 必须在几何层缩：直接 `BoxGeometry(w,h,d)` 的 UV 是 0~1，一块 40 米的城墙
 * 与一块 2 米的栏板会分到同一张砖纹的同一段，贴图密度完全不同（`scaleBoxUV` 用
 * `TEX_METERS` 把它折算成「每米几块砖」）。</p>
 *
 * <p>`city-palaces.ts` / `district-wall.ts` 等子模块都通过注入名 `box` 拿到本函数，
 * 签名保持不变——它们在单测里用替身。</p>
 */
export function makeBox(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  cast = true,
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  scaleBoxUV(geo, w, h, d);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}
