/**
 * 殿内 —— 可以走进去的室内厅堂。
 *
 * <p><b>为什么要另起一间厅，而不是把城里的殿身挖空：</b>城里 30 座殿坊的殿身
 * 都是实心 box（7×9 米上下），台基、屋顶、廊柱、匾额全按"从外面看"建的，
 * 既没有内墙面也没有顶棚内面；要在原地挖出可走的内部，等于把 30 座建筑几何、
 * 碰撞、屋顶遮挡、室内光照全部重做一遍。而玩家的动线其实只有一条：
 * <b>走到殿门前 → 进殿 → 在殿里走 → 到案前看数 → 出殿</b>。所以这里按
 * {@code datahall.ts} 已经验证过的"空间隔离"做法：厅堂是一间自包含的 Group，
 * 驻留在城池上空（{@link INTERIOR_ORIGIN}），平时 {@code visible=false}，
 * 进殿时才显形、才参与渲染与光照，对城池的 drawcall 零影响。</p>
 *
 * <p><b>和"数据厅"的区别：</b>数据厅（V 键）是固定机位的只读展厅；这里是
 * <b>可自由行走</b>的殿内，玩家用同一套 WASD / 相机在厅里游览，走到公案前
 * 按 E 才把该殿的业务屏风贴脸打开——屏风是"搬"进来的，不是另建一块，
 * 所以登录态、权限、轮询都是同一份。</p>
 *
 * <p><b>尺寸：</b>面阔 18m × 进深 14m × 檐高 7m。大屏（5.0×3.1）立在公案之后
 * 仍有富余，玩家站在案前 4 米处能一眼看到整块屏风；两侧留出 3 米以上的
 * 通行带，撑得开第三人称相机（室内相机距离收到 7.5 米）。</p>
 *
 * <p><b>主题化（本轮改造）：</b>壳（地面/四壁/柱梁/天花/公案/屏座）只建一次；
 * 每殿的差异由 {@link interiorTheme} 数据驱动——主题陈设在 `present()` 时
 * 重建（`interior-props.ts`），门外庭院背景重画一张 Canvas，光色、地毯色、
 * 格扇透光色随分区切换。换殿不重建壳，只换「内脏」，室内始终是一个 draw call
 * 预算可控的自包含 Group。</p>
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Blocker } from './collision';
import { interiorTheme, type InteriorTheme, type InteriorZone } from './interior-themes';
import { buildThemeProps, type PropMaterials } from './interior-props';
import { BACKDROP_SIZE, paintInteriorBackdrop } from './interior-backdrop';
import { createInteriorCourt } from './interior-court';
import { getUiLanguage } from './uiLang';
import { DEFAULT_LIGHT_RIG, interiorLightRig, interiorLook } from './interior-schema';

/**
 * 厅堂驻地：城池上空、且水平方向远离所有碰撞盒。
 *
 * <p>水平坐标必须离开城池（|x|、|z| 都远大于 150）：屏风的"视线遮挡剔除"
 * 是拿城池的碰撞盒做 2D 线段判断，厅堂若落在城池正上方，从相机到屏风的
 * 线段会和下方某座殿的盒子相交，屏风会被自己的厅判成"隔墙"而整块收掉。</p>
 */
export const INTERIOR_ORIGIN = { x: 0, y: 400, z: 600 };

/** 厅堂内部尺寸（局部坐标，原点在地面中心） */
export const INTERIOR_SIZE = { w: 18, d: 14, h: 7 };

/** 门洞（南墙中央）：宽 3.6、高 4.2，够第三人称相机跟着进出 */
const DOOR_W = 3.6;
const DOOR_H = 4.2;
/** 门扇全开时的内摆角（弧度，约 77°） */
const DOOR_SWING = 1.35;

/** 墙厚（米）。薄墙省顶点，但太薄会让相机贴墙时穿帮，0.4 是能挡住的最小值 */
const WALL_T = 0.4;

/** 主屏风落位（局部坐标）：公案之后、后墙之前 */
export const INTERIOR_SCREEN = { x: 0, y: 1.9, z: -5.2 };

/**
 * 角色离殿门的距离 → 门扇开度（P4.1「门自动开合」）。
 *
 * <p>5 米内全开、9 米外全关，中间线性；写死两档距离而不是按帧判定，
 * 是为了让测试能直接验证，也避免玩家在门槛来回走时门扇抖动。</p>
 */
export function doorOpenAmount(distance: number): number {
  const OPEN_AT = 5;
  const CLOSE_AT = 9;
  if (distance <= OPEN_AT) return 1;
  if (distance >= CLOSE_AT) return 0;
  return (CLOSE_AT - distance) / (CLOSE_AT - OPEN_AT);
}

/**
 * 东耳房（P4.2 多房间首批）：主厅东墙外一间 6×5 米小屋，经 2.4 米门洞相通。
 *
 * <p>只增加一间小房，不重排主厅：玩家仍从南门进、到公案看屏风，愿意多走两步
 * 可以拐进耳房小坐。尺寸同时供几何、碰撞与殿内小地图使用，改一处三处同步。</p>
 */
export const INTERIOR_EAST_ROOM = {
  /** 与主厅东墙共面 */
  x0: INTERIOR_SIZE.w / 2,
  /** 耳房东墙 */
  x1: INTERIOR_SIZE.w / 2 + 8,
  w: 8,
  d: 6.5,
  z0: -3.25,
  z1: 3.25,
  /** 与主厅同高：第三人称相机在主厅是按 7 米净高调的，压矮会穿顶 */
  h: INTERIOR_SIZE.h,
  doorW: 2.4,
  doorH: 3,
} as const;

/** 耳房小案的交互点（局部坐标）：案上摊着旧档，可按 E 翻看 */
export const INTERIOR_SIDE_DESK = {
  x: (INTERIOR_EAST_ROOM.x0 + INTERIOR_EAST_ROOM.x1) / 2,
  z: INTERIOR_EAST_ROOM.z0 + 0.9,
};

/** 一殿的室内身份：只换匾额、色彩与案上陈设，几何复用 */
export interface InteriorSpec {
  nodeKey: string;
  /** 殿名（已按当前语言解析） */
  name: string;
  /** 副题（英文/拼音条） */
  sub?: string;
  /** 主色：地毯与坐垫取它，缺省朱红 */
  accent?: number;
}

export interface InteriorPose {
  x: number;
  z: number;
  yaw: number;
}

export interface InteriorHandle {
  group: THREE.Group;
  /** 设为某殿（重画匾额、换地毯色）。同一间厅反复用，不重建几何 */
  present: (spec: InteriorSpec) => void;
  /** 入殿落点（门内 2.4 米，面朝殿内） */
  spawn: () => InteriorPose;
  /** 出殿落点（门内 1 米，面朝门外） */
  exitAt: () => InteriorPose;
  /** 室内碰撞盒（世界坐标；替换城池 BLOCKERS 用） */
  blockers: () => Blocker[];
  /** 厅中心（调试与相机用） */
  center: () => { x: number; y: number; z: number };
  /** 殿内灯：拨亮 / 拨暗（P4.6 可互动家具） */
  setLights: (on: boolean) => void;
  /** 右侧灯架前的交互点（世界坐标） */
  lampSpot: () => { x: number; z: number; radius: number };
  /** 香炉：添香 / 熄香（P4.6 第二件可互动家具） */
  setIncense: (on: boolean) => void;
  /** 香炉前的交互点（世界坐标） */
  incenseSpot: () => { x: number; z: number; radius: number };
  /** 殿门开度：0 关 / 1 全开（P4.1 门自动开合） */
  setDoorOpen: (open: number) => void;
  /** 殿门中心（世界坐标；按玩家距离决定开合） */
  doorSpot: () => { x: number; z: number };
  /** 耳房小案前的交互点（世界坐标） */
  deskSpot: () => { x: number; z: number; radius: number };
  dispose: () => void;
}

/** 世界坐标 = 驻地 + 局部坐标 */
function world(lx: number, lz: number): { x: number; z: number } {
  return { x: INTERIOR_ORIGIN.x + lx, z: INTERIOR_ORIGIN.z + lz };
}

/** 把几何转成非索引并烘焙位移，便于按材质合批 */
function box(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  ry = 0,
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  if (ry !== 0) {
    g.rotateY(ry);
  }
  return g.toNonIndexed();
}

function cyl(
  rTop: number,
  rBottom: number,
  h: number,
  seg: number,
  x: number,
  y: number,
  z: number,
): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(rTop, rBottom, h, seg);
  g.translate(x, y, z);
  return g.toNonIndexed();
}

/**
 * 匾额纹理：深底金字，横排。
 *
 * <p>与城里 `plaqueTexture` 同口径（深底 + 描金），但室内匾是<b>背光</b>的，
 * 所以底色更亮一档、字更亮，否则站在案前看过去是一块黑洞。</p>
 */
function plaqueTexture(name: string, sub: string): THREE.CanvasTexture {
  const W = 1024;
  const H = 384;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#3a2a1c');
    grad.addColorStop(1, '#241a11');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // 双层描金边框
    ctx.strokeStyle = '#c9a24a';
    ctx.lineWidth = 8;
    ctx.strokeRect(20, 20, W - 40, H - 40);
    ctx.strokeStyle = 'rgba(201,162,74,0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(38, 38, W - 76, H - 76);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e8c877';
    ctx.shadowColor = 'rgba(232,200,119,0.55)';
    ctx.shadowBlur = 18;
    // 殿名可能 2–5 字，按字数收字号，最长的一档（如"数枢殿"）也能撑满
    const size = Math.min(190, Math.floor(760 / Math.max(name.length, 1)));
    ctx.font = `600 ${size}px "Songti SC", "STSong", "SimSun", serif`;
    ctx.fillText(name, W / 2, H / 2 - (sub ? 18 : 0));

    if (sub) {
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(201,162,74,0.72)';
      ctx.font = '600 44px "Segoe UI", Arial, sans-serif';
      ctx.fillText(sub.slice(0, 28).toUpperCase(), W / 2, H / 2 + 118);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** 分区门额：进门回头就能看到「自己在皇城 / 内城 / 外城」 */
const ZONE_LABELS: Record<InteriorZone, { zh: string; en: string }> = {
  royal: { zh: '皇城', en: 'ROYAL CITY' },
  district: { zh: '内城', en: 'INNER CITY' },
  outer: { zh: '外城', en: 'OUTER CITY' },
};

/**
 * 分区门额纹理：深底描金，主文按当前语言、副文另一种语言。
 *
 * @param zone 室内分区
 * @returns Canvas 纹理（调用方负责 dispose）
 */
function zonePlaqueTexture(zone: InteriorZone): THREE.CanvasTexture {
  const W = 768;
  const H = 240;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#33251a');
    grad.addColorStop(1, '#1f1711');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = '#c9a24a';
    ctx.lineWidth = 6;
    ctx.strokeRect(14, 14, W - 28, H - 28);
    ctx.strokeStyle = 'rgba(201,162,74,0.42)';
    ctx.lineWidth = 2;
    ctx.strokeRect(28, 28, W - 56, H - 56);

    const label = ZONE_LABELS[zone];
    const english = getUiLanguage() === 'en-US';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e8c877';
    ctx.font = english
      ? '600 66px "Segoe UI", Arial, sans-serif'
      : '600 96px "Songti SC", "STSong", "SimSun", serif';
    ctx.fillText(english ? label.en : label.zh, W / 2, H / 2 - 16);
    ctx.fillStyle = 'rgba(201,162,74,0.72)';
    ctx.font = '600 30px "Segoe UI", Arial, sans-serif';
    ctx.fillText(english ? label.zh : label.en, W / 2, H / 2 + 62);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * 格扇纹理：木格 + 糊纸的暖光。
 *
 * <p>室内不能真开窗（一开就看见天空盒和城池），但四壁全封闭会闷得像地窖。
 * 做法是在侧墙上贴一块自发光的面：格心透出暮色般的暖光，看起来像"外面天还亮着"，
 * 实际一点光都没透进来。</p>
 */
function latticeTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 768;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const glow = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, H * 0.7);
    glow.addColorStop(0, '#f6e3bd');
    glow.addColorStop(0.6, '#dcc094');
    glow.addColorStop(1, '#8f7554');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // 格心：细木条切成小方格
    ctx.strokeStyle = 'rgba(74,46,28,0.85)';
    ctx.lineWidth = 6;
    const cols = 4;
    const rows = 6;
    for (let i = 1; i < cols; i++) {
      ctx.beginPath();
      ctx.moveTo((W / cols) * i, 0);
      ctx.lineTo((W / cols) * i, H);
      ctx.stroke();
    }
    for (let i = 1; i < rows; i++) {
      ctx.beginPath();
      ctx.moveTo(0, (H / rows) * i);
      ctx.lineTo(W, (H / rows) * i);
      ctx.stroke();
    }
    // 外框加粗
    ctx.lineWidth = 18;
    ctx.strokeRect(9, 9, W - 18, H - 18);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createInterior(scene: THREE.Scene): InteriorHandle {
  const group = new THREE.Group();
  group.name = 'bww-interior';
  group.position.set(INTERIOR_ORIGIN.x, INTERIOR_ORIGIN.y, INTERIOR_ORIGIN.z);
  group.visible = false;
  scene.add(group);

  const W = INTERIOR_SIZE.w;
  const D = INTERIOR_SIZE.d;
  const H = INTERIOR_SIZE.h;

  /* ---------------------------------------------------------------- 材质 */

  /** 金砖地：深灰褐、低反光。 roughness 卡在 0.62——太亮会像塑料，太哑看不出砖缝 */
  const matFloor = new THREE.MeshStandardMaterial({
    color: 0x33291f,
    roughness: 0.62,
    metalness: 0.08,
  });
  /** 台明与柱础：汉白玉偏暖 */
  const matStone = new THREE.MeshStandardMaterial({ color: 0x9d907a, roughness: 0.9 });
  /** 墙面：米色抹灰 */
  const matWall = new THREE.MeshStandardMaterial({ color: 0x8d7b62, roughness: 0.96 });
  /** 朱柱 */
  const matPillar = new THREE.MeshStandardMaterial({ color: 0x76291f, roughness: 0.78 });
  /** 梁枋：青绿彩画底 */
  const matBeam = new THREE.MeshStandardMaterial({ color: 0x2c5548, roughness: 0.8 });
  /** 天花与家具：深栗木 */
  const matWood = new THREE.MeshStandardMaterial({ color: 0x3d2a1c, roughness: 0.85 });
  /** 描金构件 */
  const matGold = new THREE.MeshStandardMaterial({
    color: 0xb08d3e,
    roughness: 0.5,
    metalness: 0.55,
  });
  /** 坐垫/地毯：随殿换色 */
  const matTextile = new THREE.MeshStandardMaterial({ color: 0x7a2f28, roughness: 0.95 });
  /** 格扇（自发光，模拟天光透纸） */
  const matLattice = new THREE.MeshBasicMaterial({ map: latticeTexture(), toneMapped: false });
  /** 案上摊开的卷宗：米色纸 */
  const matPaper = new THREE.MeshStandardMaterial({ color: 0xd9cbaa, roughness: 0.95 });
  /** 深栗木：柜体背板、抽屉、桌椅腿 */
  const matWoodDark = new THREE.MeshStandardMaterial({ color: 0x2b1d13, roughness: 0.9 });
  /** 铁 / 青铜件：包角、锁、兵器 */
  const matMetal = new THREE.MeshStandardMaterial({
    color: 0x55595e,
    roughness: 0.42,
    metalness: 0.75,
  });
  /** 陶器：粮罐、茶具 */
  const matCeramic = new THREE.MeshStandardMaterial({ color: 0x6d8a7c, roughness: 0.35 });
  /** 粮食 / 土黄：粮囤、舆图山形 */
  const matGrain = new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.9 });
  /** 玉 / 水色：漏刻水面、浑仪中心 */
  const matJade = new THREE.MeshStandardMaterial({
    color: 0x4f7f6a,
    roughness: 0.32,
    metalness: 0.1,
  });
  /** 朱红：印泥、旗帜、鼓身 */
  const matRed = new THREE.MeshStandardMaterial({ color: 0x8f2f24, roughness: 0.8 });
  /** 深红：戏台梁枋 */
  const matRedDark = new THREE.MeshStandardMaterial({ color: 0x5e1d16, roughness: 0.85 });
  /** 炭火：炉膛自发光 */
  const matEmber = new THREE.MeshStandardMaterial({
    color: 0xff7a2a,
    emissive: 0xff5a10,
    emissiveIntensity: 1.4,
    roughness: 0.7,
  });
  /** 经史子集四色卷轴：后墙书格与主题书格共用 */
  const scrollColors = [0xb08d3e, 0x8a5a34, 0x4a6b5a, 0x6b3a3a].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }),
  );
  /* 殿外庭院专用材质：按分区换色，不能复用壳材质（否则会把厅内墙柱一起染了） */
  const matCourtStone = new THREE.MeshStandardMaterial({ color: 0xb9b09b, roughness: 0.9 });
  const matCourtWall = new THREE.MeshStandardMaterial({ color: 0x8f3a2c, roughness: 0.94 });
  const matCourtRoof = new THREE.MeshStandardMaterial({
    color: 0x9c7426,
    roughness: 0.55,
    metalness: 0.18,
  });
  const matCourtWood = new THREE.MeshStandardMaterial({ color: 0x76291f, roughness: 0.8 });

  /** 主题陈设共用材质包（与壳同源，换殿只重建几何、不重建材质） */
  const propMaterials: PropMaterials = {
    wood: matWood,
    woodDark: matWoodDark,
    gold: matGold,
    stone: matStone,
    textile: matTextile,
    paper: matPaper,
    metal: matMetal,
    ceramic: matCeramic,
    grain: matGrain,
    jade: matJade,
    red: matRed,
    redDark: matRedDark,
    ember: matEmber,
    scrolls: scrollColors,
  };

  /* ---------------------------------------------------------------- 合批 */
  /* 每类材质一个 BufferGeometry 列表，最后 merge 成一个 mesh：
     室内有 8 根柱、十几道梁枋、几十根格条，逐件 add 会产生上百个 draw call，
     在集显上比整座城的城墙还贵。合批后固定 7 个静态 mesh。 */
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const put = (mat: THREE.Material, geo: THREE.BufferGeometry) => {
    const list = buckets.get(mat);
    if (list) {
      list.push(geo);
    } else {
      buckets.set(mat, [geo]);
    }
  };

  /* ---------------------------------------------------------------- 地面与台明 */
  // 台明：比厅堂外扩 1.2 米、下沉 1 米，俯视时不至于像悬空的一块板
  put(matStone, box(W + 2.4, 1.0, D + 2.4, 0, -0.9, 0));
  // 金砖地：略高于台明顶面
  put(matFloor, box(W, 0.3, D, 0, -0.15, 0));

  /* ---------------------------------------------------------------- 四壁 */
  // 后墙
  put(matWall, box(W, H, WALL_T, 0, H / 2, -D / 2));
  // 西山墙
  put(matWall, box(WALL_T, H, D, -W / 2, H / 2, 0));
  // 东山墙：留出耳房门洞（P4.2 多房间首批）
  {
    const R = INTERIOR_EAST_ROOM;
    const sideD = (D - R.doorW) / 2;
    const sideZ = R.doorW / 2 + sideD / 2;
    put(matWall, box(WALL_T, H, sideD, W / 2, H / 2, -sideZ));
    put(matWall, box(WALL_T, H, sideD, W / 2, H / 2, sideZ));
    put(matWall, box(WALL_T, H - R.doorH, R.doorW, W / 2, R.doorH + (H - R.doorH) / 2, 0));
  }
  // 前墙（南）：留门洞，左右各一段 + 门上过梁
  {
    const sideW = (W - DOOR_W) / 2;
    const sideX = DOOR_W / 2 + sideW / 2;
    put(matWall, box(sideW, H, WALL_T, -sideX, H / 2, D / 2));
    put(matWall, box(sideW, H, WALL_T, sideX, H / 2, D / 2));
    put(matWall, box(DOOR_W, H - DOOR_H, WALL_T, 0, DOOR_H + (H - DOOR_H) / 2, D / 2));
  }

  /* ---------------------------------------------------------------- 门框 */
  // 门洞两侧抱框 + 上槛：朱红，明确"这里是一道门"
  put(matPillar, box(0.34, DOOR_H, 0.5, -DOOR_W / 2 - 0.1, DOOR_H / 2, D / 2));
  put(matPillar, box(0.34, DOOR_H, 0.5, DOOR_W / 2 + 0.1, DOOR_H / 2, D / 2));
  put(matPillar, box(DOOR_W + 0.9, 0.4, 0.5, 0, DOOR_H + 0.1, D / 2));

  /* ---------------------------------------------------------------- 门扇（P4.1） */
  // 两扇木门挂在门洞两侧；玩家靠近向内开，走远再合上
  const doorLeaves: Array<{ pivot: THREE.Group; dir: number }> = [];
  {
    const leafW = DOOR_W / 2;
    const leafH = DOOR_H - 0.1;
    for (const sx of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(sx * (DOOR_W / 2), 0, D / 2);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, 0.12), matWoodDark);
      // 门扇自门框向门洞中央展开；pivot 转动时整扇向内摆
      leaf.position.set(-sx * (leafW / 2), leafH / 2, 0);
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      pivot.add(leaf);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.03, 6, 12), matGold);
      ring.position.set(-sx * (leafW - 0.45), 2.3, 0.08);
      pivot.add(ring);
      group.add(pivot);
      doorLeaves.push({ pivot, dir: sx });
    }
  }

  /* ---------------------------------------------------------------- 东耳房（P4.2） */
  {
    const R = INTERIOR_EAST_ROOM;
    const sideCx = (R.x0 + R.x1) / 2;
    // 耳房门框：与南门同色，朝主厅开
    put(matPillar, box(0.5, R.doorH, 0.34, R.x0, R.doorH / 2, -R.doorW / 2 - 0.1));
    put(matPillar, box(0.5, R.doorH, 0.34, R.x0, R.doorH / 2, R.doorW / 2 + 0.1));
    put(matPillar, box(0.5, 0.4, R.doorW + 0.9, R.x0, R.doorH + 0.1, 0));
    // 台明与金砖地
    put(matStone, box(R.w + 0.8, 1.0, R.d + 0.8, sideCx, -0.9, 0));
    put(matFloor, box(R.w, 0.3, R.d, sideCx, -0.15, 0));
    // 三面墙 + 平顶：比主厅矮，是附属房不是第二座正殿
    put(matWall, box(WALL_T, R.h, R.d, R.x1, R.h / 2, 0));
    for (const sz of [-1, 1]) {
      put(matWall, box(R.w, R.h, WALL_T, sideCx, R.h / 2, (sz * R.d) / 2));
    }
    put(matBeam, box(R.w + 0.4, 0.2, R.d + 0.4, sideCx, R.h + 0.1, 0));
    // 东墙格扇窗：给耳房一点光
    const lat = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.8), matLattice);
    lat.position.set(R.x1 - 0.22, 1.7, 0);
    lat.rotation.y = -Math.PI / 2;
    group.add(lat);
    // 一张小案：耳房是候见 / 小坐之处，案上摊着旧档
    put(matWood, box(1.4, 0.1, 0.8, INTERIOR_SIDE_DESK.x, 0.82, INTERIOR_SIDE_DESK.z));
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        put(
          matWoodDark,
          box(
            0.08,
            0.78,
            0.08,
            INTERIOR_SIDE_DESK.x + sx * 0.55,
            0.4,
            INTERIOR_SIDE_DESK.z + sz * 0.25,
          ),
        );
      }
    }
  }

  /* ---------------------------------------------------------------- 柱与梁 */
  // 檐柱 8 根：四角 + 每边中点。柱础石鼓另配
  const colX = W / 2 - 1.7;
  const colZ = D / 2 - 1.7;
  const columns: Array<[number, number]> = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      columns.push([sx * colX, sz * colZ]);
    }
  }
  // 东侧中点让给耳房门洞，只保留西侧中点柱
  columns.push([-colX, 0]);
  for (const [x, z] of columns) {
    put(matPillar, cyl(0.27, 0.31, H - 0.2, 12, x, (H - 0.2) / 2, z));
    put(matStone, cyl(0.42, 0.46, 0.26, 12, x, 0.13, z));
  }

  // 纵向大梁（沿 x）：两根，架在檐柱上
  for (const sz of [-1, 1]) {
    put(matBeam, box(W - 0.8, 0.5, 0.42, 0, H - 0.5, sz * colZ));
  }
  // 横向次梁（沿 z）：三根
  for (const x of [-colX, 0, colX]) {
    put(matBeam, box(0.36, 0.42, D - 0.8, x, H - 0.95, 0));
  }
  // 额枋（贴着四壁一圈，压住墙顶与梁的接缝）
  put(matBeam, box(W - 0.2, 0.34, 0.3, 0, H - 1.3, -D / 2 + 0.3));
  put(matBeam, box(0.3, 0.34, D - 0.2, -W / 2 + 0.3, H - 1.3, 0));
  put(matBeam, box(0.3, 0.34, D - 0.2, W / 2 - 0.3, H - 1.3, 0));

  /* ---------------------------------------------------------------- 天花与藻井 */
  put(matWood, box(W, 0.3, D, 0, H + 0.15, 0));
  // 藻井：三层递减方框，越往里越金
  for (let i = 0; i < 3; i++) {
    const s = 11 - i * 3.2;
    put(matGold, box(s, 0.14, s * (D / W), 0, H - 0.02 - i * 0.08, 0));
  }
  // 中心明镜（小圆盘）
  put(matGold, cyl(1.5, 1.5, 0.1, 24, 0, H - 0.35, 0));

  /* ---------------------------------------------------------------- 地衣（毯） */
  put(matTextile, box(6.4, 0.05, 9.2, 0, 0.025, -0.6));
  // 毯边描金两道
  put(matGold, box(6.8, 0.03, 0.16, 0, 0.04, -5.25));
  put(matGold, box(6.8, 0.03, 0.16, 0, 0.04, 4.05));

  /* ---------------------------------------------------------------- 公案 */
  /* 公案是"在这里办公"的视觉锚点：案面、围板、四条腿，案上摊着卷宗与笔架。
     屏风立在案后 1.2 米，玩家走到案前按 E，视线正好越过案面看到整块屏风。 */
  const deskZ = -4.0;
  put(matWood, box(4.0, 0.16, 1.5, 0, 1.0, deskZ));
  put(matWood, box(3.8, 0.62, 1.2, 0, 0.62, deskZ));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      put(matWood, box(0.18, 0.9, 0.18, sx * 1.75, 0.45, deskZ + sz * 0.55));
    }
  }
  // 案上：摊开的卷宗（浅色薄板）+ 笔架 + 笔 + 印盒
  put(matPaper, box(1.5, 0.03, 0.9, -0.6, 1.1, deskZ + 0.1, 0.06));
  put(matWood, box(0.7, 0.14, 0.28, 0.95, 1.15, deskZ));
  put(matWood, box(0.05, 0.5, 0.05, 0.95, 1.42, deskZ));
  put(matGold, box(0.34, 0.22, 0.34, 1.55, 1.19, deskZ + 0.2));

  // 案后一张圈椅（简化：坐面 + 靠背 + 扶手）
  put(matWood, box(1.0, 0.14, 0.9, 0, 0.52, deskZ - 1.35));
  put(matWood, box(1.0, 1.1, 0.16, 0, 1.1, deskZ - 1.78));
  for (const sx of [-1, 1]) {
    put(matWood, box(0.14, 0.55, 0.9, sx * 0.42, 0.28, deskZ - 1.35));
    put(matWood, box(0.14, 0.22, 0.8, sx * 0.5, 0.78, deskZ - 1.35));
  }
  put(matTextile, box(0.86, 0.08, 0.76, 0, 0.62, deskZ - 1.35));

  /* ---------------------------------------------------------------- 后墙书格 */
  /* 后墙两具立柜由主题陈设统一生成（`interior-props.ts` 的 backCabinet）：
     皇家放卷轴、内城放陶罐货品、外城放书册。这样换殿时柜内东西跟着换，
     但柜体位置不变——室内碰撞盒仍可固定复用。 */

  /* ---------------------------------------------------------------- 屏座 */
  /* 室内不用告示亭（那是街上的东西），改用落地座屏的须弥座：
     一条厚木座 + 两侧抱鼓，屏风插在座中。 */
  put(matWood, box(5.6, 0.3, 0.7, INTERIOR_SCREEN.x, 0.15, INTERIOR_SCREEN.z));
  put(matStone, box(5.9, 0.12, 0.9, INTERIOR_SCREEN.x, 0.05, INTERIOR_SCREEN.z));
  for (const sx of [-1, 1]) {
    put(matGold, box(0.3, 0.5, 0.3, INTERIOR_SCREEN.x + sx * 2.6, 0.42, INTERIOR_SCREEN.z));
  }
  /* 屏壁：屏风之后一块深色木壁。
     屏风纸面是米色的，后墙也是米色的，远看两块糊在一起——刚进殿时玩家
     根本认不出"那里立着一块屏"。加一层深色壁板把纸面衬出来，顺便像是
     屏风本来就嵌在壁龛里。 */
  put(matWood, box(6.6, 4.2, 0.14, 0, 2.2, -D / 2 + 0.36));
  put(matBeam, box(7.0, 0.22, 0.2, 0, 4.38, -D / 2 + 0.36));

  /* ---------------------------------------------------------------- 香炉 */
  put(matGold, cyl(0.34, 0.42, 0.44, 12, 0, 0.32, -1.9));
  put(matGold, cyl(0.4, 0.36, 0.16, 12, 0, 0.62, -1.9));
  put(matGold, cyl(0.08, 0.08, 0.3, 8, 0, 0.82, -1.9));
  // 三足
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    put(matGold, cyl(0.06, 0.08, 0.24, 6, Math.cos(a) * 0.28, 0.12, -1.9 + Math.sin(a) * 0.28));
  }

  /* ---------------------------------------------------------------- 落地灯架 */
  /* 两座灯架：木柱 + 挑出的灯托 + 灯罩（暖色自发光）。
     灯罩单独成 mesh，方便后面按殿调色；PointLight 也挂在灯罩位置。 */
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xffd9a0,
    emissive: 0xffb45e,
    emissiveIntensity: 1.5,
    roughness: 0.6,
  });
  const lampPositions: Array<[number, number]> = [
    [-W / 2 + 3.4, -1.2],
    [W / 2 - 3.4, -1.2],
  ];
  for (const [lx, lz] of lampPositions) {
    put(matWood, cyl(0.11, 0.14, 3.2, 8, lx, 1.6, lz));
    put(matGold, cyl(0.5, 0.42, 0.1, 10, lx, 3.24, lz));
    put(matWood, cyl(0.34, 0.42, 0.2, 10, lx, 0.1, lz));
  }

  /* ---------------------------------------------------------------- 香炉 */
  /* 左侧灯架靠门一侧再立一只三足香炉：炉身随壳合批，炉火与香烟单独成 mesh，
     按 E 添香时点起。与灯架错开 2.4 米，两个交互点不会完全重叠。 */
  const incensePos: [number, number] = [-W / 2 + 3.4, 1.2];
  const [incenseX, incenseZ] = incensePos;
  put(matWood, cyl(0.32, 0.4, 0.86, 10, incenseX, 0.43, incenseZ));
  put(matGold, cyl(0.44, 0.3, 0.26, 12, incenseX, 0.99, incenseZ));
  put(matGold, cyl(0.16, 0.12, 0.08, 8, incenseX, 1.16, incenseZ));

  const incenseEmberMat = new THREE.MeshStandardMaterial({
    color: 0xff8a3a,
    emissive: 0xff5a10,
    emissiveIntensity: 0.06,
    roughness: 0.7,
  });
  const ember = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.1, 10), incenseEmberMat);
  ember.position.set(incenseX, 1.2, incenseZ);
  group.add(ember);

  const smokeMat = new THREE.MeshBasicMaterial({
    color: 0xd8d0c2,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const smoke = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.1, 10, 1, true), smokeMat);
  smoke.position.set(incenseX, 1.95, incenseZ);
  smoke.visible = false;
  group.add(smoke);

  const incenseLight = new THREE.PointLight(0xff9a4a, 0, 3.6, 2);
  incenseLight.position.set(incenseX, 1.6, incenseZ);
  group.add(incenseLight);

  function setIncense(on: boolean): void {
    incenseEmberMat.emissiveIntensity = on ? 1.7 : 0.06;
    smoke.visible = on;
    smokeMat.opacity = on ? 0.26 : 0;
    incenseLight.intensity = on ? 4 : 0;
  }

  /* ---------------------------------------------------------------- 合批写场景 */
  const merged: THREE.Mesh[] = [];
  for (const [mat, list] of buckets) {
    if (list.length === 0) {
      continue;
    }
    const geo = list.length === 1 ? list[0] : mergeGeometries(list, false);
    if (!geo) {
      continue;
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    group.add(mesh);
    merged.push(mesh);
  }

  /* ---------------------------------------------------------------- 灯罩与光源 */
  /* 灯罩材质与点光都留引用：换殿时按主题改色（皇城暖黄、内城米白、外城偏橙） */
  const lampLights: THREE.PointLight[] = [];
  for (const [lx, lz] of lampPositions) {
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.24, 0.52, 12), lampMat);
    shade.position.set(lx, 3.6, lz);
    group.add(shade);

    const light = new THREE.PointLight(0xffc07a, DEFAULT_LIGHT_RIG.on.lamp, 20, 1.7);
    light.position.set(lx, 3.6, lz);
    group.add(light);
    lampLights.push(light);
  }
  /* 屏风洗墙灯：从上方偏前打向屏面。不开阴影——室内一盏阴影灯就够贵，
     而屏面是 CSS3D（不参与光照），照亮的是它背后的墙与座。 */
  const wash = new THREE.PointLight(0xffd7a8, DEFAULT_LIGHT_RIG.on.wash, 18, 1.8);
  wash.position.set(0, 5.2, INTERIOR_SCREEN.z + 1.6);
  group.add(wash);
  /* 环境光：把暗部抬起来。室内没有天光，纯点光会让梁下与墙角全黑 */
  const ambient = new THREE.AmbientLight(0xffe7c8, DEFAULT_LIGHT_RIG.on.ambient);
  group.add(ambient);

  /* ---------------------------------------------------------------- 主题陈设组 */
  /* 壳只建一次；每殿的陈设在这里按主题重建。合批口径与壳一致：同材质合并，
     换一次殿多出的常驻 draw call 约 10 个，且只在进殿时可见。 */
  const propGroup = new THREE.Group();
  propGroup.name = 'bww-interior-props';
  group.add(propGroup);
  const propBuckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  let propMeshes: THREE.Mesh[] = [];
  let currentTheme: InteriorTheme | null = null;
  let dynamicBlockers: Blocker[] = [];
  let blockerCache: Blocker[] | null = null;

  function clearProps(): void {
    for (const mesh of propMeshes) {
      propGroup.remove(mesh);
      mesh.geometry.dispose();
    }
    propMeshes = [];
    propBuckets.clear();
    dynamicBlockers = [];
  }

  function rebuildProps(theme: InteriorTheme): void {
    clearProps();
    const putProp = (mat: THREE.Material, geo: THREE.BufferGeometry) => {
      const list = propBuckets.get(mat);
      if (list) list.push(geo);
      else propBuckets.set(mat, [geo]);
    };
    const locals = buildThemeProps(theme, { w: W, d: D, h: H }, propMaterials, putProp);
    for (const [mat, list] of propBuckets) {
      if (list.length === 0) continue;
      const geo = list.length === 1 ? list[0] : mergeGeometries(list, false);
      if (!geo) continue;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      propGroup.add(mesh);
      propMeshes.push(mesh);
    }
    dynamicBlockers = locals.map((b) => {
      const p = world(b.x, b.z);
      return { x: p.x, z: p.z, hx: b.hx, hz: b.hz, kind: 'hall' as const };
    });
    blockerCache = null;
  }

  /* ---------------------------------------------------------------- 门外庭院 */
  /* 厅悬在城池上空 400 米：门洞若敞着，玩家回头会直接看到天空盒与脚下的城，
     "殿内"当场穿帮。P1.8 起门外先是<b>真实几何</b>：铺地、对面廊庑与两侧连廊，
     玩家站在门内就能看见对面廊庑；再往外才是 Canvas 幕（红墙金瓦 / 灰瓦院墙 /
     外城店招），负责补足远景与分区辨识，零 GLB 体积。 */
  const court = createInteriorCourt(
    { stone: matCourtStone, wall: matCourtWall, roof: matCourtRoof, wood: matCourtWood },
    { doorZ: D / 2 },
  );
  group.add(court);

  const backdropCanvas = document.createElement('canvas');
  backdropCanvas.width = BACKDROP_SIZE.w;
  backdropCanvas.height = BACKDROP_SIZE.h;
  const backdropCtx = backdropCanvas.getContext('2d');
  const backdropTex = new THREE.CanvasTexture(backdropCanvas);
  backdropTex.colorSpace = THREE.SRGBColorSpace;
  const curtainMat = new THREE.MeshBasicMaterial({ map: backdropTex, toneMapped: false });
  const curtain = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), curtainMat);
  curtain.position.set(0, 7.2, D / 2 + 24);
  curtain.rotation.y = Math.PI;
  group.add(curtain);

  function paintBackdrop(theme: InteriorTheme): void {
    if (!backdropCtx) return;
    paintInteriorBackdrop(backdropCtx, theme.backdrop);
    backdropTex.needsUpdate = true;
  }

  // 门廊地面：门外一小段砖地，玩家站在门口不至于看到脚下一片虚空。
  // 这块在合批之后才加，所以单独成 mesh（不要再 put——buckets 已经烧成静态 mesh 了）。
  const porch = new THREE.Mesh(box(DOOR_W + 3, 0.3, 3.4, 0, -0.15, D / 2 + 1.7), matStone);
  group.add(porch);

  /* ---------------------------------------------------------------- 匾额 */
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 1.95),
    new THREE.MeshBasicMaterial({ toneMapped: false }),
  );
  plaque.position.set(0, 4.6, -D / 2 + 0.26);
  group.add(plaque);
  let plaqueTex: THREE.CanvasTexture | null = null;

  /* ---------------------------------------------------------------- 分区门额 */
  /* 门洞上方、朝向厅内：回头即可读到「皇城 / 内城 / 外城」，与门外庭院一起
     回答「我现在在哪」。 */
  const zonePlaqueMat = new THREE.MeshBasicMaterial({ toneMapped: false });
  const zonePlaque = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.0), zonePlaqueMat);
  zonePlaque.position.set(0, DOOR_H + 0.9, D / 2 - 0.24);
  zonePlaque.rotation.y = Math.PI;
  group.add(zonePlaque);
  let zonePlaqueTex: THREE.CanvasTexture | null = null;
  let currentZone: InteriorZone | null = null;

  /* ---------------------------------------------------------------- 格扇（山墙内侧） */
  for (const sx of [-1, 1]) {
    const lat = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.8), matLattice);
    // 东侧格扇北移，给耳房门洞让位
    lat.position.set(sx * (W / 2 - 0.22), 3.0, sx > 0 ? -4.0 : -0.4);
    lat.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
    group.add(lat);
  }

  /* ---------------------------------------------------------------- 室内碰撞 */
  /* 与渲染同一套数字（墙厚、门洞宽、案与书架的位置），不另写一组坐标：
     "看得见却走不过去"和"撞空气"都是两套数字各改各的结果。 */
  function makeBlockers(): Blocker[] {
    const list: Blocker[] = [];
    const push = (lx: number, lz: number, hx: number, hz: number) => {
      const p = world(lx, lz);
      list.push({ x: p.x, z: p.z, hx, hz, kind: 'hall' });
    };
    const halfT = WALL_T / 2 + 0.05;
    // 后墙
    push(0, -D / 2, W / 2, halfT);
    // 西山墙
    push(-W / 2, 0, halfT, D / 2);
    // 东山墙：留耳房门洞，并补耳房三面墙与小案
    {
      const R = INTERIOR_EAST_ROOM;
      const sideD = (D - R.doorW) / 2;
      const sideZ = R.doorW / 2 + sideD / 2;
      push(W / 2, -sideZ, halfT, sideD / 2);
      push(W / 2, sideZ, halfT, sideD / 2);
      push(R.x1, 0, halfT, R.d / 2);
      push((R.x0 + R.x1) / 2, R.z0, R.w / 2, halfT);
      push((R.x0 + R.x1) / 2, R.z1, R.w / 2, halfT);
      push(INTERIOR_SIDE_DESK.x, INTERIOR_SIDE_DESK.z, 0.8, 0.5);
    }
    // 前墙两段（留门洞）
    {
      const sideW = (W - DOOR_W) / 2;
      const sideX = DOOR_W / 2 + sideW / 2;
      push(-sideX, D / 2, sideW / 2, halfT);
      push(sideX, D / 2, sideW / 2, halfT);
    }
    // 公案（含椅子：玩家不该从案后穿过去）
    push(0, deskZ - 0.6, 2.1, 1.5);
    // 书架
    push(-(W / 2 - 3.4), -D / 2 + 1.2, 1.35, 0.35);
    push(W / 2 - 3.4, -D / 2 + 1.2, 1.35, 0.35);
    // 角柱（细，但不加会从柱子里穿过去）
    for (const [x, z] of columns) {
      push(x, z, 0.36, 0.36);
    }
    return list;
  }

  /** 拨亮 / 拨暗：只动两盏灯架点光、洗墙灯、环境光与灯罩自发光 */
  /* 两档亮度取自当前殿的灯架（interior-schema.ts，P5.1 第二片）：主题里写 brightness
     就能让某殿整体更暗，不必改几何或加灯。还没 present 过时按兜底殿 = 默认灯架。 */
  function setLights(on: boolean): void {
    const rig = interiorLightRig(currentTheme ?? interiorTheme(''));
    const level = on ? rig.on : rig.off;
    for (const light of lampLights) {
      light.intensity = level.lamp;
    }
    wash.intensity = level.wash;
    ambient.intensity = level.ambient;
    lampMat.emissiveIntensity = level.shade;
  }

  return {
    group,
    present(spec: InteriorSpec) {
      // 匾额：换殿就重画一张，旧纹理显式 dispose（CanvasTexture 不会自己回收）
      plaqueTex?.dispose();
      plaqueTex = plaqueTexture(spec.name, spec.sub ?? '');
      (plaque.material as THREE.MeshBasicMaterial).map = plaqueTex;
      (plaque.material as THREE.MeshBasicMaterial).needsUpdate = true;

      // 地毯与坐垫：以暖红为基底、向该殿主色偏 25%。
      // 直接用殿色（很多殿是深绿/深蓝）会把地毯变成一块冷色塑料地垫。
      const accent = spec.accent ?? 0x7a2f28;
      matTextile.color.setHex(0x6e2a24).lerp(new THREE.Color(accent), 0.25);

      // 主题：同一间厅换「内脏」——陈设、庭院背景、光色、格扇透光色
      const theme = interiorTheme(spec.nodeKey);
      if (!currentTheme || currentTheme.key !== theme.key) {
        rebuildProps(theme);
        currentTheme = theme;
      }
      paintBackdrop(theme);

      /* 门外庭院与分区门额：同一座厅，靠墙色 / 瓦色 / 门额回答「这是哪一区」。
         分区四色与格扇色在 interior-schema.ts 的 ZONE_STYLES 里（P5.1 第一片），
         渲染器不再自己记配色——改皇城院墙颜色只需动那张表。 */
      const look = interiorLook(theme);
      matCourtStone.color.setHex(look.court.stone);
      matCourtWall.color.setHex(look.court.wall);
      matCourtRoof.color.setHex(look.court.roof);
      matCourtWood.color.setHex(look.court.wood);
      if (currentZone !== theme.zone) {
        zonePlaqueTex?.dispose();
        zonePlaqueTex = zonePlaqueTexture(theme.zone);
        zonePlaqueMat.map = zonePlaqueTex;
        zonePlaqueMat.needsUpdate = true;
        currentZone = theme.zone;
      }

      matLattice.color.setHex(look.lattice);
      ambient.color.setHex(look.ambient);
      lampMat.color.setHex(look.lamp);
      lampMat.emissive.setHex(look.lamp);
      for (const light of lampLights) {
        light.color.setHex(look.lamp);
      }
      // 每次进殿都先把灯拨亮：上一次可能被玩家拨暗了，新殿不该摸黑
      setLights(true);
      // 香炉也复位：新殿默认未点香
      setIncense(false);
    },

    setLights,

    lampSpot() {
      // 右侧灯架（lampPositions[1]）：站到灯柱旁按 E 拨灯
      const [lx, lz] = lampPositions[1];
      const spot = world(lx, lz);
      return { x: spot.x, z: spot.z, radius: 2 };
    },

    setIncense,

    incenseSpot() {
      const spot = world(incenseX, incenseZ);
      return { x: spot.x, z: spot.z, radius: 2 };
    },
    setDoorOpen(open: number) {
      const t = Math.max(0, Math.min(1, open));
      for (const leaf of doorLeaves) {
        leaf.pivot.rotation.y = -leaf.dir * t * DOOR_SWING;
      }
    },
    doorSpot() {
      return world(0, D / 2);
    },
    deskSpot() {
      const spot = world(INTERIOR_SIDE_DESK.x, INTERIOR_SIDE_DESK.z);
      return { x: spot.x, z: spot.z, radius: 2 };
    },
    spawn() {
      /* 门内 6 米、面朝殿内（-z）。
         落点必须离门够远：第三人称相机在玩家背后约 5.2 米，站在门口会把相机
         顶到门墙上（避让把 dist 一路压到 2 米以内，镜头就贴在角色后脑勺上）。
         yaw = π 时前进方向是 (sin π, cos π) = (0,-1)，即朝屏风走。 */
      return { x: world(0, D / 2 - 6.6).x, z: world(0, D / 2 - 6.6).z, yaw: Math.PI };
    },
    exitAt() {
      return { x: world(0, D / 2 - 1.0).x, z: world(0, D / 2 - 1.0).z, yaw: 0 };
    },
    blockers() {
      if (!blockerCache) {
        blockerCache = makeBlockers().concat(dynamicBlockers);
      }
      return blockerCache;
    },
    center() {
      return { x: INTERIOR_ORIGIN.x, y: INTERIOR_ORIGIN.y, z: INTERIOR_ORIGIN.z };
    },
    dispose() {
      clearProps();
      for (const mesh of merged) {
        mesh.geometry.dispose();
      }
      for (const mat of [
        matFloor,
        matStone,
        matWall,
        matPillar,
        matBeam,
        matWood,
        matGold,
        matTextile,
        matLattice,
        matPaper,
        matWoodDark,
        matMetal,
        matCeramic,
        matGrain,
        matJade,
        matRed,
        matRedDark,
        matEmber,
        lampMat,
        matCourtStone,
        matCourtWall,
        matCourtRoof,
        matCourtWood,
      ]) {
        mat.dispose();
      }
      for (const mat of scrollColors) {
        mat.dispose();
      }
      matLattice.map?.dispose();
      incenseEmberMat.dispose();
      smokeMat.dispose();
      ember.geometry.dispose();
      smoke.geometry.dispose();
      backdropTex.dispose();
      curtainMat.dispose();
      curtain.geometry.dispose();
      court.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) mesh.geometry.dispose();
      });
      plaqueTex?.dispose();
      (plaque.material as THREE.Material).dispose();
      plaque.geometry.dispose();
      zonePlaqueTex?.dispose();
      zonePlaqueMat.dispose();
      zonePlaque.geometry.dispose();
      scene.remove(group);
    },
  };
}
