/**
 * 场景主题包：古韵零漂移、霓虹数据完整、换色就地生效。
 *
 * <p>用例钉三件事：古韵包必须**引用**默认表而不是复制一份（否则改默认表会漏掉主题）；
 * 霓虹包缺任何一个材质键 / 天光字段都必须在编译期或这里立刻红；`applyMaterialPalette`
 * 换过去再换回来要不留上一纪的金属度与自发光。</p>
 */
import { describe, expect, it } from 'vitest';
import {
  CLASSIC_MATERIALS,
  applyMaterialPalette,
  createCityMaterials,
  type MaterialTextures,
} from './city-materials';
import { CLASSIC_SKY_PALETTE } from './climate';
import {
  CLASSIC_SCENE_THEME,
  NEON_SCENE_THEME,
  SCENE_THEMES,
  getSceneTheme,
  isSceneThemeId,
} from './scene-theme';
import { PLAQUE_CLASSIC_COLORS } from './textures';
import { GATE_PLAQUE_CLASSIC } from './plaque';

/** 不碰 canvas 的贴图替身 */
const NO_TEXTURES: MaterialTextures = {
  brick: () => undefined,
  stone: () => undefined,
  plaster: () => undefined,
};

describe('场景主题包', () => {
  it('古韵包直接引用默认表，不做拷贝（避免两处取值漂移）', () => {
    expect(CLASSIC_SCENE_THEME.materials).toBe(CLASSIC_MATERIALS);
    expect(CLASSIC_SCENE_THEME.sky).toBe(CLASSIC_SKY_PALETTE);
    expect(CLASSIC_SCENE_THEME.grade.highTint).toBe(0xffd2a0);
  });

  it('霓虹包与古韵包字段完全对齐：一个材质键、一个天光字段都不少', () => {
    expect(Object.keys(NEON_SCENE_THEME.materials).sort()).toEqual(
      Object.keys(CLASSIC_MATERIALS).sort(),
    );
    expect(Object.keys(NEON_SCENE_THEME.sky).sort()).toEqual(
      Object.keys(CLASSIC_SKY_PALETTE).sort(),
    );
  });

  it('霓虹三处关键改色：冷灰石墙 / 青灯笼 / 自发光夜水', () => {
    expect(NEON_SCENE_THEME.materials.wall.color).not.toBe(CLASSIC_MATERIALS.wall.color);
    expect(NEON_SCENE_THEME.materials.lantern.color).toBe(0x22d3ee);
    expect(NEON_SCENE_THEME.materials.water.emissive).toBe(0x0a2a33);
    expect(NEON_SCENE_THEME.grade.highTint).toBe(0x2ee6a8);
    // 礼制红保留文化锚点：只转绛紫，不做成灰
    expect(NEON_SCENE_THEME.materials.red.color).toBe(0x6e2540);
  });

  it('匾额两色：古韵引用贴图层默认值，霓虹接青色题字', () => {
    expect(CLASSIC_SCENE_THEME.plaque.bg).toBe(PLAQUE_CLASSIC_COLORS.bg);
    expect(CLASSIC_SCENE_THEME.plaque.fg).toBe(PLAQUE_CLASSIC_COLORS.fg);
    expect(NEON_SCENE_THEME.plaque.bg).not.toBe(CLASSIC_SCENE_THEME.plaque.bg);
    expect(NEON_SCENE_THEME.plaque.fg).toBe('#22d3ee');
  });

  it('城门匾漆色：古韵引用绘制层默认值，霓虹把金换青', () => {
    // 古韵不做拷贝：绘制默认值与主题包必须是同一份数据
    expect(CLASSIC_SCENE_THEME.plaque.gate).toBe(GATE_PLAQUE_CLASSIC);
    expect(NEON_SCENE_THEME.plaque.gate.emissive).toBe(0x22d3ee);
    expect(NEON_SCENE_THEME.plaque.gate.grad).not.toEqual(GATE_PLAQUE_CLASSIC.grad);
    // 渐变的语义是"上亮下沉"，两纪都是三色，不能退化成纯色
    expect(NEON_SCENE_THEME.plaque.gate.grad).toHaveLength(3);
  });

  it('脏主题 ID 一律回退古韵，不抛错', () => {
    expect(isSceneThemeId('neon')).toBe(true);
    expect(isSceneThemeId('stellar')).toBe(false);
    expect(isSceneThemeId('')).toBe(false);
    expect(isSceneThemeId(null)).toBe(false);
    expect(getSceneTheme('stellar')).toBe(CLASSIC_SCENE_THEME);
    expect(getSceneTheme(undefined)).toBe(CLASSIC_SCENE_THEME);
    expect(getSceneTheme('neon')).toBe(SCENE_THEMES.neon);
  });
});

describe('applyMaterialPalette', () => {
  it('换到霓虹再换回古韵：颜色与自发光都不留上一纪残值', () => {
    const mats = createCityMaterials('low', NO_TEXTURES);

    applyMaterialPalette(mats, NEON_SCENE_THEME.materials);
    expect(mats.wall.color.getHex()).toBe(0x2b3440);
    expect(mats.water.emissive.getHex()).toBe(0x0a2a33);
    expect(mats.royalRoof.emissive.getHex()).toBe(0x0e3a4a);
    expect(mats.lanternGlow.opacity).toBe(0.22);
    // 光晕的叠加混合与不写深度是几何层设定，换色不能动
    expect(mats.lanternGlow.transparent).toBe(true);

    applyMaterialPalette(mats, CLASSIC_MATERIALS);
    expect(mats.wall.color.getHex()).toBe(CLASSIC_MATERIALS.wall.color);
    expect(mats.water.emissive.getHex()).toBe(0x000000);
    expect(mats.royalRoof.emissive.getHex()).toBe(0x000000);
    expect(mats.gold.metalness).toBe(0.55);
    expect(mats.water.opacity).toBe(0.74);
  });
});
