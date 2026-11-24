// 非组件模块的翻译出口：helper / API catch / 校验器不能在 React 树里用 hook，
// 这里每次调用都现读当前语言，避免把文案冻在首屏。

import { createTranslator } from '@bluewhale/whale-common-i18n';

import { dictionary } from './messages';

/** 按当前界面语言翻译一条文案（现读，不订阅） */
export const tt = createTranslator(dictionary);
