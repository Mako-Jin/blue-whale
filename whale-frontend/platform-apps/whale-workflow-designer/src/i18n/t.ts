// 非组件模块翻译出口：API 层、hooks、状态标签与纯函数不在 React 树里用 hook，
// 这里每次调用都现读当前语言，避免把文案冻在首屏。

import { createTranslator } from '@bluewhale/whale-common-i18n';

import { dictionary } from './messages';

/** 按当前界面语言翻译一条文案（现读，不订阅） */
export const tt = createTranslator(dictionary);
