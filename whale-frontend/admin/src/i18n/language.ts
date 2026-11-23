// 语言状态：全部转出共享包 @bluewhale/whale-common-i18n（唯一实现）。
//
// 语言只认用户显式选择：localStorage 没有记录时固定中文，绝不根据
// navigator.language 猜测。浏览器语言与产品默认语言无关（en-US 浏览器用户
// 未主动切换却被显示英文是缺陷，bbec96db 曾因此在 CI 上集体超时），
// 且与后端 LocaleSupport.DEFAULT_LANGUAGE = zh-CN、网关注入的 X-Lang 保持一致。
//
// 键与事件名（whale-admin-lang / whale-ui-lang-change）现在只定义在共享包里：
// 27 个 2D 子应用与 3D 蓝鲸城都从这里取，各写一份就会出现"A 切了 B 不跟"。

export {
  DEFAULT_LANGUAGE,
  LANGUAGE_CHANGE_EVENT,
  LANGUAGE_STORAGE_KEY,
  broadcastLanguageChange,
  detectLanguage,
  normalizeLanguage,
  saveLanguage,
  subscribeLanguage,
  type Language,
} from '@bluewhale/whale-common-i18n';

/**
 * 读取当前语言（供非 React 层使用，如 HTTP 请求头）。
 *
 * <p>保留旧名：`src/api/client.ts` 等非组件模块按这个名字取语言注入 `X-Lang`，
 * 实现仍是共享包的 {@code detectUiLang}。</p>
 */
export { detectLanguage as getCurrentLanguage } from '@bluewhale/whale-common-i18n';
