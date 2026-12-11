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

/** 单种材质的主题规格：只写差异，未写字段沿用 {@link makeMaterial} 的默认值。 */
export interface MatSpec {
  color: number;
  roughness?: number;
  metalness?: number;
  emissive?: number;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
}

/**
 * 全城材质调色盘：键与 {@link CityMaterials} 一一对应。
 *
 * <p>场景主题（古韵 / 霓虹）之间的差别只在这张表里，几何、贴图挂载规则与
 * 明暗关系都不动——换纪不换城。</p>
 */
export type MaterialPalette = Record<keyof CityMaterials, MatSpec>;

/** 古韵调色盘：与场景主题抽取前的取值逐位一致，默认走它。 */
export const CLASSIC_MATERIALS: MaterialPalette = {
  wall: { color: 0x8b8478, roughness: 0.95 },
  wallDark: { color: 0x6f695f, roughness: 0.95 },
  stone: { color: 0xd6cfbd, roughness: 0.85 },
  /* matStone 是给压顶、栏板这类小构件做高光用的，整面用它在正午 IBL 下白得刺眼
   * （批4 首轮实拍），所以门洞抱框 / 台明另给一档更暗的整石。 */
  ashlar: { color: 0xb9b09b, roughness: 0.9 },
  road: { color: 0x9a9384, roughness: 0.98 },
  red: { color: 0x8f3a2c, roughness: 0.8 },
  redDark: { color: 0x6b2a20, roughness: 0.85 },
  gold: { color: 0xc9a13a, roughness: 0.45, metalness: 0.55 },
  wood: { color: 0x5d3a25, roughness: 0.9 },
  woodDark: { color: 0x3f2a1c, roughness: 0.92 },
  leaf: { color: 0x3f6b45, roughness: 0.95 },
  zoneEntertain: { color: 0x7a4a3c, roughness: 0.96 },
  zoneCourier: { color: 0x4d5c66, roughness: 0.96 },
  zoneObserve: { color: 0x3f4c63, roughness: 0.96 },
  zoneAcademy: { color: 0x4f5d47, roughness: 0.96 },
  royalRoof: { color: 0x9c7426, roughness: 0.58, metalness: 0.18 },
  sideRoof: { color: 0x3c6b5a, roughness: 0.55, metalness: 0.18 },
  water: { color: 0x2f5a66, roughness: 0.16, metalness: 0.08, transparent: true, opacity: 0.74 },
  lantern: { color: 0xff5a3c },
  lanternGlow: { color: 0xff6a3c, opacity: 0.16 },
};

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
 *
 * <p>`palette` 是场景主题的唯一换色入口：古韵走默认值，霓虹纪传入另一张表即全城换色，
 * 材质对象与贴图挂载规则都不变（静态合批共用同一批材质对象，改色即时生效）。</p>
 */
export function createCityMaterials(
  quality: MaterialQuality,
  textures: MaterialTextures = DEFAULT_TEXTURES,
  palette: MaterialPalette = CLASSIC_MATERIALS,
): CityMaterials {
  const wall = makeMaterial(palette.wall.color, palette.wall);
  const wallDark = makeMaterial(palette.wallDark.color, palette.wallDark);
  const stone = makeMaterial(palette.stone.color, palette.stone);
  const ashlar = makeMaterial(palette.ashlar.color, palette.ashlar);
  const road = makeMaterial(palette.road.color, palette.road);
  const red = makeMaterial(palette.red.color, palette.red);
  const redDark = makeMaterial(palette.redDark.color, palette.redDark);
  const gold = makeMaterial(palette.gold.color, palette.gold);
  const wood = makeMaterial(palette.wood.color, palette.wood);
  const woodDark = makeMaterial(palette.woodDark.color, palette.woodDark);
  const leaf = makeMaterial(palette.leaf.color, palette.leaf);
  const zoneEntertain = makeMaterial(palette.zoneEntertain.color, palette.zoneEntertain);
  const zoneCourier = makeMaterial(palette.zoneCourier.color, palette.zoneCourier);
  const zoneObserve = makeMaterial(palette.zoneObserve.color, palette.zoneObserve);
  const zoneAcademy = makeMaterial(palette.zoneAcademy.color, palette.zoneAcademy);
  const royalRoof = makeMaterial(palette.royalRoof.color, palette.royalRoof);
  const sideRoof = makeMaterial(palette.sideRoof.color, palette.sideRoof);
  const water = makeMaterial(palette.water.color, palette.water);
  const lantern = new THREE.MeshBasicMaterial({ color: palette.lantern.color });
  const lanternGlow = new THREE.MeshBasicMaterial({
    color: palette.lanternGlow.color,
    transparent: true,
    opacity: palette.lanternGlow.opacity ?? 0.16,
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
 * 把调色盘写到既有材质对象上（换纪用，不重建材质、不重建场景）。
 *
 * <p>静态合批后全城共用同一批材质对象，所以换色只需就地改 `color/roughness/emissive`：
 * 下一次绘制即全城生效，draw call 与几何零变化。</p>
 *
 * <p>未在调色盘里写的物理参数回到 {@link makeMaterial} 的出厂口径，而不是保留上一纪的
 * 数值——否则"霓虹 → 古韵"会留下上一纪的金属度，越切越亮。</p>
 *
 * @param materials 建城时的材质表
 * @param palette 目标调色盘
 */
export function applyMaterialPalette(materials: CityMaterials, palette: MaterialPalette): void {
  for (const key of Object.keys(palette) as (keyof CityMaterials)[]) {
    const spec = palette[key];
    const mat = materials[key];
    mat.color.setHex(spec.color);
    if (mat instanceof THREE.MeshStandardMaterial) {
      mat.roughness = spec.roughness ?? 0.88;
      mat.metalness = spec.metalness ?? 0.02;
      mat.emissive.setHex(spec.emissive ?? 0x000000);
      mat.emissiveIntensity = spec.emissiveIntensity ?? 1;
      mat.transparent = spec.transparent ?? false;
      mat.opacity = spec.opacity ?? 1;
    } else if (spec.opacity !== undefined) {
      // 灯笼光晕的半透与叠加混合是几何层的设定，只改透明度、不动 blending
      mat.opacity = spec.opacity;
    }
  }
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
