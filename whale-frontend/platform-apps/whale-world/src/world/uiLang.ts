// 蓝鲸城界面语言设施。
//
// 不自建语言状态：与 admin 的 LanguageSwitcher、基座 useUiLang 共用
// @bluewhale/whale-auth 的 localStorage 键与变更广播，避免子应用中英混杂。
// 语言只认用户显式选择：无记录时固定中文，绝不读 navigator.language
// （浏览器语言不等于业务语言，en-US 环境的 CI 会因此集体看到英文）。

import {
  detectUiLang,
  saveUiLang,
  subscribeUiLang,
  type UiLang,
} from '@bluewhale/whale-auth';

/** 城内受支持的语言（与 admin 的 Language 同构） */
export type WorldLanguage = UiLang;

/**
 * 读取当前界面语言。
 *
 * @returns 用户显式选择的语言；无记录时固定中文
 */
export function getUiLanguage(): WorldLanguage {
  return detectUiLang();
}

/**
 * 切换界面语言：写入共享偏好并广播，让 admin 与基座同步跟随。
 *
 * @param language 目标语言
 */
export function setUiLanguage(language: WorldLanguage): void {
  saveUiLang(language);
}

/**
 * 订阅语言变化（同窗口广播 + 跨标签页 storage）。
 *
 * @param listener 语言变化回调
 * @returns 取消订阅函数
 */
export function subscribeUiLanguage(listener: (language: WorldLanguage) => void): () => void {
  return subscribeUiLang(listener);
}

/**
 * 传给 formatValue / formatKpiValue 的 locale 串。
 *
 * @returns 当前语言标签
 */
export function currentLocale(): string {
  return getUiLanguage();
}

/**
 * 概览请求的语言头，口径与 @bluewhale/http 客户端一致。
 *
 * X-Lang 由网关注入且服务端优先读取，Accept-Language 作为标准协商头同时带上；
 * 两个头必须是同一个语言，不能一边中文一边英文。
 *
 * @returns 语言请求头
 */
export function languageHeaders(): Record<string, string> {
  const language = getUiLanguage();
  return { 'X-Lang': language, 'Accept-Language': language };
}

/**
 * HUD 切换按钮的短文案（按钮本身不参与文案翻译，避免切换时自己也变）。
 *
 * @param language 当前语言
 * @returns 按钮文字
 */
export function languageButtonText(language: WorldLanguage): string {
  return language === 'en-US' ? 'EN' : '中';
}
