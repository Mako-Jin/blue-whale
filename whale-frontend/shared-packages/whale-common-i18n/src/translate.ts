/**
 * 翻译核心：占位符替换 + 英文缺键回落中文。
 *
 * <p>两条不变量：</p>
 * <ul>
 *   <li><b>永不返回空串</b>：键不存在时返回键本身、英文缺失时回落中文。
 *       界面上出现 {@code user.col.username} 一眼能看出是词典漏了，
 *       出现空白只会被当成布局问题排查半天。</li>
 *   <li><b>占位符缺参保留原样</b>：`{name}` 没传时保留 `{name}`，
 *       不渲染成 `undefined`；参数是 0 / 空串时照常替换（0 是合法值）。</li>
 * </ul>
 */

import { detectLanguage } from './language';
import type { Dictionary, Language, MessageVars } from './types';

/**
 * 按指定语言翻译一条文案。
 *
 * @param dictionary 词典
 * @param language 目标语言
 * @param key 文案键
 * @param vars 占位符参数（`{name}` 形式）
 * @returns 翻译结果；英文缺失时回落中文，键不存在时返回键本身
 */
export function translateWith(
  dictionary: Dictionary,
  language: Language,
  key: string,
  vars?: MessageVars,
): string {
  const template = dictionary[language][key] ?? dictionary['zh-CN'][key] ?? key;
  if (!vars) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (matched, name: string) =>
    vars[name] === undefined ? matched : String(vars[name]),
  );
}

/**
 * 造一个"按当前语言翻译"的函数，供非组件模块（API 层、拦截器、纯函数）使用。
 *
 * <p>语言在调用时现读，不订阅变化——这对"一次操作弹一次提示"的场景正好：
 * 用户中途切了语言，下一次提示就是新语言。</p>
 *
 * @param dictionary 词典
 * @returns 翻译函数
 */
export function createTranslator<T extends Record<string, string>>(
  dictionary: Dictionary<T>,
): (key: keyof T & string, vars?: MessageVars) => string {
  return (key, vars) => translateWith(dictionary, detectLanguage(), key as string, vars);
}
