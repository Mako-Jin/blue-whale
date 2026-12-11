import * as THREE from 'three';
import { scaleTexPixels, textTextureScale } from './texture-quality';

/* ---- 噪声工具（自 whale-showcase util.ts 内联，whale-world 无共享 util 模块） ---- */
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0 || 1e-6));
  return t * t * (3 - 2 * t);
}
function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}
function vnoise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  const lerp = (p: number, q: number, t: number) => p + (q - p) * t;
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
function fbm(x: number, y: number, octaves = 4): number {
  let amp = 0.5;
  let freq = 1;
  let sum = 0;
  let norm = 0;
  for (let i = 0; i < octaves; i += 1) {
    sum += vnoise(x * freq, y * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
}

/**
 * 程序化贴图。
 *
 * <p>只有一类东西值得上贴图：**白墙**。它面积最大、最平、最容易被照成一张纸。
 * 纯色 `MeshStandardMaterial` 在这套 IBL + ACES 管线下，一整面 7×5m 的墙就是
 * 一块发光板——不管把 roughness 调到 0.96 还是 0.99，它都没有一个像素的变化。</p>
 *
 * <p>为什么不用顶点色：墙面要的是 3~6cm 尺度的雨痕，靠细分网格写到这个精度，
 * 一栋房子就是几万顶点；而且 InstancedMesh 是九个实例共用同一份几何，
 * 顶点色只能"整栋一样脏"。贴图免费、分辨率高、还能给不同尺寸的墙面复用。</p>
 *
 * <p>为什么不用真实照片：这些资产是程序生成的，贴一张扫描的白墙会被 UV 拉伸
 * 成"墙纸"。这里的图只在 0.95 上下做 ±8% 的调制，<b>不承担颜色</b>——
 * 颜色仍然由 `baseColorFactor`（0xB6AE9C）给，图只负责"脏"。</p>
 */

/**
 * 贴图覆盖的世界尺寸（米）。必须与 `house.py` 里 `box_uv(scale=3.2)` 一致，
 * 否则同一张图在 GLB 墙与程序化院墙上会差一个尺度。
 */
export const PLASTER_METERS = 3.2;

const SIZE = 256;

/** 临时开关：把石面贴图换成 8×8 棋盘，用来验证 UV 是否真的被采样 */
const DEBUG_STONE_UV = false;

/**
 * 白墙：雨痕 + 霉斑 + 砂粒。
 *
 * <p>三层的尺度是分开的：霉斑 1~2m（墙面的"潮"是一块一块的）、雨痕宽 2~4cm
 * 长 0.5~1.5m（从檐口往下淋）、砂粒 3~5cm（抹灰的颗粒）。全部按米算，
 * 换墙的尺寸不会让颗粒跟着放大。</p>
 *
 * <p>这张图<b>可以平铺</b>：没有"墙根水渍"这种带上下方向的元素——一旦平铺，
 * 水渍会在墙上重复成一条条水平带。墙根的脏交给 `house.py` 的勒脚石带与
 * props 的门前踏石，那是几何，不是贴图。</p>
 *
 * <p>平铺用 `MirroredRepeatWrapping`：fbm 不是周期函数，直接 repeat 会在
 * 3.2m 网格上留一条看得见的接缝；镜像折返没有硬边，代价是对称感，
 * 而这个尺度上的对称没人会注意到。</p>
 */
export function plasterTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(SIZE, SIZE);
    for (let y = 0; y < SIZE; y += 1) {
      const v = y / SIZE;
      for (let x = 0; x < SIZE; x += 1) {
        const u = x / SIZE;

        // 1 UV = 3.2m = 512px，所以频率 f 对应尺度 3.2/f 米
        // 石灰不匀（1.5m）
        const blotch = fbm(u * 2.2 + 3.7, v * 2.2 - 1.3, 3) - 0.5;
        // 砂粒（6cm）
        const grain = fbm(u * 46 + 11.2, v * 46 + 6.4, 2) - 0.5;
        // 霉斑：低频 fbm 阈值化，只在约一成面积上出现
        const mold = smoothstep(0.6, 0.88, fbm(u * 4.4 + 9.1, v * 4.4 - 2.2, 4));

        // 雨痕分两种宽窄：
        //   细痕 2~5cm——雨水顺着墙面流下的水线，是"白墙"最典型的脏
        //   冲沟 8~18cm——檐口滴水常年冲出来的宽带
        // 再乘一个低频 cover：真实墙面上不是每一条竖线都有痕，是一段一段的，
        // 缺了这层掩码，整面墙就成了"竖条纹布"（第一版就是这个毛病）。
        const fineRaw = fbm(u * 86 + 21.5, v * 8.0 + 0.7, 3);
        const broadRaw = fbm(u * 24 + 5.3, v * 3.4 + 3.1, 3);
        const cover = smoothstep(0.4, 0.7, fbm(u * 9.0 + 40.2, v * 1.6 + 12.0, 3));
        const streak =
          cover * (smoothstep(0.58, 0.78, fineRaw) * 0.55 + smoothstep(0.66, 0.88, broadRaw));

        // 基准 0.97：整面墙暗 3%，肉眼几乎不可见，但脱掉了“发光板”感。
        // whale-world 版：宫墙面积大、光照比 showcase 强，痕/斑各收一档
        let lum = 0.97 + blotch * 0.07 + grain * 0.04;
        lum -= streak * 0.12;
        lum -= mold * 0.07;

        const dirt = streak * 0.7 + mold;
        const i = (y * SIZE + x) * 4;
        img.data[i] = Math.max(0, Math.min(255, lum * (1 - 0.05 * dirt) * 255));
        img.data[i + 1] = Math.max(0, Math.min(255, lum * (1 + 0.03 * mold) * 255));
        img.data[i + 2] = Math.max(0, Math.min(255, lum * (1 - 0.02 * dirt) * 255));
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  // 墙是大面积掠射角观察对象，不开各向异性过滤时远处会糊成一团脏
  tex.anisotropy = 4;
  tex.name = `plaster-weather-${PLASTER_METERS}m`;
  return tex;
}

let cachedPlaster: THREE.CanvasTexture | null = null;

/** 单例：九个实例、三变体、外加程序化院墙共用同一张图（省显存、省上传） */
export function sharedPlasterTexture(): THREE.CanvasTexture {
  if (!cachedPlaster) cachedPlaster = plasterTexture();
  return cachedPlaster;
}

/**
 * 把白墙贴图挂到材质上。幂等：重复调用不会重建。
 *
 * <p>顺手把 `envMapIntensity` 压到 0.7：白墙在掠射角会被天空贴图整片点亮，
 * 那是"瓷砖"的观感；真实的粉刷墙是漫反射为主，几乎不反射天光。</p>
 */
export function applyPlasterMap(mat: THREE.MeshStandardMaterial | THREE.Material): void {
  const std = mat as THREE.MeshStandardMaterial;
  if (!std.isMeshStandardMaterial || std.map) return;
  std.map = sharedPlasterTexture();
  std.envMapIntensity = 0.7;
  std.needsUpdate = true;
}

/** 材质名判定：GLB 里叫 `plaster` / `plasterBack`，程序化件里也是这两支 */
export const isPlaster = (name: string | undefined): boolean => !!name && /^plaster/i.test(name);

/**
 * 青石：颗粒 + 石斑 + 少量深色凹坑。
 *
 * <p>石板街在 S9 已经做了逐块的色差与 3cm 沉陷，但<b>一块 3.4m 的石板内部是纯色</b>——
 * 站在街上往下看，脚边这块石头没有任何细节，整条街读起来就是"刷了浅灰漆的水泥"。
 * 石材是粗磨面，颗粒 2~5cm，这个尺度在 5m 内一眼可见。</p>
 *
 * <p>幅度必须比白墙更克制：石板是画面下半部的大面积，一旦看起来"有噪点"，
 * 街道就从"石头铺的"变成"地毯"。所以只做 ±8% 的明暗，深色点也只在约 1% 面积上出现。</p>
 */
export function stoneTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(SIZE, SIZE);
    for (let y = 0; y < SIZE; y += 1) {
      const v = y / SIZE;
      for (let x = 0; x < SIZE; x += 1) {
        const u = x / SIZE;
        // fbm 的输出集中在 0.5 附近（std 约 0.1），直接乘小系数等于没有——
        // 第一版 ±0.08 铺到石板上只差 6 个灰阶，出图完全看不见。先乘 2 拉满幅度，
        // 再按需要收缩。
        const blotch = (fbm(u * 4.0 + 7.3, v * 4.0 + 2.9, 3) - 0.5) * 2;
        // 颗粒（4cm）：花岗岩/青石被凿过之后的麻点
        const grain = (fbm(u * 76 + 3.1, v * 76 + 8.8, 2) - 0.5) * 2;
        // 凹坑：高频噪声阈值化，出现率低、形状碎
        const pit = smoothstep(0.78, 0.92, fbm(u * 130 + 15.7, v * 130 + 4.2, 2));

        // 苔斑：石板缝周边常年潮。whale-world 版收敛：showcase 的 0.60~0.80/0.28
        // 在这里出图是「脏水泥」——蓝鲸城石面无逐块色差与沉陷掩护，斑块须更稀更淡
        const moss = smoothstep(0.66, 0.88, fbm(u * 7.0 + 31.5, v * 7.0 + 9.4, 4));
        // 凿痕：平行细密的手工凿纹，2~3cm 间距。频率比颗粒高、方向随机
        const chisel = smoothstep(0.56, 0.72, fbm(u * 170 + 2.2, v * 42 + 7.7, 2)) * 0.1;

        let lum = 0.98 + blotch * 0.13 + grain * 0.09;
        lum -= pit * 0.1;
        lum -= moss * 0.14 + chisel;
        if (DEBUG_STONE_UV) lum = (Math.floor(u * 8) + Math.floor(v * 8)) % 2 ? 0.95 : 0.35;

        const i = (y * SIZE + x) * 4;
        const c = Math.max(0, Math.min(255, lum * 255));
        img.data[i] = c;
        img.data[i + 1] = c * (1 + moss * 0.06);
        img.data[i + 2] = c * (0.995 - moss * 0.05); // 苔处偏绿：只压蓝，不动绿
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.name = `stone-grain-${PLASTER_METERS}m`;
  return tex;
}

let cachedStone: THREE.CanvasTexture | null = null;

export function sharedStoneTexture(): THREE.CanvasTexture {
  if (!cachedStone) cachedStone = stoneTexture();
  return cachedStone;
}

/** 石面贴图挂载。同样幂等。 */
export function applyStoneMap(mat: THREE.Material): void {
  const std = mat as THREE.MeshStandardMaterial;
  if (!std.isMeshStandardMaterial || std.map) return;
  std.map = sharedStoneTexture();
  std.envMapIntensity = 0.7;
  std.needsUpdate = true;
}

/* ------------------------------------------------------------------ 城墙砖石 */

/**
 * 砖石贴图覆盖的世界尺寸（米）。
 *
 * <p><b>必须是段长 8m 的整数分之一</b>：8 / 4 = 2，一个标准段正好铺两次，
 * 段与段之间贴图相位自然接上。改成 3m 或 5m 都会让每 8m 出现一次半块砖错位——
 * 本来想消除"格子感"，结果每段边界上多出一条错缝，等于给格子描了边。</p>
 */
export const BRICK_METERS = 4.0;

/** 每层砌石高 0.5m（4m / 8 层），恰好是 64px 的整数 —— 不做小数层高，否则最后一行会薄一截 */
const BRICK_COURSES = 8;
/** 每层 6 块（0.67m/块）。条石的尺度就是 0.6~1m，用 5 块时块头太胖、像混凝土砌块 */
const BRICK_PER_ROW = 6;
/** 灰缝宽（px）：2px ≈ 1.6cm。3px 时缝宽到 2.3cm，远看是一圈亮网格 */
const BRICK_GAP = 2;

/* hash2 复用文件头内联的版本 */

/**
 * 可平铺的 value noise。
 *
 * <p>`fbm()` 不可平铺：u=0 与 u=1 取到不同的值，贴图平铺时接缝上会跳一条硬边。
 * 这里把格点索引对 `period` 取模，于是 u=1 与 u=0 落在同一批格点上，
 * 数学上严格无缝。代价是只能出"周期图案"——对石墙这种没有强特征的表面正合适。</p>
 */
function pnoise(u: number, v: number, period: number, periodV = period): number {
  const fx = u * period;
  const fy = v * periodV;
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const tx = fx - ix;
  const ty = fy - iy;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const p = (x: number, y: number) =>
    hash2(((x % period) + period) % period, ((y % periodV) + periodV) % periodV);
  const a = p(ix, iy);
  const b = p(ix + 1, iy);
  const c = p(ix, iy + 1);
  const d = p(ix + 1, iy + 1);
  return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
}

/** 三倍频可平铺 fbm，输出 0..1 */
function pfbm(u: number, v: number, period: number): number {
  return (
    pnoise(u, v, period) * 0.5 + pnoise(u, v, period * 2) * 0.32 + pnoise(u, v, period * 4) * 0.18
  );
}

/** 临时开关：把砖纹换成"一块=一格"的棋盘，用来核对 UV 尺度（0.5m 层 × 0.67m 块） */
const DEBUG_BRICK_UV = false;

/**
 * 城墙：层砌条石。
 *
 * <p>第一版画成了"亮块 + 深缝 + 每块一个色"，出图是<b>马赛克瓷砖</b>——
 * 问题不在缝，在块：色差 0.86~1.12 让每块都自成一格，眼晴读到的是"格子"，
 * 而城墙最不该有的就是格子感。</p>
 *
 * <p>真实条石墙的三个特征：<b>石头颜色几乎一样</b>（同一采石场）、<b>缝是细的暗线</b>
 * （不是亮网格）、<b>脏是连续的</b>（雨痕、水渍横跨几十块石头）。所以这一版：
 * 块色差收到 10%、缝压到 0.6、再叠一层 1.5m 尺度的可平铺斑驳把相邻块"连"起来。</p>
 */
export function brickTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(SIZE, SIZE);
    const ch = SIZE / BRICK_COURSES; // 64
    const bw = SIZE / BRICK_PER_ROW; // 85.3
    const gap = BRICK_GAP;

    for (let y = 0; y < SIZE; y += 1) {
      const row = Math.floor(y / ch);
      const sy = y - row * ch;
      // 奇偶层错半块：砌筑最基本的做法，也是"一眼看出不是瓷砖"的关键
      const shift = (row % 2) * bw * 0.5;
      const v = y / SIZE;
      for (let x = 0; x < SIZE; x += 1) {
        const wrapped = (x + shift) % SIZE;
        let col = Math.floor(wrapped / bw);
        const sx = wrapped - col * bw;
        col %= BRICK_PER_ROW;
        const u = x / SIZE;

        const h = hash2(col, row);
        const h2 = hash2(col + 17, row + 5);
        // 块本体：只 ±6% 的明度差（26% 是马赛克、10% 仍像砌块，6% 才读成"同一批石头"）
        let lum = 0.965 + h * 0.06;
        // 层间差比块间差更"远视"：0.5m 的层理在 40m 外仍可读
        lum *= 0.985 + hash2(0, row) * 0.03;
        // 块内部的斜向渐变（石头表面不是平的）
        lum *= 1 + (sx / bw - 0.5) * 0.035;

        // 灰缝：细、暗，但只在近处成立。0.58 时缝是清晰的网格，30m 外整面墙
        // 变成"瓷砖"；0.80 后它退化成一圈灰雾，只剩层理与块差
        const edge = Math.min(sx, bw - sx, sy, ch - sy);
        if (edge < gap) lum = 0.8 + h2 * 0.05;
        else if (edge < gap + 1) lum *= 0.94;

        // 连续的脏：1.5m 斑驳 + 0.2m 麻点，把相邻石块"连"成一片
        const patina = (pfbm(u, v, 3) - 0.5) * 0.11 + (pfbm(u, v, 24) - 0.5) * 0.05;
        lum *= 1 + patina;

        // 雨痕：竖向拉长的暗条（u 方向 6 个周期 = 0.67m 一条，v 方向 1 个周期，
        // 所以是"竖条"而不是"斑点"；两个方向都用整数周期，平铺仍然无缝）
        const streak = smoothstep(0.6, 0.84, pnoise(u, v, 6, 1));
        if (edge >= gap) lum *= 1 - streak * 0.11;

        const i = (y * SIZE + x) * 4;
        const c = Math.max(0, Math.min(255, lum * 255));
        let r = c;
        let g = c;
        let bl = c;
        if (DEBUG_BRICK_UV) {
          // 每个"块"一格：正方块 255 / 错缝块 90。8m 段应出现 12 列 × 9 行
          const on = (col + row) % 2 === 0;
          r = on ? 250 : 90;
          g = on ? 250 : 90;
          bl = on ? 250 : 90;
        } else {
          // 冷暖：只在非缝区微调，缝是灰浆、永远中性
          const warm = edge < gap ? 0 : (h2 - 0.5) * 0.035;
          r = Math.max(0, Math.min(255, c * (1 + warm)));
          g = Math.max(0, Math.min(255, c * (1 + warm * 0.3)));
          bl = Math.max(0, Math.min(255, c * (1 - warm * 0.6)));
        }
        img.data[i] = r;
        img.data[i + 1] = g;
        img.data[i + 2] = bl;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.name = `brick-${BRICK_METERS}m`;
  return tex;
}

let sharedBrick: THREE.CanvasTexture | null = null;
const sharedBrickTexture = (): THREE.CanvasTexture => (sharedBrick ??= brickTexture());

/** 给城墙材质挂砖石贴图。UV 由 `wall.py::box_uv(scale=4.0)` 按米算好 */
export function applyBrickMap(mat: THREE.MeshStandardMaterial): void {
  if (!mat.isMeshStandardMaterial || mat.map) return;
  mat.map = sharedBrickTexture();
  // 顶面朝上反射的是整片天顶色：showcase 0.95 时墙顶只是微蓝，蓝鲸城天顶
  // 饱和度高得多（0x2f6fb0 直灌 IBL），0.95 的城台顶面直接变成“蓝色噪面”。
  // 压到 0.65：侧面砖缝对比仍在，朝上面不再泛蓝。
  mat.envMapIntensity = 0.65;
  mat.needsUpdate = true;
}

/**
 * 全场景材质收尾：按材质名做统一的物理参数修正。
 *
 * <p>只做一件事——<b>压低瓦面的环境反射</b>。站在街上抬头看檐口时，瓦面几乎全部
 * 处在掠射角，菲涅尔项把整片暖天光反射回来，屋面白得像镀了锌。这不是贴图问题，
 * 也不是光照太强：把 roughness 从 0.58 抬到 0.75 只会让它变灰、垄形反而糊掉，
 * 而真实的青瓦本来就是哑光、几乎不反射天空。所以只压 `envMapIntensity`。</p>
 *
 * <p>扫全场景而不是逐个装配点处理：牌坊（整件 Object3D）、民居（InstancedMesh）、
 * 巷门/院墙（程序化合并件）三条路都会带瓦，漏掉任何一条都会在画面上露出一块
 * "镀锌"的瓦。</p>
 */
export function tuneSurfaces(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const raw of mats) {
      const std = raw as THREE.MeshStandardMaterial;
      if (!std.isMeshStandardMaterial || !/tile/i.test(std.name ?? '')) continue;
      std.envMapIntensity = 0.5;
    }
  });
}

/** 匾额贴图的**设计坐标**（绘制代码一律按它写，实际像素按贴图档位缩） */
export const PLAQUE_DESIGN = { w: 512, h: 200 } as const;

/**
 * 把一块漆地金字匾画到指定的 2D 上下文（设计坐标 PLAQUE_DESIGN，按 `scale` 缩放）。
 *
 * <p>抽出这一层是因为 P5.3 第廿一片的**殿匾图集**要在一张大 canvas 的某个分区里
 * 画同样的匾。若图集另写一份绘制代码，字号/描边/渐变任何一处改了都会漂移，
 * 而"图集里的匾"和"单张匾"看起来不一样是极难在截图里定位的缺陷。两条路径
 * 共用本函数，图集只换 ctx 与平移量，绘制逐位一致。</p>
 *
 * @param ctx 目标 2D 上下文（单张匾是新 canvas，图集是大 canvas）
 * @param text 题字
 * @param ox 分区左上角 x（设计坐标）
 * @param oy 分区左上角 y（设计坐标）
 * @param sx 横向像素/设计像素（单张匾 = w/512）
 * @param sy 纵向像素/设计像素（单张匾 = h/200；与 sx 可能差一个舍入，故分开传）
 */
export function paintPlaqueInto(
  ctx: CanvasRenderingContext2D,
  text: string,
  ox: number,
  oy: number,
  sx: number,
  sy: number,
  bg = '#221a15',
  fg = '#d8b45a',
): void {
  /* 用 setTransform 而非 save/translate/scale/restore：既有单测的 canvas stub
     只实现了 setTransform（node 无真画布），图集与单张两条路径都必须能在它上跑。
     e/f 是像素平移，ox/oy 传的正是分区左上角像素，缩放后 coords 仍按设计坐标写。 */
  ctx.setTransform(sx, 0, 0, sy, ox, oy);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, PLAQUE_DESIGN.w, PLAQUE_DESIGN.h);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, 488, 176);
  ctx.fillStyle = fg;
  ctx.font = 'bold 96px "Songti SC", "STSong", "SimSun", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 106);
}

/* ==========================================================================
 * 匾额贴图懒建（P5.3 第九片；第十片把城门匾也接进同一本账）
 *
 * 为什么要懒：全城 32 块匾各一张 512×200（含 mip 533KB），合计 17.07MB，
 * 是 `static-palace` 归属 16.67MB 的全部来源、也是整场单一归属里最大的一笔。
 * 而匾额只有 5.4×2.1 米，FOV 52° 下屏幕高度约 `2324/d` 像素：
 * 90 米外只有 26px、60 米外 39px —— **那个距离上字根本看不清**，
 * 花 512px 去画它纯属浪费。懒建就是"看不清时先给占位，走近再画"。
 *
 * 为什么发占位而不是留空 map：`MeshBasicMaterial` 的 map 从无到有会改变
 * program 的 cacheKey，触发 shader 重编译（首次靠近会明显卡一下）。占位
 * 纹理让 map 始终存在，升级时只是换一张图，代价仅一次上传。
 *
 * 占位图不是纯色：8×4 里涂一条暗金横带，把"深底 + 金字"的平均亮度近似出来，
 * 远景（60 米外）整城匾额的平均色因此与真图接近，升级那一下不容易被看出来。
 * ========================================================================== */

/** 懒建时占位图的近似色（与 {@link paintPlaqueTexture} 的底色/字色同源） */
const PLAQUE_PLACEHOLDER = { w: 8, h: 4 } as const;

/**
 * 匾额的两条绘制链。
 *
 * <p>`plaque` 是本模块的漆地金字匾（外城路牌 / 宫门匾 / 外城装饰，10 余处共用）；
 * `gate` 是 `plaque.ts` 那条城门楼金字面片（4 座外城门各一块，金漆 + alphaTest 镂空）。</p>
 *
 * <p>两条链的参数与占位图都不一样，但**懒建的账必须是一本**：分开记会让 `total`
 * 取决于看哪本账，e2e 的「账要平」立刻失效。</p>
 */
export type PlaqueKind = 'plaque' | 'gate';

/**
 * 一张待画的匾：材质里挂的是占位图，真图等玩家走近再画。
 *
 * <p>存的是**绘制闭包**而不是绘制参数：两条链的入参完全不同（漆匾是文字+两色，
 * 城门匾是文字+尺寸+字高+渐变），驱动不该也不需要知道区别。</p>
 */
export interface PlaquePending {
  kind: PlaqueKind;
  /** 题字，只用于诊断与日志（占位失主时能报出是哪块匾） */
  text: string;
  /** 真图绘制闭包 */
  paint: () => THREE.CanvasTexture;
}

/** 占位纹理 → 待画信息。懒建关着时这张表恒空 */
const plaquePending = new Map<THREE.Texture, PlaquePending>();
let plaqueLazy = false;

/** 古韵匾额两色（漆地 / 金字）：主题包与绘制默认值共用这一份，避免两处漂移 */
export const PLAQUE_CLASSIC_COLORS: { readonly bg: string; readonly fg: string } = {
  bg: '#221a15',
  fg: '#d8b45a',
};

/** 已画好的单张匾贴图登记表（换纪重绘用，见 {@link reskinLivePlaques}） */
interface LivePlaque {
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  text: string;
}

const livePlaques: LivePlaque[] = [];

/** 懒建是否开启（各绘制链在建城前查一次，决定发占位还是直接画） */
export function plaqueLazyEnabled(): boolean {
  return plaqueLazy;
}

/**
 * 登记一张待画匾并原样返回占位纹理。
 *
 * <p>收口在这里而不是让各链自己写表：登记表是模块级单例，写入方一多就容易
 * 各写各的键；而驱动只认 `material.map` 这个键，一旦某条链把键写成"画布"，
 * 那块匾就永远停在占位图（`unmatched` 会报警，但能不出错就别出错）。</p>
 */
export function registerPendingPlaque<T extends THREE.Texture>(tex: T, info: PlaquePending): T {
  plaquePending.set(tex, info);
  return tex;
}

/**
 * 开/关匾额懒建。
 *
 * <p>必须在**建城之前**调，只影响之后 `plaqueTexture()` 返回什么：开着发占位，
 * 关着照旧直接画。`?plaque=all` 走的就是关（截图对照 / 既有 e2e 要确定性画面）。</p>
 */
export function setPlaqueLazy(on: boolean): void {
  plaqueLazy = on;
}

/**
 * 清空待画登记表。
 *
 * <p>登记表是模块级单例，一局跑完（或单测换用例、热重建）不清就是旧账：
 * 上一局的占位纹理留在表里，下一局的驱动会读到错位的 total。运行时只有一局
 * 建一次城，所以只有测试与重建需要它。</p>
 */
export function resetPlaques(): void {
  plaquePending.clear();
  livePlaques.length = 0;
}

/** 待画清单。懒建驱动按 `mesh.material.map` 反查它 —— 纹理对象本身就是索引 */
export function pendingPlaques(): ReadonlyMap<THREE.Texture, PlaquePending> {
  return plaquePending;
}

/**
 * 取走一块待画匾（取走即从清单移除，防重复画）。
 *
 * <p>驱动升级时用它而不是先 `get` 再 `delete`：登记表是模块级单例，读写必须
 * 收口在同一处，两条驱动（或多开一局）才不会互相踩。</p>
 */
export function takePlaque(tex: THREE.Texture): PlaquePending | undefined {
  const info = plaquePending.get(tex);
  if (info) plaquePending.delete(tex);
  return info;
}

/**
 * 按主题两色重绘所有已画的单张匾（路牌 / 坊门匾 / 外城装饰）。
 *
 * <p>为什么不重画成新纹理：匾材质与 UV 都已经指向这张图，换一张要改材质并触发
 * 采样器重建；就地重绘同一张 canvas 再置 `needsUpdate`，下一次绘制即生效，
 * 与"静态合批共用材质"的换色口径一致。</p>
 *
 * @returns 重绘张数（诊断用；0 表示城里没有单张匾）
 */
export function reskinLivePlaques(bg: string, fg: string): number {
  let painted = 0;
  for (const plaque of livePlaques) {
    const ctx = plaque.canvas.getContext('2d');
    if (!ctx) continue;
    paintPlaqueInto(
      ctx,
      plaque.text,
      0,
      0,
      plaque.canvas.width / PLAQUE_DESIGN.w,
      plaque.canvas.height / PLAQUE_DESIGN.h,
      bg,
      fg,
    );
    plaque.texture.needsUpdate = true;
    painted += 1;
  }
  return painted;
}

/**
 * 还没画的懒建匾：把待画闭包换成主题两色，走近升级时就是新纪的配色。
 *
 * <p>城门匾（`kind === 'gate'`）不走本函数：它的闭包不带颜色参数，画的那一刻读
 * `plaque.ts` 的当前漆色（`setGatePlaqueInk`），换纪后走近自然就是新纪的匾；
 * 已经画出来的城门匾由 `setGatePlaqueInk` 就地重绘。</p>
 */
export function reskinPendingPlaques(bg: string, fg: string): void {
  for (const [tex, info] of plaquePending) {
    if (info.kind !== 'plaque') continue;
    plaquePending.set(tex, {
      kind: 'plaque',
      text: info.text,
      paint: () => paintPlaqueTexture(info.text, bg, fg),
    });
  }
}

/**
 * 生成匾额贴图（自 city.ts 抽出）。
 *
 * <p>黑底金字 + 一圈描边，设计尺寸 {@link PLAQUE_DESIGN}；文字由调用方传入，
 * 换语言时重新生成即可，不烘进 GLB。</p>
 *
 * <p>这张贴图是全城复用最广的一张（外城路牌、宫门匾、外城装饰共十余处），
 * 所以它是"贴图档位"第一个该接的地方：低画质档按 0.75 出图（带字面板保底），
 * 绘制坐标一个不用改——开头 `setTransform` 把整幅画缩下去即可。</p>
 */
export function plaqueTexture(
  text: string,
  bg = PLAQUE_CLASSIC_COLORS.bg,
  fg = PLAQUE_CLASSIC_COLORS.fg,
): THREE.CanvasTexture {
  if (plaqueLazy) {
    const tex = new THREE.CanvasTexture(plaquePlaceholderCanvas(bg, fg));
    tex.colorSpace = THREE.SRGBColorSpace;
    // 真图闭包带着此刻的贴图档位：低画质档升级时按 0.75 出图，与直接画逐位一致
    return registerPendingPlaque(tex, {
      kind: 'plaque',
      text,
      paint: () => paintPlaqueTexture(text, bg, fg),
    });
  }
  return paintPlaqueTexture(text, bg, fg);
}

/** 8×4 占位：深底 + 中间两条暗金横带，近似真匾的平均亮度 */
function plaquePlaceholderCanvas(bg: string, fg: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = PLAQUE_PLACEHOLDER.w;
  c.height = PLAQUE_PLACEHOLDER.h;
  const ctx = c.getContext('2d');
  if (!ctx) return c; // 拿不到上下文就只能给纯透明占位，不至于抛错
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, PLAQUE_PLACEHOLDER.w, PLAQUE_PLACEHOLDER.h);
  // 字色压到三成亮度再混进去：真匾的金字只占画面一小部分，直接铺满会过亮
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = fg;
  ctx.fillRect(0, 1, PLAQUE_PLACEHOLDER.w, 2);
  return c;
}

/**
 * 画一张真匾（设计尺寸 × 当前贴图档位）。
 *
 * <p>懒建驱动在玩家走近时调它，把结果换到材质的 `map` 上；`plaqueTexture()`
 * 在懒建关着时也走这里。绘制坐标全按 {@link PLAQUE_DESIGN} 写，开头
 * `setTransform` 把整幅画缩到实际像素。</p>
 */
export function paintPlaqueTexture(
  text: string,
  bg = PLAQUE_CLASSIC_COLORS.bg,
  fg = PLAQUE_CLASSIC_COLORS.fg,
): THREE.CanvasTexture {
  const { w, h } = scaleTexPixels(PLAQUE_DESIGN.w, PLAQUE_DESIGN.h, textTextureScale());
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) {
    throw new Error('plaqueTexture: 无法获取 2D 画布上下文');
  }
  paintPlaqueInto(ctx, text, 0, 0, w / PLAQUE_DESIGN.w, h / PLAQUE_DESIGN.h, bg, fg);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  // 登记进换纪重绘表：换纪时就地重画这张 canvas，材质与 UV 都不用动
  livePlaques.push({ canvas: c, texture: tex, text });
  return tex;
}
