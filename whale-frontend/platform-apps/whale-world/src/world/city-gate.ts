/**
 * 城门楼（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>城台 + 台明 + 周围廊十二柱 + 填板墙 + 额枋斗拱 + 两坡瓦顶 + 正脊鸱吻；
 * 有门名的再挂两面金字匾额与檐下灯笼。<b>局部 +Z 就是门外方向</b>（yaw 把 +Z
 * 转到该门朝向），匾与檐灯都在 ±Z 立面。</p>
 *
 * <p>六个门楼 × 数十个构件，逐个 mesh add 会白吃上百 draw call；构件几何乘上
 * 门楼世界矩阵后按材质入桶，由调用方在末尾每桶 merge 成 1 个 mesh。门洞与城墙
 * 几何一律不动——collision.ts 的穿门/挡墙断言依赖它们。</p>
 */
import * as THREE from 'three';
import { scaleBoxUV } from './city-geometry';
import { BOARD_D, SIGN_PROUD, drawGoldPlaqueTexture, goldSignMaterial } from './plaque';

/** 门楼几何按材质分桶（调用方负责把每桶 merge 成 mesh）。 */
export type GateBucket =
  | 'wall'
  | 'ashlar'
  | 'stone'
  | 'red'
  | 'redDark'
  | 'wood'
  | 'gold'
  | 'board'
  | 'roofOuter'
  | 'roofInner';

export type GateBuckets = Record<GateBucket, THREE.BufferGeometry[]>;

export function createGateBuckets(): GateBuckets {
  return {
    wall: [],
    ashlar: [],
    stone: [],
    red: [],
    redDark: [],
    wood: [],
    gold: [],
    board: [],
    roofOuter: [],
    roofInner: [],
  };
}

/** 门楼装配的产出：几何桶 + 匾额面片 + 檐灯坐标 + 锚点 + GLB 换模待办。 */
export interface GateSink {
  buckets: GateBuckets;
  /** 匾额面片（每面一张独立贴图，合不了批） */
  signs: THREE.Mesh[];
  /** 檐灯世界坐标（实例化用） */
  lanternPos: THREE.Vector3[];
  /** 有门名的门楼锚点（x/z + 门外朝向），供"最近门楼"那盏点光逐帧就位 */
  anchors: { x: number; z: number; yaw: number }[];
  /** 结构交给 GLB 时的门楼矩阵（加载完成后按材质合并补上） */
  modelEntries: { matrix: THREE.Matrix4 }[];
}

export interface GateTowerOptions {
  /** 画质档：low（软渲染 e2e）不跳结构、不画金字面片 */
  quality: 'high' | 'mid' | 'low';
  /** 已配置 Blender 门楼资产的门名 */
  modelAssets: Record<string, unknown>;
}

const Y_AXIS = new THREE.Vector3(0, 1, 0);
const _gm = new THREE.Matrix4();
const _gl = new THREE.Matrix4();
const _gq = new THREE.Quaternion();
const _ge = new THREE.Euler();
const _gp = new THREE.Vector3();
const _gone = new THREE.Vector3(1, 1, 1);

/** 几何按「门楼世界矩阵 × 局部变换」入桶。 */
function gateEmit(
  buckets: GateBuckets,
  bucket: GateBucket,
  geo: THREE.BufferGeometry,
  G: THREE.Matrix4,
  px = 0,
  py = 0,
  pz = 0,
  rx = 0,
  ry = 0,
  rz = 0,
): void {
  _gq.setFromEuler(_ge.set(rx, ry, rz));
  _gl.compose(_gp.set(px, py, pz), _gq, _gone);
  geo.applyMatrix4(_gm.copy(G).multiply(_gl));
  buckets[bucket].push(geo);
}

/** 门楼盒体：UV 按米缩放，与场景的 box() 工厂同口径（砖石纹不被拉伸）。 */
function gateBox(
  buckets: GateBuckets,
  bucket: GateBucket,
  G: THREE.Matrix4,
  w: number,
  h: number,
  d: number,
  px: number,
  py: number,
  pz: number,
  rx = 0,
  ry = 0,
  rz = 0,
): void {
  const geo = new THREE.BoxGeometry(w, h, d);
  scaleBoxUV(geo, w, h, d);
  gateEmit(buckets, bucket, geo, G, px, py, pz, rx, ry, rz);
}

/**
 * 建一座城门楼（几何入桶，不建 mesh）。
 *
 * @param roofBucket 'roofOuter' | 'roofInner'（瓦色分桶）
 * @param name 门名（匾额题字）；null 不挂匾也不挂灯（内城门）
 */
export function buildGateTower(
  sink: GateSink,
  opts: GateTowerOptions,
  x: number,
  z: number,
  yaw: number,
  scale: number,
  roofBucket: 'roofOuter' | 'roofInner',
  name: string | null,
): void {
  const s = scale;
  const buckets = sink.buckets;
  const G = new THREE.Matrix4().compose(
    new THREE.Vector3(x, 0, z),
    new THREE.Quaternion().setFromAxisAngle(Y_AXIS, yaw),
    new THREE.Vector3(1, 1, 1),
  );

  /* 结构（城台→鸱吻）在配置了 Blender 资产时跳过：GLB 加载后由调用方按材质
   * 合并补上；匾额/檐灯不跳——它们带 i18n 纹理与夜间点亮逻辑，仍在合批桶里。
   * low 档（e2e 软渲染）不跳，路径零变化。 */
  if (!name || opts.quality === 'low' || !opts.modelAssets[name]) {
    /* ---- 城台：外形与旧版一致（20×4×12 @ y=12），只加压顶石与女墙 ---- */
    gateBox(buckets, 'wall', G, 20 * s, 4 * s, 9 * s, 0, 12 * s, 0);
    /* 城台挑檐：城外机位没有阴影贴图（阴影盒只跟玩家 44m），只靠材质差读不出
     * 城台比城墙厚 6m —— 沿底沿加一道出挑的整石，明暗交界自己就把厚度说清了。 */
    gateBox(buckets, 'ashlar', G, 20.6 * s, 0.45 * s, 9.6 * s, 0, 10.1 * s, 0);
    gateBox(buckets, 'ashlar', G, 20.8 * s, 0.36 * s, 9.8 * s, 0, 14.05 * s, 0);
    /* 女墙只做两端：前后檐柱在 z=±4.55，正好压在城台前沿上，前后加墙会插进柱子；
     * 有周围廊的城楼本来也是廊柱临边、只在山面设墙。 */
    for (const sg of [-1, 1]) {
      gateBox(buckets, 'ashlar', G, 0.42 * s, 0.9 * s, 9.6 * s, sg * 10 * s, 14.7 * s, 0);
    }

    /* ---- 城楼：台明 + 填板墙 + 周围廊十二柱（4 角 + 4 前后檐中柱 + 4 山面） ---- */
    gateBox(buckets, 'ashlar', G, 16 * s, 0.5 * s, 10.4 * s, 0, 14.35 * s, 0); // 台明（顶 14.6）
    gateBox(buckets, 'red', G, 14.4 * s, 4.9 * s, 8.4 * s, 0, 17.05 * s, 0);
    const colGeo = () => new THREE.CylinderGeometry(0.25 * s, 0.27 * s, 5.2 * s, 10);
    const column = (cx: number, cz: number) => {
      gateBox(buckets, 'ashlar', G, 0.62 * s, 0.34 * s, 0.62 * s, cx * s, 14.77 * s, cz * s); // 柱础
      gateEmit(buckets, 'redDark', colGeo(), G, cx * s, 17.2 * s, cz * s); // 柱顶 19.8
    };
    for (const cx of [-7, -2.6, 2.6, 7]) {
      for (const cz of [-4.55, 4.55]) column(cx, cz);
    }
    for (const cx of [-7, 7]) {
      for (const cz of [-2.4, 2.4]) column(cx, cz);
    }

    /* ---- 板门与直棂窗（填板墙内外两面）---- */
    for (const sg of [-1, 1]) {
      gateBox(buckets, 'wood', G, 3.6 * s, 3.4 * s, 0.22 * s, 0, 16.5 * s, sg * 4.28 * s);
      for (const wx of [-4.8, 4.8]) {
        gateBox(buckets, 'wood', G, 2.2 * s, 1.6 * s, 0.18 * s, wx * s, 17.5 * s, sg * 4.28 * s);
      }
    }

    /* ---- 额枋 + 檐下斗拱示意（短悬臂；只有十来像素，但去掉檐口就"飘"）---- */
    gateBox(buckets, 'redDark', G, 15.2 * s, 0.6 * s, 9.4 * s, 0, 20.1 * s, 0);
    for (let i = -6; i <= 6; i++) {
      for (const sg of [-1, 1]) {
        gateBox(
          buckets,
          'wood',
          G,
          0.34 * s,
          0.5 * s,
          1.4 * s,
          i * 1.1 * s,
          20.65 * s,
          sg * 4.9 * s,
        );
      }
    }

    /* ---- 两坡瓦顶：檐口 20.9，坡度 0.33rad（showcase 同口径），正脊 22.95 ---- */
    for (const sg of [-1, 1]) {
      gateBox(
        buckets,
        roofBucket,
        G,
        17.4 * s,
        0.34 * s,
        6.2 * s,
        0,
        21.9 * s,
        sg * 2.94 * s,
        sg * 0.33,
      );
    }
    for (const sg of [-1, 1]) {
      gateBox(buckets, 'redDark', G, 17.6 * s, 0.36 * s, 0.3 * s, 0, 20.95 * s, sg * 5.42 * s); // 封檐板
    }
    gateBox(buckets, 'gold', G, 17.8 * s, 0.5 * s, 0.64 * s, 0, 22.95 * s, 0);
    for (const sg of [-1, 1]) {
      gateBox(
        buckets,
        'gold',
        G,
        0.7 * s,
        1.4 * s,
        0.5 * s,
        sg * 8.6 * s,
        23.6 * s,
        0,
        0,
        0,
        -sg * 0.3,
      );
    }
  } else {
    sink.modelEntries.push({ matrix: G.clone() });
  }

  if (!name) return;
  sink.anchors.push({ x, z, yaw });

  /* ---- 匾额：明间（柱 -2.6..2.6）挂 4.2×1.15 漆地，两面各一块 + 金字面片 ---- */
  const bw = 4.2 * s;
  const bh = 1.15 * s;
  const by = 18.6 * s;
  const signW = bw - 0.1 * s;
  const signH = bh - 0.08 * s;
  /* 金字面片在 low 档（SwiftShader，e2e 路径）跳过：一块匾一张 1800×500 的
   * canvas + alphaTest 采样，在软渲染下是纯负担，而 e2e 只断言 DOM/探针。
   * 漆地照建，远看仍是"挂了匾"。 */
  const signMat =
    opts.quality === 'low'
      ? null
      : goldSignMaterial(drawGoldPlaqueTexture(name, signW, signH, 0.74 * s), `gatePlaque-${name}`);
  const signGeo = signMat ? new THREE.PlaneGeometry(signW, signH) : null;
  for (const sg of [-1, 1]) {
    gateBox(buckets, 'board', G, bw, bh, BOARD_D * s, 0, by, sg * (4.2 * s + (BOARD_D * s) / 2));
    if (!signMat) continue;
    // plane 法线 +Z：+Z 面不转、-Z 面绕 Y 转 π——两面读字都正立不镜像
    const sign = new THREE.Mesh(signGeo!, signMat);
    sign.position.set(0, by, sg * (4.2 * s + BOARD_D * s + SIGN_PROUD));
    sign.rotation.y = sg > 0 ? 0 : Math.PI;
    sign.castShadow = false; // 字不投影：alphaTest 镂空的影子是一团噪点
    sign.receiveShadow = true; // 檐口影子落到字上，反而是"匾在檐下"的证据
    sign.updateMatrix();
    sign.applyMatrix4(G);
    sink.signs.push(sign); // 位置在合批末尾统一乘门楼矩阵
  }

  /* ---- 檐下灯笼：额枋外沿吊 3 盏 × 内外两面（复用 matLantern，夜间自动点亮）---- */
  /* 每面 4 盏、避开明间中轴：3 盏时中间那盏正好挂在匾额上沿，溢光壳半径 1.35
   * 会把"南"字糊掉。 */
  for (const lx of [-6.3, -3.3, 3.3, 6.3]) {
    for (const sg of [-1, 1]) {
      const lz = sg * 5.55 * s;
      gateEmit(
        buckets,
        'wood',
        new THREE.CylinderGeometry(0.04 * s, 0.04 * s, 1.5 * s, 6),
        G,
        lx * s,
        20.5 * s,
        lz,
      );
      sink.lanternPos.push(new THREE.Vector3(lx * s, 19.3 * s, lz).applyMatrix4(G));
    }
  }
}
