// 主题类型定义（移植自 platform-terminator/packages/common-theme）

/** 主题 ID（业务层定义角色，主题包只提供配色） */
export type ThemeId =
  | 'CLASSIC_BLUE'
  | 'LOTUS_POND_GREEN'
  | 'WISTERIA_BLUE'
  | 'NAVY_ROSE'
  | 'OCHRE_BROWN'
  | 'PINE_GREEN'
  | 'PEONY_RED'
  | 'ABYSS_CYBER';

/** 明暗模式类型 */
export type ThemeMode = 'light' | 'dark';

/**
 * 风格包类型。
 *
 * <p>`ink` 是现状（只有配色，无表面语言）；`console` 是深空指挥舱表面语言
 * （网格底纹、等宽小标签、两级冷色描边、辉光），由应用按需 opt-in，
 * 不写偏好、不全局铺开——表单密集的业务应用套上会显著降低可读性。</p>
 */
export type StylePack = 'ink' | 'console';

/** 单个主题配色变量集合 */
export interface ThemePalette {
  primary: string;
  secondary: string;
  accent: string;
  neutralDark: string;
  neutralLight: string;
  background: string;
  cardBackground: string;
  text: string;
  border: string;
  /**
   * 语义色覆盖（可选）。
   *
   * <p>不填时沿用 antd 默认的绿/黄/红——那是为白底设计的，在深色科技风主题里
   * 会显得"一眼假"（青蓝底上出现原味 AntD 绿）。需要语义色与主色同一色系的主题
   * 在此给出即可，`getAntdTheme` 会优先采用。</p>
   */
  success?: string;
  warning?: string;
  error?: string;
}

/** 主题完整配置（亮/暗两套配色） */
export interface ThemeConfig {
  id: ThemeId;
  light: ThemePalette;
  dark: ThemePalette;
  /**
   * 主题偏好的明暗模式（可选）。
   *
   * <p>给"只在深色下成立"的主题用（如深空指挥舱：亮色只是兜底形态）。
   * 用户没有手动切过明暗时，选中该主题会自动落到这个模式；用户手动切过则尊重用户选择。</p>
   */
  preferredMode?: ThemeMode;
}

/** 主题核心状态 */
export interface ThemeState {
  themeId: ThemeId;
  mode: ThemeMode;
  /** true = 用户手动选择过模式 */
  isUserCustomMode?: boolean;
}

/** 主题变更回调函数 */
export type ThemeListener = (state: ThemeState) => void;
