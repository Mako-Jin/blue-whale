// 非组件模块的翻译入口：API 层、拦截器、纯函数模块拿不到 useI18n() 的 hook。
//
// 与 hook 的差别只有一处——语言在调用时现读，而不是订阅变化。
// 这对「一次操作弹一次窗」的场景正好：用户中途切了语言，下一次弹窗就是新语言。
// 实现见共享包 createTranslator：不缓存语言，也不读浏览器语言。

import { createTranslator } from '@bluewhale/whale-common-i18n';

import { messages, type MessageKey } from './messages';
import type { MessageVars } from './translate';

/**
 * 按当前界面语言翻译一条文案。
 *
 * @param key 文案键
 * @param vars 占位符参数
 * @returns 当前语言下的文案
 */
export const tt: (key: MessageKey, vars?: MessageVars) => string = createTranslator(messages);
