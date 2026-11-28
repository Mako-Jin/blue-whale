/**
 * 前端 i18n 公共包入口。
 *
 * <p>应用侧只需要三步：</p>
 * <ol>
 *   <li>`defineMessages(zh, en)` 写自己的词表模块；</li>
 *   <li>`createI18n({ 'zh-CN': {...}, 'en-US': {...} })` 造 Provider / hook；</li>
 *   <li>组件内 `useI18n().t(key)`，非组件模块用 `createTranslator(dictionary)(key)`。</li>
 * </ol>
 *
 * <p>语言偏好、持久化键、广播事件、antd / dayjs 同步全部在本包内统一，
 * 应用层不要再自己读写 localStorage 或监听浏览器语言。</p>
 */

export * from './types';
export * from './language';
export * from './localePreference';
export * from './translate';
export * from './createI18n';
export * from './documentTitle';
