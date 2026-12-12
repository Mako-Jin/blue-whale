/* eslint-disable react-refresh/only-export-components -- Provider 与 hook 同文件导出，保持 i18n 入口聚合 */

// 鲸眼 BI 的 i18n 入口：机制来自共享包，本文件只绑定本应用词典。
// 语言偏好、持久化键与广播全部复用共享包（底层是 whale-auth 的唯一实现），不自建键。

import { createI18n } from '@bluewhale/whale-common-i18n';

import { dictionary } from './messages';

export type { MessageKey, Translate } from './messages';

const i18n = createI18n(dictionary);

/** 国际化提供者（含 html lang / dayjs 同步、跨应用语言广播订阅） */
export const I18nProvider = i18n.I18nProvider;

/** 读取当前语言与翻译函数 */
export const useI18n = i18n.useI18n;

/** antd 语言提供者：日期、分页、空态等内置文案随之切换 */
export const AntdLocaleProvider = i18n.AntdLocaleProvider;
