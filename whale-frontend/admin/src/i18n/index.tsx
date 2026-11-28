/* eslint-disable react-refresh/only-export-components -- Provider 与 hook / 切换组件同文件导出，保持 i18n 入口聚合 */

// 后台 i18n 入口：机制（Provider / hook / antd 同步 / 语言偏好闭环）全部来自共享包
// @bluewhale/whale-common-i18n，本文件只负责把后台的词典与用户配置网关绑上去。
//
// 语言偏好闭环（切换落库 + 登录后同步）自 2026-11-28 由各应用自建改为共享包统一，
// 否则 admin / 基座 / 子应用各写一遍，失败语义与键名迟早漂移。

import { createI18n, createLocalePreference, type Language } from '@bluewhale/whale-common-i18n';
import { Select } from 'antd';

import { listUserConfig, saveUserConfig } from '../api/userConfig';
import { messages } from './messages';

export { getAntdLocale } from '@bluewhale/whale-common-i18n';

const i18n = createI18n(messages);

/** 国际化提供者（含 html lang / dayjs 同步、跨应用语言广播订阅） */
export const I18nProvider = i18n.I18nProvider;

/** 读取当前语言与翻译函数 */
export const useI18n = i18n.useI18n;

/** antd 语言提供者：日期、分页、空态等内置文案随之切换 */
export const AntdLocaleProvider = i18n.AntdLocaleProvider;

/** 语言偏好闭环：切换写 `ui.locale`，登录后以服务端值为准 */
const localePreference = createLocalePreference(i18n.useI18n, {
  list: (prefix) => listUserConfig(prefix),
  save: (configKey, configValue) => saveUserConfig(configKey, configValue),
});

/** 登录后校对服务端语言偏好（挂在已登录的 AdminLayout，登录页不挂） */
export const LocalePreferenceSync = localePreference.LocalePreferenceSync;

/** 把语言选择写入服务端（失败不阻断本地切换） */
export const persistLocale = localePreference.persistLocale;

/**
 * 顶栏语言切换器。
 *
 * @returns 语言下拉框
 */
export function LanguageSwitcher() {
  const { language, setLanguage, t } = useI18n();
  return (
    <Select
      aria-label={t('language.label')}
      size="small"
      value={language}
      style={{ width: 96 }}
      onChange={(value: Language) => {
        setLanguage(value);
        // 落库 ui.locale：跨设备一致，并供通知/异步文案按用户语言渲染
        void persistLocale(value);
      }}
      options={[
        { value: 'zh-CN', label: t('language.zh-CN') },
        { value: 'en-US', label: t('language.en-US') },
      ]}
    />
  );
}
