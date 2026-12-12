/**
 * 贴图像素档位（P5.3 第六片）：给「低画质档」一个能真正省内存的开关。
 *
 * <p>为什么需要它：P5.3 前五片把能砍的单件都砍完了（匾额 440→180 px/m、幕布 1024→512、
 * 地面 200→160 段），城里仍剩 87.79MB，其中 **64.62MB 是纹理**，且除舆图外没有任何一张
 * 超过 2MB——全是"每块匾、每面墙、每个面板各一张"的长尾。长尾没法靠调单张分辨率解决，
 * 只能**整体乘一个系数**。</p>
 *
 * <p>为什么按档位而不是一刀切：这些贴图的像素密度都是**按屏幕等效密度算出来的**
 * （匾额 180 px/m、殿前牌 98 px/m、路牌 457 px/m 对应 1~3 米观距），在中高档设备上
 * 一点不浪费。要省，只能省在"本来就该让一让"的低画质档——也就是软渲染与集显兜底那档。</p>
 *
 * <p>系数取自渲染档（`city.ts` 的 `Quality`）：high / mid 保持 1（真机画面不动），
 * low 取 0.5（像素面积 1/4）。`?debug=1&tex=1` 可单独覆盖纹理档，用来在同一台机器上
 * 拍"高纹理档"的对照图——本机是 SwiftShader，永远跑 low 档，没有这个开关就拍不到
 * 真机所见的纹理质量。</p>
 */

/** 渲染档（与 `city.ts` 的 `Quality` 同集）：纹理只跟档走，不跟自适应档位走 */
export type TextureQuality = 'high' | 'mid' | 'low';

/** 各档的纹理缩放：真机默认（mid）保持不变，只有兜底档减半 */
export const TEXTURE_SCALE: Record<TextureQuality, number> = {
  high: 1,
  mid: 1,
  low: 0.5,
};

/** 单边像素下限：再小的牌面文字也糊成一团，宁可守住 32px */
export const MIN_TEX_PX = 32;

/**
 * 「带字面板」的缩小下限（P5.3 第六片实测定下来的数）。
 *
 * <p>平铺纹理会自然重复、近处也只看得到一小块，减半后靠 mip 与各向异性还站得住；
 * **带字的面板不行**——殿前牌立在门口、玩家走到两米内就是为了读那几行指标。
 * 512×296 减半后是 49 px/m，实拍出来标题「户部」还在、底部 11.5px 的状态说明
 * 已经糊成一团("未登录"看不清)，等于把这块牌的产品功能砍了。
 * 0.75 时是 74 px/m，小字仍可辨，而像素面积仍只有原来的 56%。</p>
 */
export const TEXT_SCALE_FLOOR = 0.75;

let scale = 1;

/** 当前纹理缩放（生成贴图时读它） */
export function textureScale(): number {
  return scale;
}

/** 带字面板用的缩放：不低于 {@link TEXT_SCALE_FLOOR}（低画质档也不让小字失效） */
export function textTextureScale(): number {
  return Math.max(scale, TEXT_SCALE_FLOOR);
}

/**
 * 设纹理档。
 *
 * <p>只影响**之后新生成**的贴图：已经画好的 Canvas 不会被重采样。切档要生效得重建，
 * 所以 `__bwwSetQuality` 运行时切档不动纹理（那本来也是调试口，不是玩家路径）。</p>
 */
export function setTextureQuality(quality: TextureQuality): void {
  scale = TEXTURE_SCALE[quality] ?? 1;
}

/** 直接设系数（`?tex=` 覆盖与单测用）：非法值退回 1，不给 0 */
export function setTextureScale(value: number): void {
  scale = Number.isFinite(value) && value > 0 ? value : 1;
}

/** {@link applyTextureQuality} 的回执：e2e 与首屏日志要能说清"这一局用的是哪一档" */
export interface TextureQualityApplied {
  quality: TextureQuality;
  /** 最终生效的系数 */
  scale: number;
  /** 是否走了 `?tex=` 覆盖（调试用，玩家路径恒 false） */
  overridden: boolean;
}

/**
 * 建城时落档：先跟渲染档，再允许 `?debug=1&tex=` 覆盖（P5.3 第八片从 `city.ts` 搬来）。
 *
 * <p>搬家的理由不只是行数：`?tex=` **必须同时带 `?debug=1`** 才生效，这条口径原先
 * 只写在 `city.ts` 一行注释里，既没单测也没别处引用。收进本模块后它跟档位表住在一起，
 * 谁改覆盖规则都得改这里的单测。</p>
 *
 * @param quality 渲染档（`high` / `mid` / `low`）
 * @param search  `location.search`（传进来而不是读全局，单测能直接喂字符串）
 */
export function applyTextureQuality(
  quality: TextureQuality,
  search: string,
): TextureQualityApplied {
  setTextureQuality(quality);
  const query = new URLSearchParams(search);
  const tex = Number(query.get('tex'));
  const overridden = query.get('debug') === '1' && Number.isFinite(tex) && tex > 0;
  if (overridden) setTextureScale(tex);
  return { quality, scale, overridden };
}

/**
 * 按缩放算贴图像素尺寸。
 *
 * <p>两条约束：一是**缩放为 1 时必须逐位不变**（否则高画质档会平白掉分辨率）；
 * 二是各边独立取整并守住 {@link MIN_TEX_PX}，免得 0.5×24px 那种边角变成 12px 的糊字。
 * 下限只在**会缩小**时生效——底线是 `min(32, 原尺寸)`，绝不把一张 1×1 放大成 32×32：
 * 那会同时破坏"系数 1 逐位不变"和纹理内存。</p>
 */
export function scaleTexPixels(
  width: number,
  height: number,
  factor = scale,
): { w: number; h: number } {
  const apply = (px: number) => Math.max(Math.min(MIN_TEX_PX, px), Math.round(px * factor));
  return { w: apply(width), h: apply(height) };
}
