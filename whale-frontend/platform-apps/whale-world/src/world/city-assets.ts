/**
 * 资产换模（GLB 皮）与批量合批（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>城里的建筑先按 layout 数据程序化建出「骨」（台基/殿身/屋顶/匾额），再异步
 * 用 Blender 出的 GLB 换「皮」。换皮只换外形：碰撞、寻路、屏风锚点全走
 * city-layout.json 的逻辑数据，匾额是 i18n 动态纹理，不烘进模型、换模后保留。</p>
 *
 * <p>同资产多实例只 load 一次，几何按实例矩阵烘进世界坐标、再按材质合并——
 * N 实例 × M 材质只占 M 个 draw call。加载失败静默保留程序化几何：首帧即有
 * 形，不白屏不弹窗（但换模验收必须看 `__bwwScene().assets` 的证据，不能靠截图）。</p>
 *
 * <p><b>跨文件合批</b>（P5.3 第十五片）：上面这条只在**一个文件内**成立，而
 * GLTFLoader 每 load 一次就 new 一套材质——20 个殿文件各持一份 stone/gold/
 * column_red/door_dark，按「材质对象」分桶永远合不到一起。皇城 134 次绘制里
 * 约 120 次就来自这里（20 文件 × 6 材质）。改为按**外观签名 + 几何形态签名**
 * 跨文件分桶后，四类逐位相同的材质并成 4 个 mesh。</p>
 *
 * <p><b>调色合批</b>（P5.3 第十七片）：`body_red` / `roof` 每殿各染一色，「签名
 * 相同才同桶」的规则让它们各占一次绘制（合批后殿身 15 次、屋顶 17 次）。但它们的
 * 其余参数逐位相同、只差 `color`——把颜色烘成顶点色、材质换成白色
 * `vertexColors`，颜色就不再是分桶依据：池里 36 桶并成 **6 个 mesh**（屋顶 17→1、
 * 殿身 15→1）。代价是 0.45MB 顶点色 + 索引位宽 Uint16→Uint32（合计 +0.71MB，
 * 城中 59.20 → 59.91MB）与提交三角 +2%（屋顶不再是 17 个可独立剔除的网格），
 * 换来城中绘制 408 → 392——DC ≤400 目标线靠这一刀落地。</p>
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * 模型根路径。
 *
 * <p><b>BASE_URL 可能没有尾斜杠</b>（qiankun 注入场景实测为 `'/world'`），直接
 * 拼会变成 `/worldassets/...`，全量 404 且静默兜底成程序化几何——P1/P2 的换模
 * 曾因此整整两批"看似成功"。</p>
 */
export const MODEL_BASE = `${(import.meta.env?.BASE_URL ?? '/').replace(/\/+$/, '')}/assets/models`;

/**
 * 殿宇资产注册表：nodeKey → GLB 文件名。
 *
 * <p>由 `tools/blender/hall-variants.json` 清单生成；同尺寸同色对的殿共用一个
 * 变体文件，由 {@link mountSwapBatch} 按文件分批。<b>新增殿坊必须在这里登记</b>，
 * 否则那块地永远只有程序化低模（单测 `city-assets.test.ts` 钉住这条）。</p>
 */
export const HALL_MODEL_FILES: Record<string, string> = {
  'shushu-hall': 'main-hall.glb',
  // 皇城内：八中枢配殿 + 南广场两角小阁（小阁 w6/d5/s0.5，勿套配殿模型）
  'shumi-hall': 'side-hall.glb',
  'duzhi-hall': 'side-hall.glb',
  'cangshu-hall': 'side-hall.glb',
  'shichen-hall': 'side-hall.glb',
  'zhengshi-hall': 'side-hall.glb',
  'kaogong-hall': 'side-hall.glb',
  'tongzheng-hall': 'side-hall.glb',
  'qiju-hall': 'side-hall.glb',
  'dianji-pavilion': 'pavilion.glb',
  'yuheng-pavilion': 'pavilion.glb',
  // 内城十二坊（绿顶红墙五殿共用 hall-hubu，其余按色顶/色墙一殿一变体）
  'hubu-hall': 'hall-hubu.glb',
  'jiangzuo-bureau': 'hall-hubu.glb',
  'yingzao-bureau': 'hall-hubu.glb',
  'mengfu-hall': 'hall-hubu.glb',
  'xuanfu-court': 'hall-hubu.glb',
  'gongbu-hall': 'hall-gongbu.glb',
  'libu-hall': 'hall-libu.glb',
  'libu-ritual-hall': 'hall-libu-ritual.glb',
  'bingbu-hall': 'hall-bingbu.glb',
  'hanlin-academy': 'hall-hanlin.glb',
  'xingtan-hall': 'hall-xingtan.glb',
  'shibosi-hall': 'hall-shibosi.glb',
  // 外城九处
  'yuefang-stage': 'hall-yuefang.glb',
  'yingxi-stage': 'hall-yingxi.glb',
  'qingyi-stage': 'hall-qingyi.glb',
  'youyi-stage': 'hall-youyi.glb',
  'chuanxin-stage': 'hall-chuanxin.glb',
  'yutu-stage': 'hall-yutu.glb',
  'guanxing-stage': 'hall-guanxing.glb',
  'zhinang-stage': 'hall-zhinang.glb',
  'wenku-stage': 'hall-wenku.glb',
};

/** 一个换模实例：世界矩阵 + 被替换的程序化组 + 要保留的对象（匾额）。 */
export interface SwapEntry {
  matrix: THREE.Matrix4;
  strip?: THREE.Group;
  keep?: THREE.Object3D;
}

/** 待换模清单：GLB 文件名 → 该文件的全部实例。 */
export type SwapBatch = Map<string, SwapEntry[]>;

export function createSwapBatch(): SwapBatch {
  return new Map();
}

/**
 * 登记一个要换模的殿。
 *
 * @returns 是否真的登记了（没配资产的殿返回 false，调用方可据此断言覆盖）
 */
export function regSwap(
  batch: SwapBatch,
  nodeKey: string | undefined,
  yaw: number,
  x: number,
  z: number,
  strip: THREE.Group,
): boolean {
  const file = nodeKey ? HALL_MODEL_FILES[nodeKey] : undefined;
  if (!file) {
    return false;
  }
  const list = batch.get(file) ?? [];
  list.push({
    matrix: new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z),
    strip,
    keep: strip.userData.plaque as THREE.Object3D | undefined,
  });
  batch.set(file, list);
  return true;
}

/**
 * 按**世界坐标**重铺盒式 UV：拿顶点法线挑主轴，把该面投到对应的两个世界轴上，
 * 再除以 `meters` 得到「每 N 米一循环」的贴图密度。
 *
 * <p>Blender 导出的每个 box 面的 UV 都是 0..1，砖纹贴上去会被拉成整面一块
 * （20 米宽的城台正面 = 一张砖纹放大 20 倍）。门楼换模后城台要和两侧城墙用
 * 同一张砖纹材质，UV 必须按米重铺，砖缝才对得上。</p>
 */
export function reprojectBoxUV(geo: THREE.BufferGeometry, meters: number): void {
  if (!(meters > 0)) {
    return;
  }
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const uv = geo.attributes.uv;
  if (!pos || !nor || !uv) {
    return;
  }
  for (let i = 0; i < pos.count; i++) {
    const ax = Math.abs(nor.getX(i));
    const ay = Math.abs(nor.getY(i));
    const az = Math.abs(nor.getZ(i));
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (ay >= ax && ay >= az) uv.setXY(i, x / meters, z / meters);
    else if (ax >= az) uv.setXY(i, z / meters, y / meters);
    else uv.setXY(i, x / meters, y / meters);
  }
  uv.needsUpdate = true;
}

/** 释放一个程序化组里除 `keep` 外的全部几何与材质。 */
function stripGroup(strip: THREE.Group, keep?: THREE.Object3D): void {
  for (const child of [...strip.children]) {
    if (child === keep) {
      continue;
    }
    strip.remove(child);
    child.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) {
        return;
      }
      mesh.geometry.dispose();
      const m = mesh.material;
      if (Array.isArray(m)) m.forEach((mm) => mm.dispose());
      else m.dispose();
    });
  }
}

/* ==========================================================================
 * 跨文件合批池
 *
 * <p>「一个文件内按材质对象合批」不足以覆盖皇城：GLTFLoader 每次 load 都 new
 * 一套材质，20 个殿文件各持一份 stone/gold/column_red/door_dark，材质对象互不
 * 相同。实测这四类材质在 20 个文件里**参数逐位相同**（纯色、无贴图），按外观
 * 签名跨文件分桶可并成 4 个 mesh。</p>
 *
 * <p>代价是必须等整批文件到齐才合并（跨文件合并无法边到边合），所以
 * {@link mountSwapBatch} 留了兜底超时：某个 GLB 404 或挂住时，已到齐的殿不能
 * 跟着一起不显示。flush 之后到达的几何各自独立挂——多几次 draw call，但一定可见。</p>
 * ========================================================================== */

interface MergeBucket {
  material: THREE.Material;
  /** 每个几何带自己的来源文件名：合并后要按子组分别记 userData.sources */
  parts: { geo: THREE.BufferGeometry; source: string }[];
}

/** 跨文件合批池。一个 `parent` 一个池：不同容器的 mesh 不能并到一起。 */
export interface MergePool {
  parent: THREE.Object3D;
  buckets: Map<string, MergeBucket>;
  /** flush 之后到达的几何各自独立挂 */
  flushed: boolean;
}

export interface MergePoolStats {
  /** 合并出来的网格数（≈ 这批资产的 draw call） */
  meshes: number;
  /** 合并前的网格数（≈ 逐文件合批时的 draw call） */
  before: number;
  /** 省下的 draw call */
  saved: number;
  /** 调色合批用的组数（每组 = 若干「只差颜色」的桶并成 1 份顶点色材质） */
  palettes: number;
}

const textureKey = (t?: THREE.Texture | null): string => (t ? t.uuid : '');

/** {@link appearance} 里颜色所在的下标——调色签名要把它抠掉，单测钉住这个位置 */
const TINT_SLOT = 2;

/**
 * 材质外观拆成有序分量：**参数不同就拆桶**。
 *
 * <p>不能拿材质名当键：`body_red` / `roof` 在每个殿文件里同名但颜色各异，按名字
 * 并会把十二坊的墙色抹成同一种——不报错、不告警，只是"忽然全城一个色"。</p>
 */
function appearance(m: THREE.Material): string[] {
  const s = m as THREE.MeshStandardMaterial;
  return [
    m.type,
    m.name,
    s.color ? `#${s.color.getHexString()}` : '',
    `${s.roughness ?? ''}`,
    `${s.metalness ?? ''}`,
    s.emissive ? `#${s.emissive.getHexString()}` : '',
    m.transparent ? 't' : 'o',
    `${m.opacity}`,
    `${m.side}`,
    `${m.alphaTest}`,
    m.depthWrite ? 'w' : '',
    textureKey(s.map),
    textureKey(s.normalMap),
    textureKey(s.emissiveMap),
  ];
}

export function materialSignature(m: THREE.Material): string {
  return appearance(m).join('|');
}

/**
 * 调色签名：外观签名里**抠掉颜色**，用来找「只差一色」的一组桶。
 *
 * <p>`roof` 17 桶、`body_red` 15 桶（合批后仍是这么多次绘制）的参数逐位相同、
 * 只差 `color`——把颜色烤进顶点色后它们能并成 1 份。贴在签名上的其余分量
 * （粗糙度 / 金属度 / 自发光 / 贴图 / 混合方式）必须先一致，否则顶点色救不了。</p>
 */
export function tintSignature(m: THREE.Material): string {
  const parts = appearance(m);
  parts[TINT_SLOT] = '#';
  return parts.join('|');
}

/** 顶点色只能救漫反射颜色，这些贴图一旦存在就不能靠顶点色合并 */
const TINT_FORBIDDEN_MAPS = [
  'map',
  'alphaMap',
  'aoMap',
  'lightMap',
  'emissiveMap',
  'normalMap',
  'bumpMap',
  'roughnessMap',
  'metalnessMap',
  'specularMap',
  'displacementMap',
] as const;

/**
 * 这个材质能不能靠顶点色合批：**纯色、不透明、无任何贴图**。
 *
 * <p>贴图一存在，颜色就不是唯一变量了（贴图本身也带色相），烤顶点色会和贴图
 * 相乘、越合越暗。半透明也排除：顶点色的 alpha 是另一条通路（`vertexAlphas`），
 * 这里只烤 rgb，混了透明迟早出错。</p>
 */
function canTint(m: THREE.Material): boolean {
  const s = m as THREE.MeshStandardMaterial & Record<string, unknown>;
  if (!s.color || !('vertexColors' in s)) {
    return false;
  }
  if (m.transparent || m.opacity < 1) {
    return false;
  }
  for (const key of TINT_FORBIDDEN_MAPS) {
    if (s[key]) {
      return false;
    }
  }
  return true;
}

/**
 * 几何形态签名：只用于 flush 时的**二次分组**，不是分桶主键。
 *
 * <p>主键只按材质签名——先按几何签名拆桶会把同一个材质拆成好几份（实测皇城
 * 从 134 涨到 188，比不合还差）。而 `mergeGeometries` 的真实约束比"属性集合
 * 一致"更细（索引、itemSize、交错都要一致），任何猜窄猜宽都有代价，所以这里
 * 用粗签名分组、由 `mergeGeometries` 返回 null 兜底原样上屏。</p>
 */
export function geometrySignature(g: THREE.BufferGeometry): string {
  return `${Object.keys(g.attributes).sort().join(',')}|${g.index ? 'i' : 'n'}`;
}

export function createMergePool(parent: THREE.Object3D): MergePool {
  return { parent, buckets: new Map(), flushed: false };
}

/** 挂一个网格（合并与单体共用一套标志位，避免"合并后不投影"这类不对称）。 */
function mount(
  pool: MergePool,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  sources: string[],
): void {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  // 名字不再等于文件名（一个网格来自多个文件），来源记在 userData 供
  // __bwwScene().assets 展开——world-perf-gate 的「每份资产都上屏」靠它
  mesh.name = `glb-${mat.name || 'mat'}`;
  mesh.userData.sources = sources;
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  pool.parent.add(mesh);
}

/**
 * 把一个实例的几何塞进池子：flush 之前收集，flush 之后独立挂。
 *
 * <p>导出是为了单测能直接喂几何——`mountSwapBatch` 走 GLTFLoader，node 里跑不起来。</p>
 */
export function pushMergeGeometry(
  pool: MergePool,
  mat: THREE.Material,
  geo: THREE.BufferGeometry,
  source: string,
): void {
  if (pool.flushed) {
    mount(pool, geo, mat, [source]);
    return;
  }
  const key = materialSignature(mat);
  const bucket = pool.buckets.get(key);
  if (bucket) {
    bucket.parts.push({ geo, source });
    return;
  }
  pool.buckets.set(key, { material: mat, parts: [{ geo, source }] });
}

/**
 * 调色合批的**顶点预算**：一组「只差颜色」的桶合计超过它就放弃调色合并。
 *
 * <p>这是个安全阀，不是当前的分界线。实测两组：`body_red` 全城 **768** 顶点、
 * `roof` **116,754** 顶点，两组都合——屋顶 17 桶并成 1 次省 16 次绘制，代价是
 * 顶点色 0.45MB + 索引位宽 Uint16→Uint32（合计 +0.71MB，城中 59.20 → 59.91MB）、
 * 提交三角 +2%（逐殿视锥剔除换成整个皇城屋顶一起走）。再大的组就不划算：顶点色
 * 4 字节/顶点是线性增长，而绘制数省下来的是常数。</p>
 */
export const TINT_VERTEX_BUDGET = 200_000;

/**
 * 走 Float32 顶点色的顶点上限：**小组（几百顶点）不用省这 3 倍显存**。
 *
 * <p>殿身色带 768 顶点，Float32 只花 9KB，换来颜色**逐位一致**（8 位量化在
 * `#8f2f24` 的蓝通道最多偏 2.4/255）。屋顶 11.7 万顶点则相反：逐位一致要
 * 1.34MB，8 位只要 0.45MB、色偏 ≤1.62/255（同一块面是常量色，没有色带）。</p>
 */
const TINT_FLOAT_MAX_VERTS = 4_096;

/**
 * 把颜色烤成顶点色属性。
 *
 * <p>写的是 `color` 的 working 分量（three 的顶点色不做色彩空间转换，而
 * `material.color` 早已在 working 空间），所以「白色材质 × 顶点色」与原
 * 「材质色」同源：`exact` 时逐位相同，否则只差量化步长。</p>
 *
 * @param exact 逐位一致（Float32）还是省显存（Uint8 归一化）
 */
function bakeTint(geo: THREE.BufferGeometry, color: THREE.Color, exact: boolean): void {
  const count = geo.attributes.position.count;
  if (exact) {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = color.r;
      arr[i * 3 + 1] = color.g;
      arr[i * 3 + 2] = color.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return;
  }
  const arr = new Uint8Array(count * 3);
  const q = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
  const r = q(color.r);
  const g = q(color.g);
  const b = q(color.b);
  for (let i = 0; i < count; i++) {
    arr[i * 3] = r;
    arr[i * 3 + 1] = g;
    arr[i * 3 + 2] = b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3, true));
}

type MergePart = { geo: THREE.BufferGeometry; source: string };

/**
 * 一份材质下的几何按形态二次分组、逐组合并上屏，返回真正挂出的网格数。
 *
 * <p>合并失败时原样逐个挂——`continue` 那种写法会静默丢可见性。</p>
 */
function mountGroup(pool: MergePool, material: THREE.Material, parts: MergePart[]): number {
  let meshes = 0;
  const groups = new Map<string, MergePart[]>();
  for (const part of parts) {
    const k = geometrySignature(part.geo);
    const list = groups.get(k);
    if (list) list.push(part);
    else groups.set(k, [part]);
  }
  for (const [, list] of groups) {
    const sources = [...new Set(list.map((p) => p.source))];
    const geos = list.map((p) => p.geo);
    if (geos.length < 2) {
      // 单个不值得再拷一份合并
      mount(pool, geos[0], material, sources);
      meshes++;
      continue;
    }
    let merged: THREE.BufferGeometry | null = null;
    try {
      merged = mergeGeometries(geos, false);
    } catch {
      merged = null;
    }
    if (!merged) {
      // 属性差异导致并失败：原样逐个挂，绝不丢可见性
      for (const g of geos) mount(pool, g, material, sources);
      meshes += geos.length;
      continue;
    }
    geos.forEach((g) => g.dispose());
    mount(pool, merged, material, sources);
    meshes++;
  }
  return meshes;
}

/**
 * 调色合批：把「只差一色」的若干桶并成 1 份顶点色材质。
 *
 * <p>`roof` / `body_red` 是每殿各染一色，按外观签名只能各占一次绘制。把颜色
 * 烤进顶点色、材质改成白色 `vertexColors` 后，这些桶就属于同一份材质了。</p>
 */
function flushTinted(pool: MergePool, list: MergeBucket[], stats: MergePoolStats): number {
  const material = (list[0].material as THREE.MeshStandardMaterial).clone();
  material.vertexColors = true;
  // 白色 = 不改变顶点色（与 `setHex('#ffffff')` 不同，这里不做 sRGB→working 转换）
  material.color.setRGB(1, 1, 1);
  material.needsUpdate = true;
  const parts: MergePart[] = [];
  for (const bucket of list) {
    for (const part of bucket.parts) {
      parts.push(part);
    }
  }
  const verts = parts.reduce((n, p) => n + p.geo.attributes.position.count, 0);
  const exact = verts <= TINT_FLOAT_MAX_VERTS;
  for (const bucket of list) {
    const color = (bucket.material as THREE.MeshStandardMaterial).color;
    for (const part of bucket.parts) {
      bakeTint(part.geo, color, exact);
    }
  }
  stats.before += parts.length;
  const meshes = mountGroup(pool, material, parts);
  stats.meshes += meshes;
  return meshes;
}

/**
 * 把池子里的几何按桶合并上屏。幂等：重复调用不再挂第二遍。
 *
 * @param tintBudget 调色合批的顶点上限，默认 {@link TINT_VERTEX_BUDGET}；
 *        单测用它验「超预算的组不烤顶点色」，线上不需要改
 */
export function flushMergePool(pool: MergePool, tintBudget = TINT_VERTEX_BUDGET): MergePoolStats {
  const stats: MergePoolStats = { meshes: 0, before: 0, saved: 0, palettes: 0 };
  if (pool.flushed) {
    return stats;
  }
  pool.flushed = true;
  const buckets = [...pool.buckets.values()];

  /* ① 调色合批：只差颜色的桶先并成顶点色材质。
     几何自带顶点色时跳过——覆盖等于把原有的颜色渐变抹平 */
  const byTint = new Map<string, MergeBucket[]>();
  for (const bucket of buckets) {
    if (!canTint(bucket.material)) {
      continue;
    }
    if (bucket.parts.some((p) => p.geo.attributes.color)) {
      continue;
    }
    const key = tintSignature(bucket.material);
    const list = byTint.get(key);
    if (list) list.push(bucket);
    else byTint.set(key, [bucket]);
  }
  const folded = new Set<MergeBucket>();
  const vertsOf = (list: MergeBucket[]) =>
    list.reduce((n, b) => n + b.parts.reduce((m, p) => m + p.geo.attributes.position.count, 0), 0);
  for (const [, list] of byTint) {
    if (list.length < 2) {
      // 只有一种颜色：烤顶点色只是白拷一份数组
      continue;
    }
    if (vertsOf(list) > tintBudget) {
      // 超过预算的巨块不烤：顶点色是线性成本，省下的绘制数是常数
      continue;
    }
    flushTinted(pool, list, stats);
    for (const bucket of list) folded.add(bucket);
    stats.palettes++;
  }

  /* ② 其余桶按材质签名合并 */
  for (const bucket of buckets) {
    if (folded.has(bucket)) {
      continue;
    }
    stats.before += bucket.parts.length;
    stats.meshes += mountGroup(pool, bucket.material, bucket.parts);
  }
  stats.saved = stats.before - stats.meshes;
  return stats;
}

/**
 * 批量换模入口：同一资产多实例只 load 一次，加载后把各实例几何按实例矩阵烘进
 * 世界坐标、按材质合并成大 mesh 挂到 `parent`。`strip` 组中除 `keep`（匾额）外
 * 的程序化几何被替换并释放；`strip` 省略时只叠加（门楼：结构在构建期已跳过）。
 *
 * @param matMap 可选：把 GLB 里的材质名（wall/ashlar/red…）换成城里的共享材质。
 *        门楼必须给——否则城台用 GLB 自带的浅灰纯色，和两侧砖纹城墙站在一起
 *        就是「一块白板堵在门洞上」。
 * @param uvMeters 可选：给换上来的材质重铺世界坐标 UV（砖纹按米）。
 * @param pool 可选：跨文件合批池。给了就只往池子里收集、不直接上屏，等
 *        {@link flushMergePool} 一次性合并（见文件头「跨文件合批」）。
 * @param onDone 可选：本文件处理完毕（成功或失败）回调，供池主计到齐。
 */
export function loadModelBatch(
  url: string,
  entries: SwapEntry[],
  parent: THREE.Object3D,
  matMap?: Record<string, THREE.Material>,
  uvMeters = 0,
  pool?: MergePool,
  onDone?: () => void,
): void {
  if (entries.length === 0) {
    onDone?.();
    return;
  }
  new GLTFLoader().load(
    url,
    (gltf) => {
      /* try/finally：中途中抛异常（几何异常、材质缺失、贴图坏）时也必须回调
         onDone——否则池子的 pending 永不归零，只能等静默窗口兜底，而那时
         同批其它文件已经被合过了，这一份会被单独挂上去。 */
      try {
        const src: { geo: THREE.BufferGeometry; mat: THREE.Material }[] = [];
        gltf.scene.updateMatrixWorld(true);
        gltf.scene.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) {
            return;
          }
          // 把节点自身 TRS 烘进顶点：Blender 导出的 box 部件尺寸在节点 scale 上，
          // 不烘的话合并后全部塌成 1³ 方块（石狮/门/窗曾因此消失）。
          src.push({
            geo: mesh.geometry.clone().applyMatrix4(mesh.matrixWorld),
            mat: mesh.material as THREE.Material,
          });
        });
        if (src.length === 0) {
          // 空资产：没有可换的皮，程序化几何原样留着（finally 里会回调 onDone）
          return;
        }
        for (const e of entries) {
          if (e.strip) {
            stripGroup(e.strip, e.keep);
          }
        }
        const fileName = url.slice(url.lastIndexOf('/') + 1);
        const pick = (m: THREE.Material) => {
          if (!matMap) {
            return m;
          }
          // GLB 材质名可能带 .001 这类 Blender 去重后缀
          const key = (m.name || '').split('.')[0].toLowerCase();
          return matMap[key] ?? m;
        };
        const byMat = pool ? null : new Map<THREE.Material, THREE.BufferGeometry[]>();
        for (const e of entries) {
          for (const s of src) {
            const g = s.geo.clone().applyMatrix4(e.matrix);
            if (uvMeters > 0) {
              reprojectBoxUV(g, uvMeters);
            }
            const mat = pick(s.mat);
            if (pool) {
              pushMergeGeometry(pool, mat, g, fileName);
              continue;
            }
            const list = byMat!.get(mat);
            if (list) list.push(g);
            else byMat!.set(mat, [g]);
          }
        }
        // src 里的 geo 是 copy（每个实例又 clone 一次），没人再用——不释放就是泄漏
        src.forEach((s) => s.geo.dispose());
        if (byMat) {
          for (const [mat, geos] of byMat) {
            const merged = mergeGeometries(geos, false);
            geos.forEach((g) => g.dispose());
            if (!merged) {
              continue;
            }
            const mesh = new THREE.Mesh(merged, mat);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            // e2e 诊断：能认出合并网格来自哪个资产
            mesh.name = fileName;
            mesh.userData.sources = [fileName];
            parent.add(mesh);
          }
        }
      } finally {
        onDone?.();
      }
    },
    undefined,
    () => {
      /* 加载失败静默保留程序化几何兜底：首帧即有形，不白屏不报错弹窗 */
      onDone?.();
    },
  );
}

/**
 * 合批的「静默窗口」：**只在有文件到达时才开始计时**，之后每次到达都重置。
 *
 * <p>两个坑都要避开：① 从启动算固定 N 秒——软渲染首帧要 3–4 秒，加载是首帧
 * 之后才发起的，固定超时会在文件还在路上时把池子关掉；② 发请求前就 arm——
 * 计时会在「一个文件都没到」时先到点，空池被标记 flushed，之后到达的几何
 * 全部独立挂（实测每类材质变成 32 个网格，比不合批还差）。</p>
 *
 * <p>没有到达就永远不 flush 也是安全的：`strip`（剥程序化几何）只在该文件
 * 加载成功时执行，所以「一个都没到」等价于「全都没换模」，画面是程序化兜底。</p>
 */
export const SWAP_FLUSH_QUIET_MS = 1200;

/** 按文件把整批待换模清单打完（low 档由调用方决定要不要调），跨文件合并成一批。 */
export function mountSwapBatch(batch: SwapBatch, parent: THREE.Object3D): void {
  if (batch.size === 0) {
    return;
  }
  const pool = createMergePool(parent);
  let pending = batch.size;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const flush = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    flushMergePool(pool);
  };
  const settle = () => {
    if (--pending === 0) {
      flush();
      return;
    }
    if (timer !== null) {
      clearTimeout(timer);
    }
    timer = setTimeout(() => {
      timer = null;
      /* 还有文件没回来：先合并已到的（它们的程序化几何已被剥掉，必须上屏），
         后到的各自独立挂——一定可见，只是多几次 draw call。 */
      flushMergePool(pool);
    }, SWAP_FLUSH_QUIET_MS);
  };
  for (const [file, entries] of batch) {
    loadModelBatch(`${MODEL_BASE}/${file}`, entries, parent, undefined, 0, pool, settle);
  }
}
