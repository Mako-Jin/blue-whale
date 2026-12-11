import { describe, expect, it } from 'vitest';

import {
  AVAILABLE_THEMES,
  DEFAULT_THEME_ID,
  THEME_PALETTES,
  getThemeById,
  getThemeName,
} from './palettes';
import type { ThemeId, ThemePalette } from './types';

const HEX = /^#[0-9A-Fa-f]{6}$/;
/** 主色盘允许两种写法：6 位十六进制，或 CLASSIC_BLUE 沿用的 rgba() 文本色。 */
const COLOR = /^(#[0-9A-Fa-f]{6}|rgba?\([\d.,\s]+\))$/;

const REQUIRED_KEYS = [
  'primary',
  'secondary',
  'accent',
  'neutralDark',
  'neutralLight',
  'background',
  'cardBackground',
  'text',
  'border',
] as const satisfies readonly (keyof ThemePalette)[];

/** sRGB 通道线性化（WCAG 2.1 相对亮度）。 */
function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** 十六进制色 → 相对亮度。 */
function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = channel((n >> 16) & 0xff);
  const g = channel((n >> 8) & 0xff);
  const b = channel(n & 0xff);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** 两色对比度（1~21）。 */
function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

describe('主题配色表', () => {
  it('每套主题的亮/暗两套都声明全部必需色，且为 6 位十六进制', () => {
    for (const id of AVAILABLE_THEMES) {
      const config = THEME_PALETTES[id];
      for (const palette of [config.light, config.dark]) {
        for (const key of REQUIRED_KEYS) {
          expect(palette[key], `${id}.${key}`).toMatch(COLOR);
        }
      }
    }
  });

  it('默认主题在可用主题列表内', () => {
    expect(AVAILABLE_THEMES).toContain(DEFAULT_THEME_ID);
  });

  it('未知主题回退默认主题', () => {
    expect(getThemeById('NOT_A_THEME' as ThemeId)).toBe(THEME_PALETTES[DEFAULT_THEME_ID]);
  });
});

describe('深空指挥舱（ABYSS_CYBER）', () => {
  const config = THEME_PALETTES.ABYSS_CYBER;

  it('声明深色偏好，避免亮色下出现"白天版指挥舱"', () => {
    expect(config.preferredMode).toBe('dark');
  });

  it('亮/暗两套的正文与背景对比度均达到 WCAG AA（≥ 4.5:1）', () => {
    for (const palette of [config.light, config.dark]) {
      expect(contrast(palette.text, palette.background)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(palette.text, palette.cardBackground)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('提供与冷色主色同源的语义色，避免沿用 AntD 默认绿黄红', () => {
    expect(config.dark.success).toMatch(HEX);
    expect(config.dark.warning).toMatch(HEX);
    expect(config.dark.error).toMatch(HEX);
  });

  it('中英文名称均已登记', () => {
    expect(getThemeName('ABYSS_CYBER', 'zh-CN')).toBe('深空指挥舱');
    expect(getThemeName('ABYSS_CYBER', 'en-US')).toBe('Abyss Console');
  });
});
