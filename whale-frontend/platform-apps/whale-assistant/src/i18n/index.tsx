/* eslint-disable react-refresh/only-export-components -- Provider 与 hook 同文件导出，保持 i18n 入口聚合 */

// AI 助手子应用 i18n 入口：机制来自共享包 @bluewhale/whale-common-i18n，
// 本文件只绑定本应用的词典。
//
// 不在这里放语言切换器：本应用只作为基座子应用运行，顶栏切换器在基座；
// 共享包的广播订阅会让本应用跟随，重复放一个下拉框反而出现两处语言入口。

import { createI18n } from '@bluewhale/whale-common-i18n';

import { dictionary } from './messages';

const i18n = createI18n(dictionary);

/** 国际化提供者（含 html lang / dayjs 同步、跨应用语言广播订阅） */
export const I18nProvider = i18n.I18nProvider;

/** 读取当前语言与翻译函数 */
export const useI18n = i18n.useI18n;

/** antd 语言提供者：日期、分页、空态等内置文案随之切换 */
export const AntdLocaleProvider = i18n.AntdLocaleProvider;
