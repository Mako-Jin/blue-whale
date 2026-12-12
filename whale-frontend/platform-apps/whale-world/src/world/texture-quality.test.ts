/**
 * 贴图档位（P5.3 第六片）。
 *
 * <p>这个模块小得像个常量表，但它是"能不能省下 12MB 纹理"的唯一开关，所以用例钉的都是
 * **会让画面悄悄变糊或悄悄掉分辨率**的边界：缩放为 1 时必须逐位不变、下限必须守住、
 * 非法输入不许把整场贴图变成 0 像素。</p>
 */
import { afterEach, describe, expect, it } from 'vitest';
import {
  MIN_TEX_PX,
  TEXTURE_SCALE,
  TEXT_SCALE_FLOOR,
  applyTextureQuality,
  scaleTexPixels,
  setTextureQuality,
  setTextureScale,
  textTextureScale,
  textureScale,
} from './texture-quality';

afterEach(() => {
  setTextureScale(1);
});

describe('textureScale / setTextureQuality', () => {
  it('真机两档不动纹理，只有兜底档减半', () => {
    expect(TEXTURE_SCALE.high).toBe(1);
    expect(TEXTURE_SCALE.mid).toBe(1);
    expect(TEXTURE_SCALE.low).toBe(0.5);
  });

  it('默认是 1：不设档时所有贴图按原尺寸生成', () => {
    expect(textureScale()).toBe(1);
  });

  it('按档位落系数，低档 0.5', () => {
    setTextureQuality('low');
    expect(textureScale()).toBe(0.5);
    setTextureQuality('mid');
    expect(textureScale()).toBe(1);
    setTextureQuality('high');
    expect(textureScale()).toBe(1);
  });

  it('带字面板有 0.75 保底：低画质档也不把牌面上的小字糊掉', () => {
    setTextureQuality('low');
    expect(textureScale()).toBe(0.5);
    expect(textTextureScale()).toBe(TEXT_SCALE_FLOOR);
    setTextureQuality('mid');
    expect(textTextureScale()).toBe(1);
    /* 覆盖值比保底还大时按覆盖值走，不被保底顶回去 */
    setTextureScale(0.9);
    expect(textTextureScale()).toBe(0.9);
  });

  it('非法系数退回 1 —— 给 0 会让整场贴图变成 0 像素', () => {
    for (const bad of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      setTextureQuality('low');
      setTextureScale(bad);
      expect(textureScale()).toBe(1);
    }
  });
});

describe('scaleTexPixels', () => {
  it('系数 1 时逐位不变（高画质档不许掉分辨率）', () => {
    for (const [w, h] of [
      [512, 296],
      [1804, 471],
      [1000, 700],
      [1, 1],
    ]) {
      expect(scaleTexPixels(w, h, 1)).toEqual({ w, h });
    }
  });

  it('0.5 时各边减半，且像素面积是 1/4', () => {
    const size = scaleTexPixels(512, 296, 0.5);
    expect(size).toEqual({ w: 256, h: 148 });
    expect(size.w * size.h).toBe((512 * 296) / 4);
  });

  it('缺省读当前档位（生成处不用自己传系数）', () => {
    setTextureQuality('low');
    expect(scaleTexPixels(512, 296)).toEqual({ w: 256, h: 148 });
  });

  it('单边小于下限时守住 32px：宁可比例失真，也不给一张糊成一团的字', () => {
    expect(scaleTexPixels(40, 24, 0.5)).toEqual({ w: MIN_TEX_PX, h: 24 });
  });

  it('下限只在会缩小时生效：1×1 不会被放大成 32×32（那既多占内存又破"系数 1 不变"）', () => {
    expect(scaleTexPixels(1, 1, 1)).toEqual({ w: 1, h: 1 });
    expect(scaleTexPixels(8, 8, 0.5)).toEqual({ w: 8, h: 8 });
  });

  it('取整不吃掉奇数尺寸：向上取整到整数即可，不会出现 0', () => {
    expect(scaleTexPixels(101, 99, 0.5)).toEqual({ w: 51, h: 50 });
  });
});

describe('applyTextureQuality（建城时落档 + ?tex= 覆盖）', () => {
  it('不带覆盖时严格跟渲染档：高/中档系数 1，低档 0.5', () => {
    expect(applyTextureQuality('mid', '')).toEqual({ quality: 'mid', scale: 1, overridden: false });
    expect(applyTextureQuality('high', '')).toEqual({
      quality: 'high',
      scale: 1,
      overridden: false,
    });
    expect(applyTextureQuality('low', '')).toEqual({
      quality: 'low',
      scale: 0.5,
      overridden: false,
    });
    expect(textureScale()).toBe(0.5);
  });

  it('?tex= 必须同时带 ?debug=1 才生效——这条口径是本模块唯一的"权限"', () => {
    expect(applyTextureQuality('low', '?tex=1').overridden).toBe(false);
    expect(textureScale()).toBe(0.5);
    expect(applyTextureQuality('low', '?debug=1&tex=1')).toEqual({
      quality: 'low',
      scale: 1,
      overridden: true,
    });
  });

  it('非法覆盖值（0 / 负数 / 非数字 / 空）一律当作没给，退回档位系数', () => {
    for (const search of [
      '?debug=1&tex=0',
      '?debug=1&tex=-2',
      '?debug=1&tex=abc',
      '?debug=1&tex=',
    ]) {
      expect(applyTextureQuality('low', search)).toEqual({
        quality: 'low',
        scale: 0.5,
        overridden: false,
      });
    }
  });

  it('覆盖值可以比档位高：本机 low 档拍真机画质（tex=1）走的正是这条路', () => {
    expect(applyTextureQuality('low', '?debug=1&tex=1&weather=clear').scale).toBe(1);
    expect(applyTextureQuality('low', '?debug=1&tex=0.75').scale).toBe(0.75);
  });
});
