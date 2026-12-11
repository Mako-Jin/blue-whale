// 六套主题配色（移植自 platform-terminator/packages/common-theme/src/core/theme.config.ts）

import { detectUiLang, type UiLang } from '@bluewhale/whale-auth';

import type { ThemeConfig, ThemeId } from './types';

/** 所有主题配置，ID 采用 色系_主色 命名 */
export const THEME_PALETTES: Record<ThemeId, ThemeConfig> = {
  // 蓝色系（项目迁移前的原版经典蓝，取自旧 tokens/variables.css）
  CLASSIC_BLUE: {
    id: 'CLASSIC_BLUE',
    light: {
      primary: '#1890FF',
      secondary: '#096DD9',
      accent: '#40A9FF',
      neutralDark: '#001529',
      neutralLight: '#E6F7FF',
      background: '#F5F5F5',
      cardBackground: '#FFFFFF',
      text: 'rgba(0, 0, 0, 0.88)',
      border: '#D9D9D9',
    },
    dark: {
      primary: '#177DDC',
      secondary: '#096DD9',
      accent: '#40A9FF',
      neutralDark: '#F0F0F0',
      neutralLight: '#001529',
      background: '#141414',
      cardBackground: '#1F1F1F',
      text: 'rgba(255, 255, 255, 0.85)',
      border: '#303030',
    },
  },

  // 绿色系
  LOTUS_POND_GREEN: {
    id: 'LOTUS_POND_GREEN',
    light: {
      primary: '#3C3F27',
      secondary: '#937539',
      accent: '#9DA780',
      neutralDark: '#3C3F27',
      neutralLight: '#C5AB71',
      background: '#F8F6EF',
      cardBackground: '#FFFFFF',
      text: '#3C3F27',
      border: '#9DA780',
    },
    dark: {
      primary: '#9DA780',
      secondary: '#937539',
      accent: '#C5AB71',
      neutralDark: '#F8F6EF',
      neutralLight: '#3C3F27',
      background: '#1E1F18',
      cardBackground: '#2D2E24',
      text: '#E8E5D8',
      border: '#5A5745',
    },
  },

  // 紫色系
  WISTERIA_BLUE: {
    id: 'WISTERIA_BLUE',
    light: {
      primary: '#413A4C',
      secondary: '#B3A479',
      accent: '#6F8DB1',
      neutralDark: '#413A4C',
      neutralLight: '#B3A479',
      background: '#F5F4F7',
      cardBackground: '#FFFFFF',
      text: '#413A4C',
      border: '#63576F',
    },
    dark: {
      primary: '#6F8DB1',
      secondary: '#B3A479',
      accent: '#413A4C',
      neutralDark: '#F5F4F7',
      neutralLight: '#413A4C',
      background: '#1C1A21',
      cardBackground: '#2C2933',
      text: '#D1CDDF',
      border: '#63576F',
    },
  },

  // 蓝色系
  NAVY_ROSE: {
    id: 'NAVY_ROSE',
    light: {
      primary: '#242F4D',
      secondary: '#7F606D',
      accent: '#6382AA',
      neutralDark: '#242F4D',
      neutralLight: '#828E99',
      background: '#F3F6F9',
      cardBackground: '#FFFFFF',
      text: '#242F4D',
      border: '#465A66',
    },
    dark: {
      primary: '#6382AA',
      secondary: '#7F606D',
      accent: '#242F4D',
      neutralDark: '#F3F6F9',
      neutralLight: '#242F4D',
      background: '#131824',
      cardBackground: '#212A3A',
      text: '#D0D8E3',
      border: '#465A66',
    },
  },

  // 棕色系
  OCHRE_BROWN: {
    id: 'OCHRE_BROWN',
    light: {
      primary: '#532F1A',
      secondary: '#BE9A62',
      accent: '#796A5D',
      neutralDark: '#532F1A',
      neutralLight: '#BE9A62',
      background: '#F9F4EE',
      cardBackground: '#FFFFFF',
      text: '#532F1A',
      border: '#796A5D',
    },
    dark: {
      primary: '#BE9A62',
      secondary: '#532F1A',
      accent: '#796A5D',
      neutralDark: '#F9F4EE',
      neutralLight: '#532F1A',
      background: '#1E130C',
      cardBackground: '#332217',
      text: '#EDE3D7',
      border: '#796A5D',
    },
  },

  // 翠绿色系
  PINE_GREEN: {
    id: 'PINE_GREEN',
    light: {
      primary: '#25362B',
      secondary: '#56B76A',
      accent: '#3C4061',
      neutralDark: '#25362B',
      neutralLight: '#8E8E99',
      background: '#F2F7F4',
      cardBackground: '#FFFFFF',
      text: '#25362B',
      border: '#276E3D',
    },
    dark: {
      primary: '#56B76A',
      secondary: '#25362B',
      accent: '#3C4061',
      neutralDark: '#F2F7F4',
      neutralLight: '#25362B',
      background: '#111A14',
      cardBackground: '#1E2D23',
      text: '#D4E6DA',
      border: '#276E3D',
    },
  },

  // 红色系
  PEONY_RED: {
    id: 'PEONY_RED',
    light: {
      primary: '#780018',
      secondary: '#DD0022',
      accent: '#FA8095',
      neutralDark: '#333333',
      neutralLight: '#FA8095',
      background: '#FDF4F6',
      cardBackground: '#FFFFFF',
      text: '#333333',
      border: '#AA0033',
    },
    dark: {
      primary: '#DD0022',
      secondary: '#780018',
      accent: '#FA8095',
      neutralDark: '#FDF4F6',
      neutralLight: '#780018',
      background: '#1A0005',
      cardBackground: '#33000B',
      text: '#F5D6DD',
      border: '#AA0033',
    },
  },

  // 深空指挥舱：深底 + 青蓝强调（参考 ai_qc_platform 的运维指挥台）
  // 亮色只是兜底形态：这套视觉的语言（网格底纹 / 辉光 / 等宽小标签）为深色设计，
  // 所以 preferredMode 固定 dark，选中即切暗色（用户手动切过明暗时尊重用户）。
  ABYSS_CYBER: {
    id: 'ABYSS_CYBER',
    light: {
      primary: '#0E7490',
      secondary: '#2563EB',
      accent: '#0F766E',
      neutralDark: '#0B1B26',
      neutralLight: '#E6F2F7',
      background: '#F2F7FA',
      cardBackground: '#FFFFFF',
      text: '#0B1B26',
      border: '#C7DBE6',
      success: '#15803D',
      warning: '#B45309',
      error: '#DC2626',
    },
    dark: {
      primary: '#22D3EE',
      secondary: '#5B8CFF',
      accent: '#2EE6A8',
      neutralDark: '#DCE9FF',
      neutralLight: '#0B1424',
      background: '#050912',
      cardBackground: '#0B1424',
      text: '#DCE9FF',
      border: '#1C2F4B',
      success: '#34D399',
      warning: '#FFC46B',
      error: '#FF5C78',
    },
    preferredMode: 'dark',
  },
};

/** 主题中文名称（中文基线，同时作为键） */
const THEME_NAMES: Record<ThemeId, string> = {
  CLASSIC_BLUE: '经典蓝',
  LOTUS_POND_GREEN: '青荷森绿',
  WISTERIA_BLUE: '紫藤雾蓝',
  NAVY_ROSE: '藏青蔷薇',
  OCHRE_BROWN: '橙木',
  PINE_GREEN: '翠影松青',
  PEONY_RED: '朱砂牡丹红',
  ABYSS_CYBER: '深空指挥舱',
};

/** 主题英文名称：键集合由中文基线在编译期约束 */
const THEME_NAMES_EN: Record<ThemeId, string> = {
  CLASSIC_BLUE: 'Classic Blue',
  LOTUS_POND_GREEN: 'Lotus Pond Green',
  WISTERIA_BLUE: 'Wisteria Blue',
  NAVY_ROSE: 'Navy Rose',
  OCHRE_BROWN: 'Ochre',
  PINE_GREEN: 'Pine Green',
  PEONY_RED: 'Peony Red',
  ABYSS_CYBER: 'Abyss Console',
};

/** 全部可用主题 ID */
export const AVAILABLE_THEMES = Object.keys(THEME_PALETTES) as ThemeId[];

/** 默认主题 ID（与外部模块保持一致） */
export const DEFAULT_THEME_ID: ThemeId = 'LOTUS_POND_GREEN';

/**
 * 按 ID 查询主题配色，未命中时回退默认主题。
 *
 * @param id 主题 ID
 * @returns 主题完整配置
 */
export function getThemeById(id: ThemeId): ThemeConfig {
  return THEME_PALETTES[id] ?? THEME_PALETTES[DEFAULT_THEME_ID];
}

/**
 * 获取主题展示名称。
 *
 * <p>默认按当前界面语言取名（英文界面给 "Lotus Pond Green" 而非「青荷森绿」），
 * 与顶栏其他控件保持同一语言。语言来源是共享偏好，不读浏览器语言。</p>
 *
 * @param id 主题 ID
 * @param lang 目标语言；缺省读当前界面偏好
 * @returns 展示名称
 */
export function getThemeName(id: ThemeId, lang: UiLang = detectUiLang()): string {
  const names = lang === 'en-US' ? THEME_NAMES_EN : THEME_NAMES;
  return names[id] ?? id;
}
