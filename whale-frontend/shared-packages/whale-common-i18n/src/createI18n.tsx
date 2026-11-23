/**
 * 按词典造一套 Provider / hook：`createI18n(dictionary)`。
 *
 * <p>每个应用只调用一次，拿到自己的 `I18nProvider` / `useI18n` / `AntdLocaleProvider`。
 * 键的类型从词典推断，`t('user.col.usernmae')` 这种拼写错误在编译期就报错，
 * 不用等到界面上出现生键。</p>
 *
 * <p>三个容易漏的细节：</p>
 * <ul>
 *   <li><b>订阅广播</b>：语言可能被别的子应用或基座切换（同一 window 的
 *       {@code whale-ui-lang-change} 事件），只写 state 不订阅会出现"顶栏显示英文、
 *       本应用仍是中文"；</li>
 *   <li><b>首次不持久化</b>：挂载时用户并没有做选择，此时写 localStorage 会把
 *       默认值固化成"用户偏好"，之后改默认值再也回不来；</li>
 *   <li><b>同步 dayjs 与 html lang</b>：日期格式、分页内置文案、无障碍朗读都跟着语言走。</li>
 * </ul>
 */

import { ConfigProvider } from 'antd';
import dayjs from 'dayjs';
import 'dayjs/locale/zh-cn';
import 'dayjs/locale/en';
import zhCN from 'antd/locale/zh_CN';
import enUS from 'antd/locale/en_US';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { detectLanguage, saveLanguage, subscribeLanguage } from './language';
import { translateWith } from './translate';
import type { Dictionary, Language, MessageVars } from './types';

/** 从配置读取 antd 语言包（分页、日期、空态等内置文案随之切换） */
export function getAntdLocale(language: Language) {
  return language === 'en-US' ? enUS : zhCN;
}

/** Provider 内部上下文（键类型由词典推断） */
interface I18nContextValue<Key extends string> {
  /** 当前语言 */
  language: Language;
  /** 切换语言（持久化 + 广播，其他应用与基座同步跟随） */
  setLanguage: (language: Language) => void;
  /** 翻译函数 */
  t: (key: Key, vars?: MessageVars) => string;
}

/**
 * 按词典造一套 i18n 设施。
 *
 * @param dictionary 词典（中文为键集合基线）
 * @returns Provider、hook 与 antd locale Provider
 */
export function createI18n<T extends Record<string, string>>(dictionary: Dictionary<T>) {
  type Key = keyof T & string;

  const Context = createContext<I18nContextValue<Key> | null>(null);

  /**
   * 国际化提供者：初始化语言并同步 html lang 与 dayjs locale。
   *
   * @param props 组件属性
   * @returns 国际化上下文包裹后的子树
   */
  function I18nProvider({ children }: { children: ReactNode }) {
    const [language, setLanguageState] = useState<Language>(() => detectLanguage());

    // 只同步展示层，不写 localStorage：首次挂载时用户并未主动选语言
    useEffect(() => {
      document.documentElement.lang = language;
      dayjs.locale(language === 'en-US' ? 'en' : 'zh-cn');
    }, [language]);

    // 其他应用或基座切换语言时跟随（同一 window 的自定义事件 + 跨标签页 storage）
    useEffect(() => subscribeLanguage(setLanguageState), []);

    const setLanguage = useCallback((next: Language) => {
      // 先本地生效再持久化广播：广播会绕回上面的订阅再 set 一次同值，React 会直接
      // bailout，但这样不依赖"事件一定派发成功"——localStorage 被禁时仍要能切语言
      setLanguageState(next);
      saveLanguage(next);
    }, []);

    const value = useMemo<I18nContextValue<Key>>(
      () => ({
        language,
        setLanguage,
        t: (key, vars) => translateWith(dictionary, language, key, vars),
      }),
      [language, setLanguage],
    );

    return <Context.Provider value={value}>{children}</Context.Provider>;
  }

  /**
   * 读取国际化上下文。
   *
   * @returns 当前语言、切换方法与翻译函数
   * @throws Error 在 I18nProvider 之外使用时抛出（开发者错误）
   */
  function useI18n(): I18nContextValue<Key> {
    const context = useContext(Context);
    if (!context) {
      throw new Error('useI18n must be used inside an I18nProvider');
    }
    return context;
  }

  /**
   * antd 语言提供者：把当前语言同步到 ConfigProvider。
   *
   * @param props 组件属性
   * @returns 带 locale 的 ConfigProvider 子树
   */
  function AntdLocaleProvider({ children }: { children: ReactNode }) {
    const { language } = useI18n();
    return <ConfigProvider locale={getAntdLocale(language)}>{children}</ConfigProvider>;
  }

  return { I18nProvider, useI18n, AntdLocaleProvider, dictionary };
}
