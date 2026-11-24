/* eslint-disable react-refresh/only-export-components -- Provider 与 hook / 切换组件同文件导出，保持 i18n 入口聚合 */

// 后台 i18n 入口：机制（Provider / hook / antd 同步）全部来自共享包
// @bluewhale/whale-common-i18n，本文件只负责把后台的词典绑上去，外加带业务
// 词典的顶栏切换器。27 个 2D 子应用按同一模板接自己的词表即可。

import { createI18n, type Language } from '@bluewhale/whale-common-i18n';
import { Select } from 'antd';

import { messages } from './messages';
import { persistLocale } from './localePreference';

export { getAntdLocale } from '@bluewhale/whale-common-i18n';

const i18n = createI18n(messages);

/** 国际化提供者（含 html lang / dayjs 同步、跨应用语言广播订阅） */
export const I18nProvider = i18n.I18nProvider;

/** 读取当前语言与翻译函数 */
export const useI18n = i18n.useI18n;

/** antd 语言提供者：日期、分页、空态等内置文案随之切换 */
export const AntdLocaleProvider = i18n.AntdLocaleProvider;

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
