// React 适配层：useTheme Hook、ThemeProvider 与统一切换组件

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Button, ConfigProvider, Select, Space, Tooltip } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import type { Locale as AntdLocale } from 'antd/es/locale';
import { themeCore } from './core';
import { getAntdTheme } from './antd-config';
import { themeText } from './locale';
import { AVAILABLE_THEMES, getThemeName } from './palettes';
import type { StylePack, ThemeId, ThemeMode } from './types';

/**
 * 应用级基准风格包（由 ThemeProvider 写入，卸载回落 ink）。
 *
 * <p>页面级 opt-in 不能自己写 `<html data-theme-style>`：React 副作用自下而上执行，
 * 页面先于 Provider 生效，随后被 Provider 覆盖回基准值。统一走"基准 + 覆盖栈"消掉顺序耦合。</p>
 */
let baseStylePack: StylePack = 'ink';

/** 页面级风格包覆盖栈（后进先出） */
const stylePackOverrides: StylePack[] = [];

/** 把当前生效的风格包写到 `<html data-theme-style>` */
function flushStylePack(): void {
  if (typeof document === 'undefined') return;
  const active = stylePackOverrides[stylePackOverrides.length - 1] ?? baseStylePack;
  document.documentElement.setAttribute('data-theme-style', active);
}

/** ThemeProvider 属性 */
export interface ThemeProviderProps {
  children: ReactNode;
  /**
   * antd 组件内置文案语言（分页 / 弹窗按钮 / 日期选择等）。
   * 默认 zhCN：产品面向中文用户，未接入 i18n 的应用也应显示中文内置文案，
   * 而非 antd 默认的英文 "OK" / "Items"。已接入 i18n 的应用可传入对应 locale 覆盖。
   */
  locale?: AntdLocale;
  /**
   * 风格包：默认 `ink`（现状，仅配色）。
   *
   * <p>`console` 启用深空指挥舱表面语言（网格底纹 / 等宽小标签 / 描边层级 / 辉光），
   * 需要额外引入 `@bluewhale/whale-common-theme/styles/console.css`。只写本应用的
   * `<html data-theme-style>`，不持久化，逐应用 opt-in。</p>
   */
  stylePack?: StylePack;
  /**
   * 应用级默认主题：仅在用户从未选过配色时生效，且不写入偏好。
   *
   * <p>用于"这个应用的主形态是某个主题"的场景（如运维平台默认深空指挥舱），
   * 用户在其他应用里选过的配色不会被覆盖。</p>
   */
  defaultThemeId?: ThemeId;
}

/**
 * 统一主题提供者：初始化 themeCore，将当前主题映射为 antd ConfigProvider 配置。
 *
 * @param props 组件属性
 * @returns 主题上下文包裹后的子树
 */
export function ThemeProvider({
  children,
  locale = zhCN,
  stylePack = 'ink',
  defaultThemeId,
}: ThemeProviderProps) {
  const [state, setState] = useState(() => {
    themeCore.init();
    if (defaultThemeId) {
      themeCore.applyDefaultTheme(defaultThemeId);
    }
    return themeCore.getState();
  });

  useEffect(() => {
    const unsubscribe = themeCore.subscribe(setState);
    const unbindSync = themeCore.bindCrossTabSync();
    return () => {
      unsubscribe();
      unbindSync();
    };
  }, []);

  // 风格包不持久化：只在本应用挂载期间生效，卸载后回落 ink，避免污染同源其他应用
  useEffect(() => {
    baseStylePack = stylePack;
    flushStylePack();
    return () => {
      baseStylePack = 'ink';
      flushStylePack();
    };
  }, [stylePack]);

  const theme = useMemo(
    () => getAntdTheme(state.mode === 'dark', state.themeId),
    [state.mode, state.themeId],
  );

  return (
    <ConfigProvider theme={theme} locale={locale}>
      {children}
    </ConfigProvider>
  );
}

/** StylePackScope 属性 */
export interface StylePackScopeProps {
  children: ReactNode;
  /** 作用域内生效的风格包，默认 `console` */
  pack?: StylePack;
}

/**
 * 页面级风格包作用域：挂载期间把 `<html data-theme-style>` 切到指定风格包，卸载后恢复应用基准。
 *
 * <p>给"只有某一屏适合指挥舱语言"的应用用（表单密集的 admin、承载 qiankun 子应用的基座）：
 * 不动整应用、不写偏好，切换路由即还原。容器上仍需挂 `console-surface` 才会出网格底纹。</p>
 *
 * @param props 组件属性
 * @returns 原样渲染子节点
 */
export function StylePackScope({ children, pack = 'console' }: StylePackScopeProps) {
  useEffect(() => {
    stylePackOverrides.push(pack);
    flushStylePack();
    return () => {
      const index = stylePackOverrides.lastIndexOf(pack);
      if (index > -1) {
        stylePackOverrides.splice(index, 1);
      }
      flushStylePack();
    };
  }, [pack]);

  return <>{children}</>;
}

/**
 * 订阅并操作统一主题。
 *
 * @returns 主题状态与操作方法
 */
// eslint-disable-next-line react-refresh/only-export-components -- Provider 与 hook 同文件导出，保持包入口聚合
export function useTheme() {
  const [state, setState] = useState(() => {
    themeCore.init();
    return themeCore.getState();
  });

  useEffect(() => themeCore.subscribe(setState), []);

  return useMemo(
    () => ({
      themeId: state.themeId,
      themeName: getThemeName(state.themeId),
      mode: state.mode,
      isDark: state.mode === 'dark',
      isUserCustomMode: state.isUserCustomMode ?? false,
      /** 切换配色主题 */
      setTheme: (themeId: ThemeId) => themeCore.setTheme(themeId),
      /** 设置明暗模式 */
      setMode: (mode: ThemeMode) => themeCore.setMode(mode),
      /** 切换明暗模式 */
      toggleMode: () => themeCore.toggleMode(),
      /** 重置为按时间自动选择 */
      resetToAutoMode: () => themeCore.resetToAutoMode(),
      /** 读取当前 CSS 变量 */
      getCSSVars: () => themeCore.getCSSVariables(),
    }),
    [state],
  );
}

/** ThemeSwitcher 属性 */
export interface ThemeSwitcherProps {
  /** 紧凑尺寸（用于顶栏） */
  compact?: boolean;
}

/**
 * 统一切换组件：主题配色下拉 + 明暗切换按钮。
 *
 * @param props 组件属性
 * @returns 切换控件
 */
export function ThemeSwitcher({ compact = false }: ThemeSwitcherProps) {
  const { themeId, mode, setTheme, toggleMode } = useTheme();
  const options = AVAILABLE_THEMES.map((id) => ({ value: id, label: getThemeName(id) }));

  return (
    <Space size={compact ? 4 : 8}>
      <Select
        aria-label={themeText('theme.picker')}
        size={compact ? 'small' : 'middle'}
        value={themeId}
        options={options}
        style={{ width: compact ? 132 : 160 }}
        onChange={(value: ThemeId) => setTheme(value)}
      />
      <Tooltip title={mode === 'dark' ? themeText('theme.toLight') : themeText('theme.toDark')}>
        <Button
          size={compact ? 'small' : 'middle'}
          aria-label={themeText('theme.toggle')}
          onClick={toggleMode}
        >
          {mode === 'dark' ? themeText('theme.mode.light') : themeText('theme.mode.dark')}
        </Button>
      </Tooltip>
    </Space>
  );
}
