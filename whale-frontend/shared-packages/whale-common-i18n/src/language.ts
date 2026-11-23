/**
 * 语言偏好：全部转出 `@bluewhale/whale-auth` 的唯一实现。
 *
 * <p>这里刻意不重新实现一遍读写——重复实现的代价是两套 localStorage 键、
 * 两个广播事件名，基座与子应用互相收不到切换。<b>统一从这一处取 API，
 * 应用层不要直接 import whale-auth 的语言工具。</b></p>
 */

export {
  DEFAULT_UI_LANG as DEFAULT_LANGUAGE,
  UI_LANG_CHANGE_EVENT as LANGUAGE_CHANGE_EVENT,
  UI_LANG_STORAGE_KEY as LANGUAGE_STORAGE_KEY,
  broadcastUiLangChange as broadcastLanguageChange,
  detectUiLang as detectLanguage,
  normalizeUiLang as normalizeLanguage,
  saveUiLang as saveLanguage,
  subscribeUiLang as subscribeLanguage,
  type UiLang,
} from '@bluewhale/whale-auth';

/** 语言切换按钮上显示的自称：任何语言下都写「中文 / English」 */
export const LANGUAGE_LABELS = [
  { value: 'zh-CN', label: '中文' },
  { value: 'en-US', label: 'English' },
] as const;
