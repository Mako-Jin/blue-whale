/**
 * 城门匾额贴图的尺寸口径（P5.3 第二片）。
 *
 * <p>这支用例存在的理由不是"测函数对不对"，而是**钉住预算**：匾额贴图曾是全城资产的
 * 最大单项（440 px/m 时单张 4.32MB、五座城门 21.6MB），而它之所以能改小，是因为算过
 * "玩家在最近机位看到的屏幕密度只有 83 px/m（DPR2 为 166）"。这类推导最容易在后来
 * 被人一句"字糊了点吧"改回去，所以要有一条会红的线。</p>
 */
import { describe, expect, it } from 'vitest';
import { PLAQUE_PX_PER_M, plaqueCanvasSize } from './plaque';

/** 城门匾额的真实尺寸（`city-gate.ts`：4.2×1.15 漆地各让 0.1/0.08） */
const SIGN_W = 4.1;
const SIGN_H = 1.07;

/** RGBA8 + mip 链的字节数（与 `scene-budget.ts` 同口径：×4/3） */
const bytes = (w: number, h: number) => Math.round((w * h * 4 * 4) / 3);

describe('匾额贴图尺寸', () => {
  it('按 px/m 线性换算，且随匾面一起缩放', () => {
    expect(plaqueCanvasSize(4, 1)).toEqual({ w: 720, h: 180 });
    const big = plaqueCanvasSize(SIGN_W, SIGN_H);
    expect(big).toEqual({
      w: Math.round(SIGN_W * PLAQUE_PX_PER_M),
      h: Math.round(SIGN_H * PLAQUE_PX_PER_M),
    });
    // 门楼整体按 s 缩放时，匾面与贴图同比例，不该出现"大门配小贴图"
    expect(plaqueCanvasSize(SIGN_W * 0.6, SIGN_H * 0.6).w).toBeLessThan(big.w);
  });

  it('单张不超过 1MB（440 px/m 时是 4.32MB，五座城门 21.6MB）', () => {
    const { w, h } = plaqueCanvasSize(SIGN_W, SIGN_H);
    expect(bytes(w, h)).toBeLessThan(1024 * 1024);
  });

  it('屏幕密度有 2 倍以上余量：最近机位 17.5 米、视口 900px、竖直 FOV 34°', () => {
    const pxPerM = 900 / (2 * 17.5 * Math.tan((34 / 2) * (Math.PI / 180)));
    // DPR=1 的屏上匾额只有 ~83 px/m；贴图不该比这更稀，也不该超出太多
    expect(PLAQUE_PX_PER_M).toBeGreaterThanOrEqual(pxPerM * 2);
    expect(PLAQUE_PX_PER_M).toBeLessThanOrEqual(pxPerM * 4);
  });

  it('字高不低于 96px：楷体在这种尺寸下笔画还能分开', () => {
    const { h } = plaqueCanvasSize(SIGN_W, SIGN_H);
    // 字高 0.74 米（`city-gate.ts` 的 charH），贴图里占 0.74/1.07 的高度
    expect((0.74 / SIGN_H) * h).toBeGreaterThan(96);
  });
});
