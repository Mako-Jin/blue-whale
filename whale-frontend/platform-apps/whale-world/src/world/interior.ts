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
 * <p><b>尺寸：</b>面阔 18m × 进深 14m × 檐高 7m（{@link INTERIOR_SIZE}）。大屏（5.0×3.1）
 * 立在公案之后仍有富余，玩家站在案前 4 米处能一眼看到整块屏风；两侧留出 3 米以上
 * 的通行带，撑得开第三人称相机（室内相机距离收到 7.5 米）。</p>
 *
 * <p><b>这一个文件现在只管"会变"的部分（P5.1 第三片后）：</b>壳（地面 / 四壁 / 门扇 /
 * 梁柱 / 天花 / 公案 / 屏座）连同材质、碰撞盒都搬去了 {@code interior-shell.ts}，
 * 尺寸参数在 {@code interior-schema.ts}。这里留下的是<b>随殿变</b>的东西——匾额、
 * 主题陈设（`interior-props.ts`）、门外庭院背景、分区门额、灯与香炉的火焰，
 * 以及 `matchIndoorSession` 要用的落点与交互点。换殿只重建这些，壳不重建。</p>
 *
 * <p><b>主题化：</b>每殿的差异由 {@link interiorTheme} 数据驱动——陈设在 `present()`
 * 时重建，门外庭院背景重画一张 Canvas，光色、地毯色、格扇透光色随分区切换
 * （配色表见 `interior-schema.ts` 的 `ZONE_STYLES`）。</p>
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Blocker } from './collision';
import { interiorTheme, type InteriorTheme, type InteriorZone } from './interior-themes';
import { buildThemeProps } from './interior-props';
import { BACKDROP_SIZE, paintInteriorBackdrop } from './interior-backdrop';
import { createInteriorCourt } from './interior-court';
import { getUiLanguage } from './uiLang';
import {
  eastRoomRect,
  interiorLightRig,
  interiorLook,
  INTERIOR_SHELL,
  sideDeskRect,
} from './interior-schema';
import { buildInteriorShell, localToWorld } from './interior-shell';
import { buildInteriorLights } from './interior-lights';

/**
 * 厅堂驻地：城池上空、且水平方向远离所有碰撞盒。
 *
 * <p>水平坐标必须离开城池（|x|、|z| 都远大于 150）：屏风的"视线遮挡剔除"
 * 是拿城池的碰撞盒做 2D 线段判断，厅堂若落在城池正上方，从相机到屏风的
 * 线段会和下方某座殿的盒子相交，屏风会被自己的厅判成"隔墙"而整块收掉。</p>
 */
export const INTERIOR_ORIGIN = { x: 0, y: 400, z: 600 };

/**
 * 厅堂内部尺寸（局部坐标，原点在地面中心）。
 *
 * <p>数值源自 {@link INTERIOR_SHELL}（P5.1 第三片把几何参数收进了配置层）：
 * 殿内小地图、第三人称相机、碰撞盒都读这一份，不再各写一套。</p>
 */
export const INTERIOR_SIZE = INTERIOR_SHELL.size;

/** 主屏风落位（局部坐标）：公案之后、后墙之前 */
export const INTERIOR_SCREEN = INTERIOR_SHELL.screen;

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
 * 东耳房（P4.2 多房间首批）：主厅东墙外一间 6.5 米进深的小屋，经 2.4 米门洞相通。
 *
 * <p>只增加一间小房，不重排主厅：玩家仍从南门进、到公案看屏风，愿意多走两步
 * 可以拐进耳房小坐。尺寸同时供几何、碰撞与殿内小地图使用，改一处三处同步。</p>
 */
export const INTERIOR_EAST_ROOM = eastRoomRect(INTERIOR_SHELL);

/** 耳房小案的交互点（局部坐标）：案上摊着旧档，可按 E 翻看 */
export const INTERIOR_SIDE_DESK = sideDeskRect(INTERIOR_SHELL);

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
  return localToWorld(INTERIOR_ORIGIN, lx, lz);
}

/**
 * 匾额纹理：深底金字，横排。
 *
 * <p>与城里 `plaqueTexture` 同口径（深底 + 描金），但室内匾是<b>背光</b>的，
 * 所以底色更亮一档、字更亮，否则站在案前看过去是一块黑洞。</p>
 */
function plaqueTexture(name: string, sub: string): THREE.CanvasTexture {
  /* 设计稿按 1024×384 画，实际出图 640×240（0.625×）：这块匾 5.2×1.95 米，
     站到案前 3–4 米看，屏幕高度约 440px——640×240 已是 145 px/m，与城里匾额
     同一密度（那批是 736×192 / 5.4 米 ≈ 136 px/m）。原先的 1024×384 是 197 px/m，
     多出来的像素在屏幕上根本落不到，却在殿内预热后一直常驻（2.00MB → 0.82MB）。 */
  const W = 640;
  const H = 240;
  const DW = 1024;
  const DH = 384;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // 之后所有坐标/字号仍按设计稿写，统一缩到实际像素
    ctx.setTransform(W / DW, 0, 0, H / DH, 0, 0);
    const grad = ctx.createLinearGradient(0, 0, 0, DH);
    grad.addColorStop(0, '#3a2a1c');
    grad.addColorStop(1, '#241a11');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, DW, DH);

    // 双层描金边框
    ctx.strokeStyle = '#c9a24a';
    ctx.lineWidth = 8;
    ctx.strokeRect(20, 20, DW - 40, DH - 40);
    ctx.strokeStyle = 'rgba(201,162,74,0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(38, 38, DW - 76, DH - 76);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e8c877';
    ctx.shadowColor = 'rgba(232,200,119,0.55)';
    ctx.shadowBlur = 18;
    // 殿名可能 2–5 字，按字数收字号，最长的一档（如"数枢殿"）也能撑满
    const size = Math.min(190, Math.floor(760 / Math.max(name.length, 1)));
    ctx.font = `600 ${size}px "Songti SC", "STSong", "SimSun", serif`;
    ctx.fillText(name, DW / 2, DH / 2 - (sub ? 18 : 0));

    if (sub) {
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(201,162,74,0.72)';
      ctx.font = '600 44px "Segoe UI", Arial, sans-serif';
      ctx.fillText(sub.slice(0, 28).toUpperCase(), DW / 2, DH / 2 + 118);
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
  /* 同匾额那一档：设计稿 768×240、出图 512×160（0.667×）。门额 3.2×1.0 米，
     按 512 宽算是 160 px/m——比城里匾额还密，降下来只为省常驻（960KB → 0.43MB）。 */
  const W = 512;
  const H = 160;
  const DW = 768;
  const DH = 240;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.setTransform(W / DW, 0, 0, H / DH, 0, 0);
    const grad = ctx.createLinearGradient(0, 0, 0, DH);
    grad.addColorStop(0, '#33251a');
    grad.addColorStop(1, '#1f1711');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, DW, DH);

    ctx.strokeStyle = '#c9a24a';
    ctx.lineWidth = 6;
    ctx.strokeRect(14, 14, DW - 28, DH - 28);
    ctx.strokeStyle = 'rgba(201,162,74,0.42)';
    ctx.lineWidth = 2;
    ctx.strokeRect(28, 28, DW - 56, DH - 56);

    const label = ZONE_LABELS[zone];
    const english = getUiLanguage() === 'en-US';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e8c877';
    ctx.font = english
      ? '600 66px "Segoe UI", Arial, sans-serif'
      : '600 96px "Songti SC", "STSong", "SimSun", serif';
    ctx.fillText(english ? label.en : label.zh, DW / 2, DH / 2 - 16);
    ctx.fillStyle = 'rgba(201,162,74,0.72)';
    ctx.font = '600 30px "Segoe UI", Arial, sans-serif';
    ctx.fillText(english ? label.zh : label.en, DW / 2, DH / 2 + 62);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * 建厅。
 *
 * <p>几何与碰撞盒在 {@link buildInteriorShell}（P5.1 第三片）；本函数负责**装配**：
 * 壳 + 主题陈设组 + 门外庭院与幕布 + 匾额 + 灯光 + 香火，并把它们接线成一个
 * {@link InteriorHandle}。</p>
 *
 * @param scene 场景（壳自己加进去、拆除时自己摘掉）
 */
export function createInterior(scene: THREE.Scene): InteriorHandle {
  const shell = buildInteriorShell({ scene, origin: INTERIOR_ORIGIN, cfg: INTERIOR_SHELL });
  const group = shell.group;
  const M = shell.materials;

  const W = INTERIOR_SIZE.w;
  const D = INTERIOR_SIZE.d;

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
    const locals = buildThemeProps(
      theme,
      { w: W, d: D, h: INTERIOR_SIZE.h },
      M.props,
      putProp,
    );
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
  const court = createInteriorCourt(M.court, { doorZ: D / 2 });
  group.add(court);

  const backdropCanvas = document.createElement('canvas');
  backdropCanvas.width = BACKDROP_SIZE.w;
  backdropCanvas.height = BACKDROP_SIZE.h;
  const backdropCtx = backdropCanvas.getContext('2d');
  const backdropTex = new THREE.CanvasTexture(backdropCanvas);
  backdropTex.colorSpace = THREE.SRGBColorSpace;
  const curtainMat = new THREE.MeshBasicMaterial({ map: backdropTex, toneMapped: false });
  const curtainGeo = new THREE.PlaneGeometry(40, 20);
  const curtain = new THREE.Mesh(curtainGeo, curtainMat);
  /* 命名是为了能被 `__bwwTex('bww-interior-backdrop')` 找到：贴图是脱离 DOM 的
     canvas，只看渲染结果的话"没画"和"被挡住"长得一模一样（P5.3）。 */
  curtain.name = 'bww-interior-backdrop';
  curtain.position.set(0, 7.2, D / 2 + 24);
  curtain.rotation.y = Math.PI;
  group.add(curtain);

  function paintBackdrop(theme: InteriorTheme): void {
    if (!backdropCtx) return;
    paintInteriorBackdrop(backdropCtx, theme.backdrop);
    backdropTex.needsUpdate = true;
  }

  /* ---------------------------------------------------------------- 匾额 */
  const plaqueGeo = new THREE.PlaneGeometry(5.2, 1.95);
  const plaque = new THREE.Mesh(plaqueGeo, new THREE.MeshBasicMaterial({ toneMapped: false }));
  plaque.name = 'bww-interior-plaque';
  plaque.position.set(0, 4.6, -D / 2 + 0.26);
  group.add(plaque);
  let plaqueTex: THREE.CanvasTexture | null = null;
  /**
   * 已应用的殿（`present` 的幂等键）。
   *
   * <p>走到殿前 15 米时 `city-hall-warm` 会先 `present` 一次（把陈设、匾额、幕布
   * 都画好并送上 GPU），进殿时同一个 spec 再调一次——**必须直接跳过**。否则进殿
   * 那一下重画贴图：旧纹理被 dispose、新纹理等下一次渲染才上传，预热的成果当场
   * 作废，还会白卡一下。</p>
   */
  let appliedKey: string | null = null;

  /* ---------------------------------------------------------------- 分区门额 */
  /* 门洞上方、朝向厅内：回头即可读到「皇城 / 内城 / 外城」，与门外庭院一起
     回答「我现在在哪」。 */
  const zonePlaqueMat = new THREE.MeshBasicMaterial({ toneMapped: false });
  const zonePlaqueGeo = new THREE.PlaneGeometry(3.2, 1.0);
  const zonePlaque = new THREE.Mesh(zonePlaqueGeo, zonePlaqueMat);
  zonePlaque.position.set(0, INTERIOR_SHELL.door.h + 0.9, D / 2 - 0.24);
  zonePlaque.rotation.y = Math.PI;
  group.add(zonePlaque);
  let zonePlaqueTex: THREE.CanvasTexture | null = null;
  let currentZone: InteriorZone | null = null;

  /* ---------------------------------------------------------------- 香火（炉火与香烟） */
  /* 炉身在壳里（随壳合批）；这里只加会亮会飘的两件：炉膛与香烟，加一盏暖点光。 */
  const incenseEmberMat = new THREE.MeshStandardMaterial({
    color: 0xff8a3a,
    emissive: 0xff5a10,
    emissiveIntensity: 0.06,
    roughness: 0.7,
  });
  const emberGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.1, 10);
  const ember = new THREE.Mesh(emberGeo, incenseEmberMat);
  ember.position.set(INTERIOR_SHELL.incense[0], 1.2, INTERIOR_SHELL.incense[1]);
  group.add(ember);

  const smokeMat = new THREE.MeshBasicMaterial({
    color: 0xd8d0c2,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const smokeGeo = new THREE.ConeGeometry(0.28, 1.1, 10, 1, true);
  const smoke = new THREE.Mesh(smokeGeo, smokeMat);
  smoke.position.set(INTERIOR_SHELL.incense[0], 1.95, INTERIOR_SHELL.incense[1]);
  smoke.visible = false;
  group.add(smoke);

  const incenseLight = new THREE.PointLight(0xff9a4a, 0, 3.6, 2);
  incenseLight.position.set(INTERIOR_SHELL.incense[0], 1.6, INTERIOR_SHELL.incense[1]);
  group.add(incenseLight);

  function setIncense(on: boolean): void {
    incenseEmberMat.emissiveIntensity = on ? 1.7 : 0.06;
    smoke.visible = on;
    smokeMat.opacity = on ? 0.26 : 0;
    incenseLight.intensity = on ? 4 : 0;
  }

  /* ---------------------------------------------------------------- 灯罩与光源 */
  /* 灯罩、两盏点光、洗墙灯、环境光与"拨亮/拨暗"都在 interior-lights.ts（P5.1 第四片）：
     灯柱与灯托在壳里（随壳合批），这里只把它接起来，并把"当前殿的灯架"作为 getter 交给它，
     换殿时不必把两档数值复制到光源上。 */
  const lights = buildInteriorLights({
    group,
    cfg: INTERIOR_SHELL,
    rig: () => interiorLightRig(currentTheme ?? interiorTheme('')),
  });

  return {
    group,
    present(spec: InteriorSpec) {
      /* 幂等：同一座殿再 present 只复位灯与香（玩家上次可能把灯拨暗了、把香点上了），
         重活——重画匾额/门额贴图、重建陈设、重绘门外幕布、换分区配色——全部跳过。
         「按 spec 判等」而不是「按 nodeKey」：换语言后匾额上的字要跟着变。 */
      const key = `${spec.nodeKey}|${spec.name}|${spec.sub ?? ''}|${spec.accent ?? 0}`;
      const theme = interiorTheme(spec.nodeKey);
      const look = interiorLook(theme);
      if (key === appliedKey) {
        lights.applyLook(look);
        setIncense(false);
        return;
      }
      appliedKey = key;

      // 匾额：换殿就重画一张，旧纹理显式 dispose（CanvasTexture 不会自己回收）
      plaqueTex?.dispose();
      plaqueTex = plaqueTexture(spec.name, spec.sub ?? '');
      (plaque.material as THREE.MeshBasicMaterial).map = plaqueTex;
      (plaque.material as THREE.MeshBasicMaterial).needsUpdate = true;

      // 地毯与坐垫：以暖红为基底、向该殿主色偏 25%。
      // 直接用殿色（很多殿是深绿/深蓝）会把地毯变成一块冷色塑料地垫。
      const accent = spec.accent ?? 0x7a2f28;
      M.textile.color.setHex(0x6e2a24).lerp(new THREE.Color(accent), 0.25);

      // 主题：同一间厅换「内脏」——陈设、庭院背景、光色、格扇透光色
      if (!currentTheme || currentTheme.key !== theme.key) {
        rebuildProps(theme);
        currentTheme = theme;
      }
      paintBackdrop(theme);

      /* 门外庭院与分区门额：同一座厅，靠墙色 / 瓦色 / 门额回答「这是哪一区」。
         分区四色与格扇色在 interior-schema.ts 的 ZONE_STYLES 里（P5.1 第一片），
         渲染器不再自己记配色——改皇城院墙颜色只需动那张表。 */
      M.court.stone.color.setHex(look.court.stone);
      M.court.wall.color.setHex(look.court.wall);
      M.court.roof.color.setHex(look.court.roof);
      M.court.wood.color.setHex(look.court.wood);
      if (currentZone !== theme.zone) {
        zonePlaqueTex?.dispose();
        zonePlaqueTex = zonePlaqueTexture(theme.zone);
        zonePlaqueMat.map = zonePlaqueTex;
        zonePlaqueMat.needsUpdate = true;
        currentZone = theme.zone;
      }

      M.lattice.color.setHex(look.lattice);
      // 灯色 / 环境光色落下去，并拨亮（上一次可能被玩家拨暗了，新殿不该摸黑）
      lights.applyLook(look);
      // 香炉也复位：新殿默认未点香
      setIncense(false);
    },

    setLights: lights.setLights,

    lampSpot() {
      // 右侧灯架（lamps[1]）：站到灯柱旁按 E 拨灯
      const [lx, lz] = INTERIOR_SHELL.lamps[1];
      const spot = world(lx, lz);
      return { x: spot.x, z: spot.z, radius: 2 };
    },

    setIncense,

    incenseSpot() {
      const spot = world(INTERIOR_SHELL.incense[0], INTERIOR_SHELL.incense[1]);
      return { x: spot.x, z: spot.z, radius: 2 };
    },
    setDoorOpen: shell.setDoorOpen,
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
        blockerCache = shell.blockers.concat(dynamicBlockers);
      }
      return blockerCache;
    },
    center() {
      return { x: INTERIOR_ORIGIN.x, y: INTERIOR_ORIGIN.y, z: INTERIOR_ORIGIN.z };
    },
    dispose() {
      clearProps();
      /* 壳只拆自己造的东西（合批几何、门扇/格扇/门廊几何、材质、格扇贴图）并把自己
         从场景摘掉；这里补壳之外的那几件：庭院、幕布、两块匾、香火。 */
      shell.dispose();
      lights.dispose();
      backdropTex.dispose();
      curtainMat.dispose();
      curtainGeo.dispose();
      court.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) mesh.geometry.dispose();
      });
      plaqueTex?.dispose();
      (plaque.material as THREE.Material).dispose();
      plaqueGeo.dispose();
      zonePlaqueTex?.dispose();
      zonePlaqueMat.dispose();
      zonePlaqueGeo.dispose();
      incenseEmberMat.dispose();
      smokeMat.dispose();
      emberGeo.dispose();
      smokeGeo.dispose();
    },
  };
}
