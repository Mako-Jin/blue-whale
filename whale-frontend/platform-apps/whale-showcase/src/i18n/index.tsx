/* eslint-disable react-refresh/only-export-components -- Provider 与 hook 同文件导出，保持 i18n 入口聚合 */

// 三维展示场景 i18n 入口：机制来自共享包，本文件只绑定本应用词典。
// 独立站点没有基座切换器，语言按钮在本应用 HUD 里，走共享包广播。

import { createI18n } from '@bluewhale/whale-common-i18n';

import { dictionary } from './messages';

const i18n = createI18n(dictionary);

/** 国际化提供者（含 html lang / dayjs 同步、跨应用语言广播订阅） */
export const I18nProvider = i18n.I18nProvider;

/** 读取当前语言、翻译函数与切换函数 */
export const useI18n = i18n.useI18n;

/** antd 语言提供者（本应用无 antd 界面，保留出口以对齐其他应用的结构） */
export const AntdLocaleProvider = i18n.AntdLocaleProvider;
