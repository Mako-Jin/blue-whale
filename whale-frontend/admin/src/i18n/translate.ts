// 文案翻译：实现在共享包，这里只把本应用的词典绑定进去。
//
// 保留 `translate(language, key, vars)` 这个显式传语言的签名（单测与少数
// 需要"按指定语言渲染"的场景在用）；现读语言的版本见 t.ts 的 tt()。

import { translateWith, type Language, type MessageVars } from '@bluewhale/whale-common-i18n';
import { messages, type MessageKey } from './messages';

export type { MessageVars };

/**
 * 翻译指定键。
 *
 * @param language 目标语言
 * @param key 文案键
 * @param vars 占位符参数，占位形式 `{name}`
 * @returns 翻译结果；英文缺该键时回落中文，键不存在时返回键本身（永不返回空串）
 */
export function translate(language: Language, key: MessageKey, vars?: MessageVars): string {
  return translateWith(messages, language, key, vars);
}
