/**
 * 庭院幕布：设计坐标与实际像素解耦（P5.3 第三片）。
 *
 * <p>这套绘制里几百个坐标本来是直接写在 1024×512 画布上的，于是"想省显存"就等于
 * "要把坐标全部按比例改一遍"，一直没人动。拆成 `BACKDROP_DESIGN`（坐标单位）与
 * `BACKDROP_SIZE`（像素）之后，降分辨率只需改一个常量，但**必须证明它真的没画歪**：
 * 画歪的表现是"元素挤在左上四分之一、右边半张全空"，直接看代码看不出来。</p>
 */
import { describe, expect, it } from 'vitest';
import {
  BACKDROP_DESIGN,
  BACKDROP_SIZE,
  paintInteriorBackdrop,
} from './interior-backdrop';
import { INTERIOR_BACKDROPS } from './interior-schema';
import type { InteriorBackdrop } from './interior-themes';

interface Call {
  op: string;
  args: number[];
}

/**
 * 最小 ctx 替身：只记录调用，不真的画。
 *
 * <p>`setTransform` 单独记成一条，好断言"进来切到 SCALE、出去复位成 1"。
 * 渐变对象给一个只吞 `addColorStop` 的空壳——three 的 CanvasTexture 也不读像素，
 * 所以这条链在 node 里能完整跑通。</p>
 */
function recorder(): {
  ctx: CanvasRenderingContext2D;
  calls: Call[];
  transforms: number[][];
  texts: string[];
} {
  const calls: Call[] = [];
  const transforms: number[][] = [];
  const texts: string[] = [];
  const gradient = { addColorStop: () => undefined };
  const record =
    (op: string) =>
    (...args: unknown[]): void => {
      const nums = args.filter((a): a is number => typeof a === 'number');
      if (op === 'fillText' && typeof args[0] === 'string') texts.push(args[0]);
      calls.push({ op, args: nums });
    };
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    setTransform: (...args: number[]) => {
      transforms.push(args);
    },
    clearRect: record('clearRect'),
    fillRect: record('fillRect'),
    beginPath: record('beginPath'),
    moveTo: record('moveTo'),
    lineTo: record('lineTo'),
    quadraticCurveTo: record('quadraticCurveTo'),
    arc: record('arc'),
    ellipse: record('ellipse'),
    closePath: record('closePath'),
    fill: record('fill'),
    stroke: record('stroke'),
    fillText: record('fillText'),
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
  } as unknown as CanvasRenderingContext2D;
  return { ctx, calls, transforms, texts };
}

describe('幕布的分辨率与设计坐标', () => {
  it('实际像素是设计尺寸的一半：省 2MB 纹理，坐标单位不变', () => {
    expect(BACKDROP_DESIGN).toEqual({ w: 1024, h: 512 });
    expect(BACKDROP_SIZE).toEqual({ w: 512, h: 256 });
    expect(BACKDROP_SIZE.w / BACKDROP_DESIGN.w).toBe(0.5);
  });

  it('清屏按**实际像素**，绘制按**设计坐标**，出口复位', () => {
    const { ctx, calls, transforms } = recorder();
    paintInteriorBackdrop(ctx, 'royal-axis');
    expect(calls.find((c) => c.op === 'clearRect')?.args).toEqual([0, 0, 512, 256]);
    /* 三条 setTransform：进来复位 → 切到 0.5 → 出去复位 */
    expect(transforms).toHaveLength(3);
    expect(transforms[0]).toEqual([1, 0, 0, 1, 0, 0]);
    expect(transforms[1]).toEqual([0.5, 0, 0, 0.5, 0, 0]);
    expect(transforms[2]).toEqual([1, 0, 0, 1, 0, 0]);
  });

  it('八种庭院都真的画了东西（switch 少一支就是一块黑板）', () => {
    for (const backdrop of INTERIOR_BACKDROPS) {
      const { ctx, calls } = recorder();
      paintInteriorBackdrop(ctx, backdrop as InteriorBackdrop);
      const paints = calls.filter((c) => c.op === 'fillRect' || c.op === 'fill').length;
      expect(paints, `${backdrop} 什么都没画`).toBeGreaterThan(3);
    }
  });

  it('绘制坐标仍是设计单位：大量坐标落在 512–1024 之间（砍半的话它们会全挤在左半）', () => {
    for (const backdrop of INTERIOR_BACKDROPS) {
      const { ctx, calls } = recorder();
      paintInteriorBackdrop(ctx, backdrop as InteriorBackdrop);
      const points = calls.flatMap((c) => c.args.map(Math.abs));
      /* 判据取"有多少坐标超过实际像素宽的一半"：若有人把坐标按分辨率砍半，
         这个数会归零，画面会挤在左上四分之一。 */
      expect(
        points.filter((v) => v > BACKDROP_SIZE.w).length,
        `${backdrop} 的坐标像是按实际像素写的`,
      ).toBeGreaterThan(20);
      /* 但也不许离谱外扩：`paving()` 的透视竖线故意画到画布外（1.7 倍消失点），
         上限按它留足余量；超过 2 倍就说明尺寸常量被写死了。 */
      expect(Math.max(...points)).toBeLessThan(BACKDROP_SIZE.w * 4);
    }
  });

  it('字号与线宽仍是设计单位（缩放交给 transform，不手写小数字）', () => {
    const { ctx, texts } = recorder();
    paintInteriorBackdrop(ctx, 'district-lane');
    /* 幌子上的「市」：字号写的是设计单位的 30px，不是 15px */
    expect(ctx.font).toContain('30px');
    expect(texts).toContain('市');
  });

  it('线段条数不随分辨率变：paving 的透视格仍是 14 横 + 17 竖那批', () => {
    const narrow = recorder();
    paintInteriorBackdrop(narrow.ctx, 'royal-court');
    /* 横线 14 条 + 竖线 17 条，每条一个 moveTo；再加门洞与檐口的零散路径。
       钉区间而不是精确值：这里要防的是"有人按分辨率写循环"，不是防多加一条线。 */
    const moves = narrow.calls.filter((c) => c.op === 'moveTo').length;
    expect(moves).toBeGreaterThan(30);
    expect(moves).toBeLessThan(50);
  });
});
