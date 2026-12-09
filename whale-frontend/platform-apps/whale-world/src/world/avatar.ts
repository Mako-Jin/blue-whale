/* ==========================================================================
 * 参数化人物（捏脸）—— 玩家 / NPC / 其他玩家共用
 *
 * 设计取舍：本项目暂不接入「照片 → 三维重建」的重资产模型（无 GPU 环境成本与
 * 质量都不可控），改为**程序化参数化角色**：体型 / 脸型 / 发式 / 胡须 / 配饰
 * 全部是参数，几何体按参数实时生成，风格统一、零下载、可无损重生成。
 * 照片只做「主色迁移」（见 profile.ts），真正的三维重建作为可插拔后端能力：
 * 将来接入 Tripo / 混元 3D 时，只要把 GLB 挂到 group 上替换 buildBody 即可。
 *
 * 约定：角色局部 +z 为正面（world 中 yaw 与 avatar.rotation.y 一致）。
 * ========================================================================== */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type HairStyle = 0 | 1 | 2;
export type Accessory = 0 | 1 | 2;

export interface AvatarParams {
  name: string;
  /** 身高 0.9–1.15 */
  height: number;
  /** 体型 0.85–1.18 */
  build: number;
  /** 脸宽 0.9–1.12 */
  faceWidth: number;
  skin: string;
  robe: string;
  hair: string;
  hairStyle: HairStyle;
  beard: boolean;
  accessory: Accessory;
}

export const SKIN_TONES = ['#f2d7b8', '#e8c4a0', '#d9ac86', '#c08e63', '#9c6b45'];
export const ROBE_COLORS = [
  '#2b4a63',
  '#8f3a2c',
  '#3f6b57',
  '#5a4a7a',
  '#7a5a2e',
  '#7d8590',
  '#a3435a',
  '#2f5f78',
];
export const HAIR_COLORS = ['#15110f', '#241d19', '#41332a', '#6a5540'];

export const DEFAULT_AVATAR: AvatarParams = {
  name: '无名氏',
  height: 1,
  build: 1,
  faceWidth: 1,
  skin: SKIN_TONES[1],
  robe: ROBE_COLORS[0],
  hair: HAIR_COLORS[0],
  hairStyle: 0,
  beard: false,
  accessory: 1,
};

export interface AvatarHandle {
  group: THREE.Group;
  /** 每帧调用：dt 秒，speed 为当前移动速度（0 即站立） */
  update: (dt: number, speed: number) => void;
  setParams: (next: AvatarParams) => void;
  dispose: () => void;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

function mat(color: string, roughness = 0.85, metalness = 0.03): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

/** 同色系明度偏移，用于衣袍暗部（裙摆 / 袖口） */
export function shade(color: string, dl: number): string {
  const c = new THREE.Color(color);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, clamp01(hsl.s + dl * 0.12), clamp01(hsl.l + dl));
  return `#${c.getHexString()}`;
}

/* ==========================================================================
 * 几何共享池（P5.3 第十一片）
 *
 * <p>`buildBody()` 是按参数**现算**几何的：全城 25 个 NPC + 玩家 + 其他玩家
 * 各建一份，`bww-npcs` 因此吃 658 项 / 3.10MB——而其中 50 张「头骨球」
 * （SphereGeometry 24×18，19.8KB/张）彼此**一个字节都不差**。人物之间真正
 * 不同的只有三层：体型 B（改裙摆/腰带/上身半径）、发式（改发帽球冠角）、
 * 有没有胡须/佩饰（决定建不建那几个件）。脸宽、身高全是 `mesh.scale`，
 * 不进几何。</p>
 *
 * <p>所以按**构造参数**做键，同形共用一份：25 个人收敛到 ~50 份几何。
 * 代价是所有权变了——池里的几何不归任何单个角色，`dispose()` 一律跳过它，
 * 整页卸载时由 {@link releaseAvatarGeometryPool} 统一收。谁忘了这条，
 * 症状是「换一次装之后全城 NPC 白屏」：一个人 `dispose()` 把大家共用的球释放了。</p>
 * ========================================================================== */
const geoPool = new Map<string, THREE.BufferGeometry>();
/** 池内的几何，`dispose()` 不得触碰 */
const pooledGeos = new Set<THREE.BufferGeometry>();

/**
 * 取一份共享几何。
 *
 * @param key 构造参数拼成的键（见 {@link buildBody} 各调用处）
 * @param make 首次调用时才真正构造
 */
function pooledGeo(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  const hit = geoPool.get(key);
  if (hit) return hit;
  const geo = make();
  // 名字进资产报表：改造前 658 行全是「SphereGeometry@bww-npcs」，
  // 看不出谁在吃量；改造后一行就是一张脸/一根袖，超标时能直接指认。
  geo.name = key;
  geoPool.set(key, geo);
  pooledGeos.add(geo);
  return geo;
}

/** 这份几何是否来自共享池（拆除时跳过，见 {@link disposeTree}） */
export function isPooledAvatarGeometry(geo: THREE.BufferGeometry): boolean {
  return pooledGeos.has(geo);
}

/** 释放整池。必须在场景 sweep 之后调用——sweep 会跳过池内几何，不调就漏一份 */
export function releaseAvatarGeometryPool(): void {
  for (const geo of pooledGeos) geo.dispose();
  pooledGeos.clear();
  geoPool.clear();
}

/* ==========================================================================
 * 人物合批（P5.3 第十六片）
 *
 * <p>`__bwwDrawCalls()` 把城中绘制数拆开之后，人物三类（城民 / 幻影 / 玩家）占
 * 差不多一半，而**一个人身上就是 29 次绘制**：一颗眼珠、一根眉毛都各占一次。
 * 这是 `MeshStandardMaterial` 的硬口径——**一次绘制只能配一个材质**，所以要把
 * 29 降下来，只有两条路：把同材质的件并成一份几何（本片），或者把颜色烤进顶点
 * 属性改成单材质（那会让 25 个人各持一份几何，+2.5MB，不做）。</p>
 *
 * <p>合并发生在一个**刚性组内部**（root / 躯干 / 每条腿 / 每条手臂 / 头）。组是
 * 走路的动画单位：腿转 `rotation.x`、头转 `rotation.y`，跨组合并等于把动画焊死。</p>
 *
 * <p>难点是**合并把位置烘进顶点**。眼眉间距带脸宽 F，直接烘就等于"每个脸宽一份
 * 几何"，25 个人能烘出 20 多份、回到 3MB。所以 F 这类**连续**参数从几何里拆出去：
 * 顶点按 F=1 烘死，F 挂到合并件的 `mesh.scale.x`，全城共用同一份。代价是那几个
 * 件（眼 / 鼻 / 眉 / 发髻）的**横向尺寸**跟着脸宽走 ±12%（宽度差最多 7mm）。
 * 体型 B 只有 8 档、池里本来就有一份，因此不进缩放——横向缩放会连胶囊体两端的
 * 半球高度一起改掉，瘦子当场矮 3cm（这条被 `__compare` 的顶点云对照抓过）。</p>
 * ========================================================================== */

/** 合并件里的一个子件：几何 + 它在组内的局部变换。
 *  几何按**实体参数**建（体型 B 分档烘进半径、脸宽 F 归一），局部变换在这里烘进顶点 */
interface PartSpec {
  geometry: THREE.BufferGeometry;
  position?: readonly [number, number, number];
  rotation?: readonly [number, number, number];
  scale?: readonly [number, number, number];
  castShadow?: boolean;
}

const partPos = new THREE.Vector3();
const partQuat = new THREE.Quaternion();
const partEuler = new THREE.Euler();
const partScale = new THREE.Vector3();
const partMatrix = new THREE.Matrix4();

/**
 * 把若干同材质的子件并成一个 Mesh（几何进共享池，参数由调用方挂 `mesh.scale`）。
 *
 * @param key 合并件的名字，进资产报表（`avatar/head-skin@bww-npcs`）
 * @param parts 子件表；几何按**中性参数**建，局部变换在这里烘进顶点
 */
function mergedPart(key: string, material: THREE.Material, parts: readonly PartSpec[]): THREE.Mesh {
  const geometry = pooledGeo(key, () => {
    const geos: THREE.BufferGeometry[] = [];
    for (const part of parts) {
      const geo = part.geometry.clone();
      partEuler.set(...(part.rotation ?? [0, 0, 0]));
      partQuat.setFromEuler(partEuler);
      partPos.set(...(part.position ?? [0, 0, 0]));
      partScale.set(...(part.scale ?? [1, 1, 1]));
      partMatrix.compose(partPos, partQuat, partScale);
      geo.applyMatrix4(partMatrix);
      geos.push(geo);
    }
    const merged = mergeGeometries(geos, false);
    /* 临时副本用完即弃：不释放的话每建一个人就漏一份子件几何 */
    geos.forEach((geo) => geo.dispose());
    if (!merged) {
      /* 属性集合不一致（例如有人给某个件加了 uv2）就会返回 null。这里**不静默降级**：
         少半个身子比报错更难查——建人发生在首帧之前，报错会直接打断场景装配。 */
      throw new Error(`avatar merge failed: ${key}`);
    }
    merged.name = key;
    return merged;
  });
  const mesh = new THREE.Mesh(geometry, material);
  /* 故意不给 mesh 命名：资产报表的"归属"取最近的**具名**祖先，给合并件命名
     会把一个身体拆成六个归属（avatar/hair:0、avatar/gold-trim…），报表反而更碎。
     认件看 `geometry.name` 就够。 */
  mesh.castShadow = parts.some((part) => part.castShadow);
  return mesh;
}

function disposeTree(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    // 共享池里的几何别人还在用，单个角色不能释放
    if (mesh.geometry && !pooledGeos.has(mesh.geometry)) {
      mesh.geometry.dispose();
    }
    const material = mesh.material;
    const list = Array.isArray(material) ? material : material ? [material] : [];
    for (const m of list) {
      m.dispose();
    }
  });
}

interface Limbs {
  legL: THREE.Object3D;
  legR: THREE.Object3D;
  armL: THREE.Object3D;
  armR: THREE.Object3D;
  head: THREE.Object3D;
  torso: THREE.Object3D;
}

interface Built {
  root: THREE.Group;
  limbs: Limbs;
}

/** 生成一个人物：所有几何按参数现算，重建成本约 1ms */
function buildBody(p: AvatarParams): Built {
  const B = p.build;
  const F = p.faceWidth;
  const root = new THREE.Group();

  const robeMat = mat(p.robe, 0.84);
  const robeDark = mat(shade(p.robe, -0.1), 0.88);
  const skinMat = mat(p.skin, 0.7);
  const hairMat = mat(p.hair, 0.92);
  const goldMat = mat('#c9a13a', 0.4, 0.6);
  const bootMat = mat('#26211c', 0.92);
  const darkMat = mat('#201814', 0.9);

  /* ---- 腿 ---- */
  // 键里出现的数字就是构造参数：同参同形，跨角色复用
  const legGeo = pooledGeo('avatar/leg', () => new THREE.CapsuleGeometry(0.145, 0.48, 4, 10));
  const bootGeo = pooledGeo('avatar/boot', () => new THREE.BoxGeometry(0.24, 0.12, 0.32));

  const legL = new THREE.Group();
  legL.position.set(-0.19 * B, 0.88, 0);
  const legMeshL = new THREE.Mesh(legGeo, robeDark);
  legMeshL.position.y = -0.42;
  legMeshL.castShadow = true;
  legL.add(legMeshL);
  const bootL = new THREE.Mesh(bootGeo, bootMat);
  bootL.position.set(0, -0.8, 0.05);
  legL.add(bootL);

  const legR = new THREE.Group();
  legR.position.set(0.19 * B, 0.88, 0);
  const legMeshR = new THREE.Mesh(legGeo, robeDark);
  legMeshR.position.y = -0.42;
  legMeshR.castShadow = true;
  legR.add(legMeshR);
  const bootR = new THREE.Mesh(bootGeo, bootMat);
  bootR.position.set(0, -0.8, 0.05);
  legR.add(bootR);
  root.add(legL, legR);

  /* ---- 下裳（裙摆） ----
     半径跟着体型 B 走，所以键里带上 B：全城只有 8 个不同的 B，
     收敛成 8 份裙摆而不是 25 份。
     **不把 B 挪到 mesh.scale 上**：卡普苏尔（上身的胶囊体）两端是半球，横向缩放
     会连"半球在纵向多高"一起改掉，瘦子当场矮 3cm。按 B 建几何是逐顶点精确的，
     而且这 8 档本来就是池里既有的一份，没多花显存 */
  const bKey = B.toFixed(3);
  const skirt = new THREE.Mesh(
    pooledGeo(
      `avatar/skirt:${bKey}`,
      () => new THREE.CylinderGeometry(0.42 * B, 0.62 * B, 0.94, 16, 1, true),
    ),
    robeMat,
  );
  skirt.position.y = 1.02;
  skirt.castShadow = true;
  root.add(skirt);

  /* 下摆压边 + 腰带：同一份金料、同一个刚性组，并成一次绘制（原来各占一次）。
     位置一在下摆一在腰上，都是定值，可以烘进顶点；半径随 B，跟裙摆同口径分档 */
  const goldTrim = mergedPart(`avatar/gold-trim:${bKey}`, goldMat, [
    {
      geometry: pooledGeo(
        `avatar/hem:${bKey}`,
        () => new THREE.TorusGeometry(0.6 * B, 0.04, 6, 20),
      ),
      position: [0, 0.56, 0],
      rotation: [Math.PI / 2, 0, 0],
    },
    {
      geometry: pooledGeo(
        `avatar/belt:${bKey}`,
        () => new THREE.CylinderGeometry(0.4 * B, 0.4 * B, 0.14, 16),
      ),
      position: [0, 1.44, 0],
    },
  ]);
  root.add(goldTrim);

  if (p.accessory === 1) {
    const jade = new THREE.Mesh(
      pooledGeo('avatar/jade', () => new THREE.TorusGeometry(0.07, 0.022, 8, 14)),
      mat('#8fd9c8', 0.35, 0.1),
    );
    jade.position.set(0.32 * B, 1.3, 0.12);
    jade.rotation.x = Math.PI / 2;
    root.add(jade);
    const tassel = new THREE.Mesh(
      pooledGeo('avatar/tassel', () => new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6)),
      mat('#a3435a', 0.9),
    );
    tassel.position.set(0.34 * B, 1.2, 0.14);
    root.add(tassel);
  }

  /* ---- 上身 ---- */
  const torso = new THREE.Group();
  const torsoMesh = new THREE.Mesh(
    pooledGeo(`avatar/torso:${bKey}`, () => new THREE.CapsuleGeometry(0.3 * B, 0.4, 6, 14)),
    robeMat,
  );
  torsoMesh.position.y = 1.58;
  torsoMesh.castShadow = true;
  torso.add(torsoMesh);

  /* 交领（V 字衣领）：左右两片同材质、同刚性组，并成一次绘制。
     位置是定值（±0.09 / 1.86 / 0.26），不随 B、F 变，所以全城共用一份 */
  const lapelGeo = pooledGeo('avatar/lapel', () => new THREE.BoxGeometry(0.4, 0.09, 0.05));
  const lapels = mergedPart('avatar/lapels', robeDark, [
    {
      geometry: lapelGeo,
      position: [-0.09, 1.86, 0.26],
      rotation: [0, 0, -0.62],
    },
    {
      geometry: lapelGeo,
      position: [0.09, 1.86, 0.26],
      rotation: [0, 0, 0.62],
    },
  ]);
  torso.add(lapels);
  root.add(torso);

  /* ---- 手臂 ---- */
  const armGeo = pooledGeo('avatar/arm', () => new THREE.CapsuleGeometry(0.095, 0.4, 4, 10));
  const sleeveGeo = pooledGeo(
    'avatar/sleeve',
    () => new THREE.CylinderGeometry(0.175, 0.105, 0.4, 12),
  );
  const handGeo = pooledGeo('avatar/hand', () => new THREE.SphereGeometry(0.085, 10, 8));

  const armL = new THREE.Group();
  armL.position.set(-0.42 * B, 1.96, 0);
  const sleeveL = new THREE.Mesh(sleeveGeo, robeMat);
  sleeveL.position.y = -0.16;
  sleeveL.castShadow = true;
  const foreL = new THREE.Mesh(armGeo, robeDark);
  foreL.position.y = -0.44;
  const handL = new THREE.Mesh(handGeo, skinMat);
  handL.position.y = -0.66;
  armL.add(sleeveL, foreL, handL);

  const armR = new THREE.Group();
  armR.position.set(0.42 * B, 1.96, 0);
  const sleeveR = new THREE.Mesh(sleeveGeo, robeMat);
  sleeveR.position.y = -0.16;
  sleeveR.castShadow = true;
  const foreR = new THREE.Mesh(armGeo, robeDark);
  foreR.position.y = -0.44;
  const handR = new THREE.Mesh(handGeo, skinMat);
  handR.position.y = -0.66;
  armR.add(sleeveR, foreR, handR);
  root.add(armL, armR);

  /* ---- 颈 + 头 ---- */
  const neck = new THREE.Mesh(
    pooledGeo('avatar/neck', () => new THREE.CylinderGeometry(0.095, 0.105, 0.16, 10)),
    skinMat,
  );
  neck.position.y = 2.16;
  root.add(neck);

  const head = new THREE.Group();
  head.position.y = 2.5;

  /* 头骨球 + 鼻：同一份肤色料、同一个刚性组 → 一次绘制（原来各一次）。
     全城最大的一张几何（24×18）也终于不再是被二十几个网格各引用一份的"两份账"。
     脸宽 F 走 mesh.scale.x：球本来就按 F 横压，3.2cm 的鼻子跟着 ±12% 看不出来 */
  const headSkin = mergedPart('avatar/head-skin', skinMat, [
    {
      geometry: pooledGeo('avatar/skull', () => new THREE.SphereGeometry(0.28, 24, 18)),
      scale: [1, 1.06, 0.96],
      castShadow: true,
    },
    {
      geometry: pooledGeo('avatar/nose', () => new THREE.ConeGeometry(0.032, 0.09, 8)),
      position: [0, -0.03, 0.262],
      rotation: [Math.PI / 2, 0, 0],
    },
  ]);
  headSkin.scale.x = F;
  head.add(headSkin);

  /* 眼：左右两只并成一次绘制。位置按 F=1 烘死，眼距靠 mesh.scale.x 还原 */
  const eyeGeo = pooledGeo('avatar/eye', () => new THREE.SphereGeometry(0.03, 10, 8));
  const eyes = mergedPart('avatar/eyes', darkMat, [
    { geometry: eyeGeo, position: [-0.078, 0.02, 0.252] },
    { geometry: eyeGeo, position: [0.078, 0.02, 0.252] },
  ]);
  eyes.scale.x = F;
  head.add(eyes);

  const lip = new THREE.Mesh(
    pooledGeo('avatar/lip', () => new THREE.BoxGeometry(0.09, 0.016, 0.02)),
    mat('#a05a52', 0.8),
  );
  lip.position.set(0, -0.11, 0.248);
  head.add(lip);

  /* 发：发帽 + 眉毛 + 发髻/披肩/垂发（+ 胡须）同料同组 → 原来 3–7 次，现在 1 次。
     发帽只盖到额头以上，不能糊住脸；球冠角两档，键带发式与胡须就够全城共用。
     **发髻/后发/胡须现在也跟着脸宽缩放了**（原先不缩，1.5cm 级）：它们本来就长在
     头上，宽脸配原宽发髻反而贴不上——这次一并对齐，代价是并成一次绘制 */
  const browGeo = pooledGeo('avatar/brow', () => new THREE.BoxGeometry(0.1, 0.018, 0.02));
  const capTheta = p.hairStyle === 1 ? 0.29 : 0.33;
  const hairParts: PartSpec[] = [
    {
      geometry: pooledGeo(
        // 球冠角只有两档（hairStyle 1 与其余），键带上它就够
        `avatar/hair-cap:${capTheta}`,
        () => new THREE.SphereGeometry(0.292, 24, 18, 0, Math.PI * 2, 0, Math.PI * capTheta),
      ),
      scale: [1, 1.05, 0.98],
      position: [0, 0.02, 0],
    },
    { geometry: browGeo, position: [-0.085, 0.095, 0.252], rotation: [0, 0, -0.12] },
    { geometry: browGeo, position: [0.085, 0.095, 0.252], rotation: [0, 0, 0.12] },
  ];
  if (p.hairStyle === 0) {
    // 束发：脑后发髻（金簪另算——金料与发料不同）
    hairParts.push({
      geometry: pooledGeo('avatar/hair-bun', () => new THREE.SphereGeometry(0.13, 14, 12)),
      position: [0, 0.27, -0.09],
    });
  } else if (p.hairStyle === 1) {
    // 长发：披肩 + 两侧垂发
    hairParts.push({
      geometry: pooledGeo('avatar/hair-back', () => new THREE.CapsuleGeometry(0.16, 0.46, 4, 10)),
      position: [0, -0.26, -0.19],
      scale: [1.15, 1, 0.55],
    });
    const strandGeo = pooledGeo(
      'avatar/hair-strand',
      () => new THREE.CapsuleGeometry(0.055, 0.4, 4, 8),
    );
    hairParts.push(
      { geometry: strandGeo, position: [-0.25, -0.14, 0.01] },
      { geometry: strandGeo, position: [0.25, -0.14, 0.01] },
    );
  }
  if (p.beard) {
    hairParts.push({
      geometry: pooledGeo('avatar/beard', () => new THREE.ConeGeometry(0.085, 0.2, 10)),
      position: [0, -0.3, 0.15],
      rotation: [Math.PI, 0, 0],
    });
  }
  const hair = mergedPart(
    `avatar/hair:${p.hairStyle}${p.beard ? ':beard' : ''}`,
    hairMat,
    hairParts,
  );
  hair.scale.x = F;
  head.add(hair);

  if (p.hairStyle === 0) {
    // 束发的金簪
    const pin = new THREE.Mesh(
      pooledGeo('avatar/hair-pin', () => new THREE.CylinderGeometry(0.016, 0.016, 0.42, 6)),
      goldMat,
    );
    pin.position.set(0, 0.29, -0.09);
    pin.rotation.z = Math.PI / 2;
    head.add(pin);
  } else if (p.hairStyle === 2) {
    // 冠：金冠 + 顶珠（两种料，各一次绘制）
    const crown = new THREE.Mesh(
      pooledGeo('avatar/crown', () => new THREE.CylinderGeometry(0.19, 0.23, 0.17, 12)),
      goldMat,
    );
    crown.position.y = 0.28;
    head.add(crown);
    const bead = new THREE.Mesh(
      pooledGeo('avatar/crown-bead', () => new THREE.SphereGeometry(0.065, 12, 10)),
      mat('#e8e2d0', 0.4, 0.2),
    );
    bead.position.y = 0.4;
    head.add(bead);
  }

  root.add(head);

  /* ---- 背剑 ---- */
  if (p.accessory === 2) {
    const sword = new THREE.Group();
    sword.position.set(-0.22 * B, 1.36, -0.22);
    sword.rotation.set(-0.12, 0, 0.34);
    const scabbard = new THREE.Mesh(
      pooledGeo('avatar/scabbard', () => new THREE.BoxGeometry(0.075, 0.98, 0.11)),
      darkMat,
    );
    scabbard.castShadow = true;
    sword.add(scabbard);
    const guard = new THREE.Mesh(
      pooledGeo('avatar/guard', () => new THREE.BoxGeometry(0.16, 0.04, 0.12)),
      goldMat,
    );
    guard.position.y = 0.52;
    sword.add(guard);
    const hilt = new THREE.Mesh(
      pooledGeo('avatar/hilt', () => new THREE.CylinderGeometry(0.032, 0.032, 0.24, 8)),
      mat('#4a3524', 0.85),
    );
    hilt.position.y = 0.66;
    sword.add(hilt);
    root.add(sword);
  }

  // 整体身高 / 体型缩放（横向跟随 build，纵向跟随 height）
  root.scale.set(1 + (B - 1) * 0.55, p.height, 1 + (B - 1) * 0.55);

  return { root, limbs: { legL, legR, armL, armR, head, torso } };
}

export function createAvatar(params: AvatarParams): AvatarHandle {
  const group = new THREE.Group();
  let current: AvatarParams = { ...params };
  let built: Built | null = null;
  let t = 0;
  let phase = 0;

  const rebuild = () => {
    if (built) {
      group.remove(built.root);
      disposeTree(built.root);
    }
    built = buildBody(current);
    group.add(built.root);
  };
  rebuild();

  return {
    group,
    update(dt, speed) {
      if (!built) {
        return;
      }
      t += dt;
      phase += dt * (2.2 + speed * 0.62);
      const swing = Math.min(1, speed / 8);
      const { legL, legR, armL, armR, head, torso } = built.limbs;

      legL.rotation.x = Math.sin(phase) * 0.62 * swing;
      legR.rotation.x = -Math.sin(phase) * 0.62 * swing;
      armL.rotation.x = -Math.sin(phase) * 0.42 * swing;
      armR.rotation.x = Math.sin(phase) * 0.42 * swing;
      // 站立时手臂微微外张，避免与身体穿模
      armL.rotation.z = 0.08 + (1 - swing) * 0.03;
      armR.rotation.z = -0.08 - (1 - swing) * 0.03;

      // 呼吸 + 步频起伏
      const bob =
        Math.abs(Math.sin(phase)) * 0.07 * swing + Math.sin(t * 1.4) * 0.012 * (1 - swing);
      built.root.position.y = bob;
      torso.scale.y = 1 + Math.sin(t * 1.4) * 0.012 * (1 - swing);

      // 静止时轻轻张望
      head.rotation.y = Math.sin(t * 0.45) * 0.16 * (1 - swing);
      head.rotation.x = Math.sin(t * 0.7) * 0.04;
    },
    setParams(next) {
      current = { ...next };
      rebuild();
    },
    dispose() {
      if (built) {
        group.remove(built.root);
        disposeTree(built.root);
        built = null;
      }
    },
  };
}

/* ==========================================================================
 * 面板预览：独立的小渲染器（独立 WebGL context，与主场景互不影响）
 * ========================================================================== */

export interface AvatarPreview {
  setParams: (p: AvatarParams) => void;
  resize: () => void;
  dispose: () => void;
}

export function createAvatarPreview(
  canvas: HTMLCanvasElement,
  initial: AvatarParams,
): AvatarPreview {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
  camera.position.set(0, 1.62, 5.1);
  camera.lookAt(0, 1.45, 0);

  scene.add(new THREE.HemisphereLight(0xcfe4ff, 0x2a2418, 1.1));
  const key = new THREE.DirectionalLight(0xfff0cf, 2.0);
  key.position.set(2.4, 4.4, 3.2);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x7fd8ff, 0.7);
  rim.position.set(-3, 2.4, -2.6);
  scene.add(rim);

  // 承接地台：让脚底不悬空
  const dais = new THREE.Mesh(
    new THREE.CircleGeometry(1.5, 48),
    new THREE.MeshBasicMaterial({ color: 0x0c1a26, transparent: true, opacity: 0.65 }),
  );
  dais.rotation.x = -Math.PI / 2;
  scene.add(dais);

  const avatar = createAvatar(initial);
  scene.add(avatar.group);

  let rafId = 0;
  let last = performance.now();
  let t = 0;

  const resize = () => {
    const w = canvas.clientWidth || 240;
    const h = canvas.clientHeight || 320;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();

  const loop = () => {
    rafId = requestAnimationFrame(loop);
    const now = performance.now();
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    t += dt;
    avatar.group.rotation.y = Math.sin(t * 0.4) * 0.5;
    avatar.update(dt, 0);
    renderer.render(scene, camera);
  };
  loop();

  return {
    setParams: (p) => avatar.setParams(p),
    resize,
    dispose() {
      cancelAnimationFrame(rafId);
      avatar.dispose();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        // 预览里的人物几何来自共享池：面板关掉不等于全城 NPC 都该没脸
        if (mesh.geometry && !pooledGeos.has(mesh.geometry)) {
          mesh.geometry.dispose();
        }
        const material = mesh.material;
        const list = Array.isArray(material) ? material : material ? [material] : [];
        for (const m of list) {
          m.dispose();
        }
      });
      renderer.dispose();
    },
  };
}
