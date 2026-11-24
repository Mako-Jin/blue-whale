// 语言偏好的服务端闭环：切换即写入用户配置 ui.locale。
//
// localStorage 只负责首屏快速生效；跨设备一致性与通知/异步文案（消费端按
// user.locale 渲染）依赖服务端值。写入失败不阻断本地切换——离线或后端异常时
// 界面仍要能切语言，下次切换或登录同步再补写。

import { listUserConfig, saveUserConfig } from '../api/userConfig';
import { LANGUAGE_STORAGE_KEY, normalizeLanguage, type Language } from './language';

/** 用户配置键：与后端 UserConfigKeys.UI_LOCALE 保持一致 */
export const UI_LOCALE_CONFIG_KEY = 'ui.locale';

/** 把用户显式选择写入服务端；失败只吞掉，不打断切换 */
export async function persistLocale(language: Language): Promise<void> {
  try {
    await saveUserConfig(UI_LOCALE_CONFIG_KEY, language);
  } catch {
    // 本地已生效，失败留给下次切换或登录同步重试
  }
}

/** 读取服务端语言偏好；未配置、非法值或请求失败时返回 null */
export async function loadRemoteLocale(): Promise<Language | null> {
  const items = await listUserConfig(UI_LOCALE_CONFIG_KEY);
  const matched = items.find((item) => item.configKey === UI_LOCALE_CONFIG_KEY);
  return normalizeLanguage(matched?.configValue ?? null);
}

/** 本地是否存在用户显式选择（用于首次登录上提，避免把默认中文固化成偏好） */
export function hasExplicitLocalLocale(): boolean {
  return normalizeLanguage(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)) !== null;
}
