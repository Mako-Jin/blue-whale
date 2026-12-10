// 非组件场景的翻译出口：API 兜底、数据层 toast/日志、WS 重连日志用 tt。
//
// 这些文案都在 useCallback / setInterval 里，换成 useI18n().t 会把订阅带进依赖数组，
// 回调被反复重建；tt() 调用时现读语言，不订阅。

import { createTranslator } from '@bluewhale/whale-common-i18n';

import { dictionary } from './messages';

/** 按当前界面语言翻译一条文案（现读，不订阅） */
export const tt = createTranslator(dictionary);
