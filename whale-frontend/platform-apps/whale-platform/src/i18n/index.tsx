/* eslint-disable react-refresh/only-export-components -- Provider 与 hook / 切换组件同文件导出，保持 i18n 入口聚合 */

// 基座 i18n 入口：机制来自共享包 @bluewhale/whale-common-i18n，
// 本文件只绑定本应用的词典，外加顶栏语言切换器。

import { createI18n, LANGUAGE_LABELS, type Language } from '@bluewhale/whale-common-i18n';
import { Select } from 'antd';

import { dictionary } from './messages';

const i18n = createI18n(dictionary);

/** 国际化提供者（含 html lang / dayjs 同步、跨应用语言广播订阅） */
export const I18nProvider = i18n.I18nProvider;

/** 读取当前语言与翻译函数 */
export const useI18n = i18n.useI18n;

/** antd 语言提供者：日期、分页、空态等内置文案随之切换 */
export const AntdLocaleProvider = i18n.AntdLocaleProvider;

/**
 * 顶栏语言切换器。
 *
 * <p>基座与子应用共享同一偏好（{@code whale-admin-lang} + 语言广播），在基座切完
 * 子应用会跟着变；下拉项用共享包的 {@code LANGUAGE_LABELS}——语言自称在任何语言
 * 下都写「中文 / English」，译成 "Chinese" 反而让中文用户认不出自己的语言。</p>
 *
 * @returns 语言下拉框
 */
export function LanguageSwitcher() {
  const { language, setLanguage, t } = useI18n();
  return (
    <Select<Language>
      aria-label={t('common.language')}
      size="small"
      value={language}
      style={{ width: 96 }}
      onChange={(value) => setLanguage(value)}
      options={LANGUAGE_LABELS.map((item) => ({ value: item.value, label: item.label }))}
    />
  );
}
