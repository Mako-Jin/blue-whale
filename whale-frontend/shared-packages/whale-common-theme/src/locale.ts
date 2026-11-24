// 主题包的界面文案与配色名称（中英）。
//
// 为什么主题包也要有自己的文案表：`ThemeSwitcher` 是基座顶栏与其他子应用共用的
// 控件，它的「暗色 / 亮色」与七个配色名会出现在每一个应用的标题栏上。它藏在共享包
// 里，应用侧的门禁扫不到（门禁只扫应用 src 与 whale-ui），于是英文界面里唯独这个小
// 控件还写着中文，而且要贴着屏幕才看得出。
//
// 语言来源与 `whale-ui` 的 `chromeText()` 同口径：读 `@bluewhale/whale-auth` 的
// 当前偏好（**不读 navigator.language**，否则 en-US 浏览器用户会被强行英文化），
// 调用方每次渲染现读——语言切换会让整棵树重渲染，函数式读取足够，不需要订阅。

import { detectUiLang, type UiLang } from '@bluewhale/whale-auth';

/** 主题控件文案（中文基线，同时作为键） */
const ZH = {
  'theme.picker': '选择主题',
  'theme.toggle': '切换明暗模式',
  'theme.mode.dark': '暗色',
  'theme.mode.light': '亮色',
  'theme.toLight': '切换到亮色',
  'theme.toDark': '切换到暗色',
} as const;

/** 主题控件文案键 */
export type ThemeTextKey = keyof typeof ZH;

/** 英文文案：键集合由中文基线在编译期约束，漏一条 tsc 直接报错 */
const EN: Record<ThemeTextKey, string> = {
  'theme.picker': 'Select theme',
  'theme.toggle': 'Toggle light or dark',
  'theme.mode.dark': 'Dark',
  'theme.mode.light': 'Light',
  'theme.toLight': 'Switch to light',
  'theme.toDark': 'Switch to dark',
};

/**
 * 取主题控件文案。
 *
 * @param key 文案键
 * @param lang 目标语言；缺省读当前界面偏好
 * @returns 对应语言的文案
 */
export function themeText(key: ThemeTextKey, lang: UiLang = detectUiLang()): string {
  return lang === 'en-US' ? EN[key] : ZH[key];
}
