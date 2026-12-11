import * as THREE from 'three';
import { plaqueLazyEnabled, registerPendingPlaque } from './textures';

/**
 * 城门楼匾额（自 whale-showcase 的 plaque.ts 移植，视觉合并批4）。
 *
 * <p>字是**平面上的信息**，就该由贴图承载：字体轮廓做成几何（每字几十个顶点）
 * 在几十米外的城楼上只占几十个像素，纯粹浪费。做法是漆地 box + 悬出 4mm 的
 * 透明面片，canvas 用系统楷体画字。</p>
 *
 * <p>金色走**金属材质**而不是把金色画死在贴图里：黄昏的低角度阳光扫过时笔画
 * 有真实高光，夜里檐灯点出暖斑——这是"描金"与"金漆印刷"的区别。</p>
 *
 * <p>与 showcase 版的差别：那边城楼匾面朝 ±X（楼沿 Z 向排布），蓝鲸城四个门楼
 * 的立面都在本地 ±Z，所以这里的方向常量按 ±Z 出图，题字由调用方按门名传入
 * （南薰/望江/朝陽/鯨津）。</p>
 */

/** 漆地厚度（米） */
export const BOARD_D = 0.14;
/** 面片比地子面出头多少：贴死了会 z-fight，出多了侧看是悬空的 */
export const SIGN_PROUD = 0.004;

/**
 * 贴图分辨率（px/m）。
 *
 * <p>取值不是"越高越清楚"，而是**按玩家真能看到的屏幕密度定**，因为这是全城资产的大头：
 * 匾面 4.2×1.15 米，440 px/m 时一张是 1804×471 = 4.32MB（含 mip），五座城门 21.6MB。</p>
 *
 * <p>实测与推导（2026-12-08，P5.3 第二片）：</p>
 * <ul>
 *   <li>城门匾额挂在 18.6 米高，玩家最近只能站在门洞下抬头，视线距约 17.5 米；</li>
 *   <li>城市相机竖直 FOV 34°、视口 900px 高 → 该距离屏幕密度 ≈ **83 px/m**，
 *       DPR=2 的屏上是 166 px/m（12 米机位同样实测：匾面 4.2 米占 507px ≈ 121 px/m）；</li>
 *   <li>取 180 px/m：约等于"视网膜屏下、最近机位"的 1.1 倍，DPR=1 时是 2.2 倍。</li>
 * </ul>
 *
 * <p>原来的 440 是 2.6–5.3 倍过采样——多出来的像素玩家永远看不到，只占显存。
 * 改小后单张 736×192 ≈ 0.72MB（-83%），视觉由 `world-plaque-shot.mjs` 前后实拍比对。</p>
 */
export const PLAQUE_PX_PER_M = 180;

/** 匾额画布像素尺寸：贴图、材质、`__bwwBudget` 与单测共用同一份算法 */
export function plaqueCanvasSize(
  signW: number,
  signH: number,
  pxPerM = PLAQUE_PX_PER_M,
): { w: number; h: number } {
  return {
    w: Math.max(1, Math.round(signW * pxPerM)),
    h: Math.max(1, Math.round(signH * pxPerM)),
  };
}

/**
 * 城门金字匾的漆色（描金渐变 + 边框 + 描边 + 落影 + 自发光）。
 *
 * <p>古韵是暖金，霓虹纪换青——字的结构不变，只是"招牌发光"的语言变了。
 * 三色渐变不是随便调色：檐下受光上亮下沉，纯色金反而像塑料。</p>
 */
export interface GatePlaqueInk {
  /** 描金边框（半透明细线） */
  border: string;
  /** 字面渐变：上 / 中 / 下 */
  grad: [string, string, string];
  /** 笔画外的深色描边：把字从渐变里托出来 */
  outline: string;
  /** 落影：字凸出漆面几毫米，光从上来时下缘有影 */
  shadow: string;
  /** 材质自发光色（夜里字上那层光，乘同一张贴图的 alpha） */
  emissive: number;
}

/** 古韵城门匾漆色：与接入主题前的硬编码逐位一致 */
export const GATE_PLAQUE_CLASSIC: GatePlaqueInk = {
  border: 'rgba(216,181,102,0.62)',
  grad: ['#fae7ae', '#ecc97c', '#d1a752'],
  outline: 'rgba(43,31,25,0.75)',
  shadow: 'rgba(0,0,0,0.45)',
  emissive: 0xffcf8a,
};

/**
 * 当前生效的城门匾漆色。
 *
 * <p>懒建登记的是闭包，画的那一刻才调 {@link paintGoldPlaqueTexture}，闭包里不带颜色；
 * 读的正是这里——于是"先换纪、再走近城门"画出来的仍是新纪的匾，不会退回金色。</p>
 */
let gateInk: GatePlaqueInk = GATE_PLAQUE_CLASSIC;

/** 已画的城门匾（换纪时就地重绘同一张 canvas） */
interface LiveGatePlaque {
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  text: string;
  signW: number;
  signH: number;
  charH: number;
  pxPerM: number;
  dim: number;
}

const liveGatePlaques: LiveGatePlaque[] = [];

/** 已建的城门匾材质（换纪改自发光色） */
const liveSignMaterials: THREE.MeshStandardMaterial[] = [];

/**
 * 金字漆匾贴图：描金边框 + 金漆渐变楷体题字。
 *
 * <p>字距 = 字高 × 1.185（净距 0.185 字高）。showcase 在牌坊上实测的比例，
 * "匾额的字距要松"——按比例走，任意尺寸都不破这条惯例。</p>
 *
 * <p>这是**直接画**的那一半。对外入口是 {@link drawGoldPlaqueTexture}：懒建开着
 * 时它先发占位图，等玩家走到 60 米内再由 `plaque-lazy` 回调本函数补真图。</p>
 *
 * <p>画好的 canvas 会登记进 {@link setGatePlaqueInk} 的重绘表：换纪时就地重画同一张图，
 * 材质与 UV 都不用动（与漆地匾 `reskinLivePlaques` 同一口径）。</p>
 *
 * @param pxPerM 像素密度（默认 {@link PLAQUE_PX_PER_M}）；占位图用同一套绘制代码
 *   只降密度出图，见 {@link GATE_PREVIEW_PX_PER_M}
 * @param dim 字的整体不透明度（默认 1）。占位图要压到 0.6：12px 的字一笔一像素，
 *   笔画连成实心块，等比缩小后比真图（细笔画）明显更亮；压暗后平均亮度才对得上
 * @param ink 漆色（默认取当前生效主题；懒建闭包不带颜色参数，画的那一刻才读）
 */
export function paintGoldPlaqueTexture(
  text: string,
  signW: number,
  signH: number,
  charH: number,
  pxPerM = PLAQUE_PX_PER_M,
  dim = 1,
  ink: GatePlaqueInk = gateInk,
): THREE.CanvasTexture {
  const { w, h } = plaqueCanvasSize(signW, signH, pxPerM);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    paintGoldInto(ctx, text, w, h, signH, charH, dim, ink);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.name = `plaque-gold-${text}`;
  liveGatePlaques.push({ canvas, texture: tex, text, signW, signH, charH, pxPerM, dim });
  return tex;
}

/**
 * 把一块城门匾画进画布：真图、占位图与换纪重绘共用这一份。
 *
 * @param w 画布宽（px）
 * @param h 画布高（px）
 * @param signH 匾面高（米）：像素/米由它与 h 推出来
 * @param charH 字高（米）
 * @param dim 字的整体不透明度
 * @param ink 漆色
 */
function paintGoldInto(
  ctx: CanvasRenderingContext2D,
  text: string,
  w: number,
  h: number,
  signH: number,
  charH: number,
  dim: number,
  ink: GatePlaqueInk,
): void {
  const m = h / signH; // 像素/米
  const size = Math.round(charH * m); // 字要占半块匾，"字大匾小"才压得住
  ctx.font = `${size}px "KaiTi","STKaiti","楷体","FangSong","SimSun",serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // 沿匾横向均布，中心间距 = 字高 × 1.185
  const cxm = [...text].map((_, i) => (i - (text.length - 1) / 2) * charH * 1.185);

  // 描金边框：漆地四周一道细金线。没有它深漆地就是一块"黑板"；
  // 太粗会变镜框。
  //
  // 宽度按米算（不设绝对像素下限）：这里原来是 `Math.max(3, 0.006*m)`，3px 的
  // 绝对下限在 440 px/m 的画布上等于 6.8mm，缩到屏幕上不足 1 像素——**边框其实
  // 一直被采样吞着，玩家没看见过**。降到 180 px/m 后同一个 3px 变成了 16.7mm，
  // 突然显形且比设计粗 2.8 倍。改成 9mm 并按分辨率换算：最近机位约 1.1 屏幕像素，
  // 是一道"线"而不是"框"，也不会再随贴图分辨率漂移。
  ctx.strokeStyle = ink.border;
  ctx.lineWidth = Math.max(1, Math.round(0.009 * m));
  const inset = Math.round(0.055 * m);
  ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);

  // 金漆渐变：上亮下沉。真描金的字在檐下看顶部受光多，纯色金反而像塑料
  const gold = ctx.createLinearGradient(0, h / 2 - size / 2, 0, h / 2 + size / 2);
  gold.addColorStop(0, ink.grad[0]);
  gold.addColorStop(0.55, ink.grad[1]);
  gold.addColorStop(1, ink.grad[2]);

  for (const [i, x] of cxm.entries()) {
    const ch = text[i];
    const px = w / 2 + x * m;
    const py = h / 2;
    // 落影：字凸出漆面几毫米，光从上来时下缘有影——没有这层，字像印上去的
    ctx.fillStyle = ink.shadow;
    ctx.fillText(ch, px + size * 0.02, py + size * 0.035);
    // 深色描边与地子同色系：把笔画从渐变里"托"出来
    ctx.strokeStyle = ink.outline;
    ctx.lineWidth = Math.max(2, size * 0.012);
    ctx.strokeText(ch, px, py);
    // 占位图压暗：眼睛读的是平均亮度，12px 的实心笔画必须比细笔画暗才等价
    ctx.globalAlpha = dim;
    ctx.fillStyle = gold;
    ctx.fillText(ch, px, py);
    ctx.globalAlpha = 1;
  }
}

/**
 * 切换城门匾漆色（换纪用）。
 *
 * <p>已画的就地重绘同一张 canvas（材质与 UV 不动），已建材质换自发光色，
 * 待画的懒建闭包下次绘制自动读新漆色。</p>
 *
 * @param ink 漆色
 * @returns 重绘张数（诊断用；0 表示城里还没画过城门匾）
 */
export function setGatePlaqueInk(ink: GatePlaqueInk): number {
  gateInk = ink;
  for (const mat of liveSignMaterials) {
    mat.emissive.setHex(ink.emissive);
  }
  let painted = 0;
  for (const plaque of liveGatePlaques) {
    const ctx = plaque.canvas.getContext('2d');
    if (!ctx) continue;
    // 旧笔画要先擦掉：粘上重绘会在边缘留下上一层颜色的描边
    ctx.clearRect(0, 0, plaque.canvas.width, plaque.canvas.height);
    paintGoldInto(
      ctx,
      plaque.text,
      plaque.canvas.width,
      plaque.canvas.height,
      plaque.signH,
      plaque.charH,
      plaque.dim,
      ink,
    );
    plaque.texture.needsUpdate = true;
    painted += 1;
  }
  return painted;
}

/* ==========================================================================
 * 城门匾懒建（P5.3 第十片）
 *
 * 第九片把 `textures.ts` 的漆地金字匾接进了懒建，但**城门匾是另一条绘制链**：
 * `drawGoldPlaqueTexture` 出的是透明底 + 描金字的 alphaTest 面片，五座城门楼
 * （南薰/望江/朝陽/鯨津 各一块，两面共用一张贴图）合计 5 × 0.72MB = 3.6MB。
 * 它同样是"看不清时白画"：匾面 4.2×1.15 米挂在 18.6 米高，60 米外屏幕高度只有
 * 28px，字笔画彻底糊成一团。
 *
 * 占位图的做法与漆匾那边**不一样**：不调一组"平均色带"，而是**同一套绘制代码
 * 按 16 px/m 重画一遍**。原因是实拍——第一版用"字行色带"近似平均亮度，88 米外
 * 占位是一块实心棕色横板，真图是暗底上三个金字，放大 8 倍一眼看穿（而像素 RMSE
 * 只差 6.4%："平均对得上"和"结构对得上"不是一件事）。"按屏幕密度重画"则与真图
 * 同构：贴图 66×17 正好对上屏幕上的 61×16，字还是那几个字，只是更糊。
 *
 * 顺带解决两件事：① 不用再猜"字墨覆盖率"，也就不会因为字形/字距改动而失准；
 * ② 占位图自带 alphaTest 需要的透明底，不会像色带那样被 alpha 语义左右。
 * 代价只有一次 66×17 的 fillText（微秒级），上传 4.5KB。
 * ========================================================================== */

/**
 * 占位图的像素密度（px/m）。
 *
 * <p>取 16 的依据：60 米升级阈值处的屏幕密度 ≈ 1308px 焦距 / 60 米 ≈ 22 px/m，
 * 88 米处 ≈ 15 px/m。取 16 让占位在"最远还能看清匾"的那段距离上恰好一比一，
 * 更远只是被缩小采样（模糊但不失真），更近就已经换真图了。</p>
 */
export const GATE_PREVIEW_PX_PER_M = 16;

/**
 * 占位图字的压暗系数（0.6）。
 *
 * <p>12 px 的字一笔就是一像素，"描边 + 渐变"在这个尺寸上连成实心块，按原亮度
 * 出图比真图（细笔画 + 大面积留空）明显更亮。压到 0.6 后 88 米处占位与真图的
 * 匾额局部（40×20 像素）RMSE 从 8.6% 降到 5.5%。剩下的 5.5% 是"笔画粗细"的
 * 下限差，不是"有没有字"：占位图上三个金字仍然读得出来，这正是远景观感要的。</p>
 */
export const GATE_PREVIEW_DIM = 0.6;

/**
 * 城门楼匾额贴图入口（懒建感知）。
 *
 * <p>懒建开着（默认）时发占位图并登记真图闭包，玩家走近 60 米由 `plaque-lazy`
 * 换上真图；`?plaque=all` 关掉懒建后本函数与以前逐位一致（直接画）。</p>
 *
 * <p>登记的是**闭包**，闭包里不带漆色——画的那一刻才读当前漆色（{@link setGatePlaqueInk}），
 * 于是"先换纪、再走近"不会画回金色；驱动也不必知道城门匾有几个绘制参数。</p>
 */
export function drawGoldPlaqueTexture(
  text: string,
  signW: number,
  signH: number,
  charH: number,
): THREE.CanvasTexture {
  if (!plaqueLazyEnabled()) {
    return paintGoldPlaqueTexture(text, signW, signH, charH);
  }
  const preview = paintGoldPlaqueTexture(
    text,
    signW,
    signH,
    charH,
    GATE_PREVIEW_PX_PER_M,
    GATE_PREVIEW_DIM,
  );
  preview.name = `plaque-gold-lazy-${text}`;
  return registerPendingPlaque(preview, {
    kind: 'gate',
    text,
    paint: () => paintGoldPlaqueTexture(text, signW, signH, charH),
  });
}

/**
 * 金字面片材质。
 *
 * <p>金属度压到 0.25：城楼匾挂在檐下阴影里，高金属度在暗环境反射的还是暗环境
 * （showcase 首轮实拍金字几乎全黑）；白天靠漫反射读字，夜里檐灯点亮后金属
 * 高光再回来。alphaTest 硬裁剪代替透明混合：不进 transparent 排序，笔画边缘也干净。</p>
 */
export function goldSignMaterial(
  map: THREE.Texture,
  name: string,
  metalness = 0.25,
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    map,
    metalness,
    roughness: 0.42,
    alphaTest: 0.4,
    side: THREE.FrontSide,
    /* 笔画自发光：夜里匾额挂在檐下，仅有的光离匾面还有几米，纯漫反射时整块匾
     * 是个黑洞。贴图的 alpha 只覆盖笔画，自发光只落在字上；亮度压在 bloom 阈值
     * （0.92）之下，白天只是"金字略提亮"，不会发光溢边。
     * 颜色跟当前纪的漆色走（换纪时由 setGatePlaqueInk 就地把已建材质改掉）。 */
    emissive: new THREE.Color(gateInk.emissive),
    emissiveMap: map,
    emissiveIntensity: 0.42,
  });
  mat.name = name;
  liveSignMaterials.push(mat);
  return mat;
}
