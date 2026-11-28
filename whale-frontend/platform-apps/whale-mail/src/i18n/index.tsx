/* eslint-disable react-refresh/only-export-components -- Provider 与 hook / 切换组件同文件导出，保持 i18n 入口聚合 */

// 邮箱子应用 i18n 入口：机制（Provider / hook / 语言偏好闭环）全部来自共享包
// @bluewhale/whale-common-i18n，本文件只绑定本应用的词典与用户配置网关。
//
// 邮箱自带顶栏语言切换器（不依赖基座顶栏），所以落库闭环要在这里接一份：
// 切换写 `ui.locale`，登录后按服务端值校正，换设备登录语言才跟着账号走。

import {
  createI18n,
  createLocalePreference,
  LANGUAGE_LABELS,
  type Language,
} from '@bluewhale/whale-common-i18n';
import { Select } from 'antd';

import { listUserConfig, saveUserConfig } from '../api/userConfig';
import { dictionary } from './messages';

const i18n = createI18n(dictionary);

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

/** 登录后校对服务端语言偏好（挂在已登录的 MailLayout，登录页不挂） */
export const LocalePreferenceSync = localePreference.LocalePreferenceSync;

/** 把语言选择写入服务端（失败不阻断本地切换） */
export const persistLocale = localePreference.persistLocale;

/**
 * 顶栏语言切换器。
 *
 * <p>下拉项用共享包的 {@code LANGUAGE_LABELS}——语言自称在任何语言下都写
 * 「中文 / English」，译成 "Chinese" 反而让中文用户认不出自己的语言。</p>
 *
 * @returns 语言下拉框
 */
export function LanguageSwitcher() {
  const { language, setLanguage, t } = useI18n();
  return (
    <Select<Language>
      aria-label={t('layout.lang.label')}
      size="small"
      value={language}
      style={{ width: 96 }}
      onChange={(value) => {
        setLanguage(value);
        // 落库 ui.locale：跨设备一致，并供通知 / 异步文案按用户语言渲染
        void persistLocale(value);
      }}
      options={LANGUAGE_LABELS.map((item) => ({ value: item.value, label: item.label }))}
    />
  );
}
