/**
 * 前端 i18n 的公共类型与词典声明工具。
 *
 * <p><b>为什么要有这个包：</b>后台 admin 早就有一套 i18n（Provider + hook + 词表），
 * 但 27 个 2D 业务子应用一个都没有。让每个应用各抄一套的后果不是"多写代码"，
 * 而是语言键、持久化键、切换广播三处各自漂移——A 应用切了语言，B 应用不跟；
 * C 应用把偏好写到另一个 localStorage 键，网关拿到的 X-Lang 与界面不一致。
 * 所以契约（键集合、语言来源、广播事件、antd 同步）统一放在这里，
 * 各应用只提供自己的词表。</p>
 */

/** 受支持的界面语言 */
export type Language = 'zh-CN' | 'en-US';

/** 模板占位符参数 */
export type MessageVars = Record<string, string | number>;

/**
 * 一份完整词典：中文为键集合基线，英文必须逐键覆盖。
 *
 * <p>用泛型而不是 `Record<string, string>`，是为了让 `t('user.col.username')`
 * 在编译期就拦住拼错的键——键集合来自中文表的字面量类型。</p>
 */
export interface Dictionary<T extends Record<string, string> = Record<string, string>> {
  'zh-CN': T;
  'en-US': Record<keyof T & string, string>;
}

/** 单个文案模块（与 defineMessages 的返回值一致） */
export interface MessageModule<T extends Record<string, string>> {
  /** 中文文案（键集合基线） */
  zh: T;
  /** 英文文案（键必须与中文完全一致） */
  en: Record<keyof T & string, string>;
}

/**
 * 声明一个文案模块，编译期校验英文键与中文键一一对应。
 *
 * @param zh 中文文案
 * @param en 英文文案
 * @returns 文案模块
 */
export function defineMessages<T extends Record<string, string>>(
  zh: T,
  en: Record<keyof T & string, string>,
): MessageModule<T> {
  return { zh, en };
}
