/**
 * `createI18n` 行为测试：Provider / hook 契约、语言切换的两条路径（本应用主动切、
 * 其他应用广播）、以及 antd locale 同步。
 *
 * <p>这几个用例挡的是历史上真实踩过的坑：</p>
 * <ul>
 *   <li>只写 state 不订阅广播 → 基座切了语言，本应用还是中文；</li>
 *   <li>setLanguage 只 save 不 setState、又恰好在 localStorage 被禁的环境 →
 *       界面完全不动；</li>
 *   <li>ConfigProvider 没跟着语言换 → 分页"共 3 条"、空态"暂无数据"漏成中文。</li>
 * </ul>
 */

import { Empty } from 'antd';
import { act, render, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createI18n } from './createI18n';
import { LANGUAGE_CHANGE_EVENT, LANGUAGE_STORAGE_KEY, saveLanguage } from './language';

const { I18nProvider, useI18n, AntdLocaleProvider } = createI18n({
  'zh-CN': { 'home.title': '首页', 'home.greet': '你好，{name}' },
  'en-US': { 'home.title': 'Home', 'home.greet': 'Hello, {name}' },
});

const wrapper = ({ children }: { children: ReactNode }) => <I18nProvider>{children}</I18nProvider>;

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  window.localStorage.clear();
});

describe('useI18n', () => {
  it('默认中文（不跟随浏览器语言）', () => {
    const { result } = renderHook(() => useI18n(), { wrapper });
    expect(result.current.language).toBe('zh-CN');
    expect(result.current.t('home.title')).toBe('首页');
  });

  it('在 Provider 外使用时抛出可定位的开发者错误', () => {
    // React 会把渲染期异常打一遍 error log，静音掉免得污染输出
    const originalError = console.error;
    console.error = () => undefined;
    try {
      expect(() => renderHook(() => useI18n())).toThrow(
        'useI18n must be used inside an I18nProvider',
      );
    } finally {
      console.error = originalError;
    }
  });
});

describe('切换语言', () => {
  it('setLanguage 立即改文案、写 localStorage 并广播', () => {
    const events: string[] = [];
    const onLang = (event: Event) => {
      events.push((event as CustomEvent<string>).detail);
    };
    window.addEventListener(LANGUAGE_CHANGE_EVENT, onLang);

    try {
      const { result } = renderHook(() => useI18n(), { wrapper });
      act(() => {
        result.current.setLanguage('en-US');
      });

      expect(result.current.language).toBe('en-US');
      expect(result.current.t('home.title')).toBe('Home');
      expect(result.current.t('home.greet', { name: 'admin' })).toBe('Hello, admin');
      expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en-US');
      // 广播是基座与其他子应用跟随的唯一途径，不能只在 state 里改
      expect(events).toEqual(['en-US']);
    } finally {
      window.removeEventListener(LANGUAGE_CHANGE_EVENT, onLang);
    }
  });

  it('其他应用广播切换时本应用跟随（同一 window 的 qiankun 场景）', () => {
    const { result } = renderHook(() => useI18n(), { wrapper });
    expect(result.current.language).toBe('zh-CN');

    // 模拟基座/别的子应用调用 saveLanguage：state 里没动过，靠订阅收事件
    act(() => {
      saveLanguage('en-US');
    });

    expect(result.current.language).toBe('en-US');
    expect(result.current.t('home.title')).toBe('Home');
  });

  it('挂载时不写 localStorage（不把默认值固化成用户偏好）', () => {
    renderHook(() => useI18n(), { wrapper });
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBeNull();
  });

  it('同步 document.documentElement.lang', () => {
    const { result } = renderHook(() => useI18n(), { wrapper });
    expect(document.documentElement.lang).toBe('zh-CN');
    act(() => {
      result.current.setLanguage('en-US');
    });
    expect(document.documentElement.lang).toBe('en-US');
  });
});

describe('AntdLocaleProvider', () => {
  // 用 selector 定位到文案节点：antd 的 Empty 父容器 textContent 与子节点相同，
  // 裸 getByText 会命中两个元素
  const renderEmpty = (lang: 'zh-CN' | 'en-US') => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    return render(
      <I18nProvider>
        <AntdLocaleProvider>
          <Empty />
        </AntdLocaleProvider>
      </I18nProvider>,
    );
  };
  const descriptionText = () =>
    document.querySelector('.ant-empty-description')?.textContent ?? '';

  it('中文态渲染 antd 中文内置文案', () => {
    renderEmpty('zh-CN');
    expect(descriptionText()).toBe('暂无数据');
  });

  it('英文态渲染 antd 英文内置文案（内置文案不能漏成中文）', () => {
    renderEmpty('en-US');
    expect(descriptionText()).toBe('No data');
  });
});
