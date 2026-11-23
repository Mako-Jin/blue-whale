// 语言设施单测：钉死"与 admin 共用偏好、不读浏览器语言、请求头两侧同语言"。
// 浏览器语言故意设成 en-US，若实现偷读 navigator.language，下面用例会立刻失败。

import { afterEach, describe, expect, it, vi } from 'vitest';

import { UI_LANG_CHANGE_EVENT, UI_LANG_STORAGE_KEY } from '@bluewhale/whale-auth';
import {
  currentLocale,
  getUiLanguage,
  languageButtonText,
  languageHeaders,
  setUiLanguage,
  subscribeUiLanguage,
} from './uiLang';

type Listener = (event: Event) => void;

function stubEnvironment(stored: string | null) {
  const store = new Map<string, string>();
  if (stored) {
    store.set(UI_LANG_STORAGE_KEY, stored);
  }
  const setItem = vi.fn((key: string, value: string) => {
    store.set(key, value);
  });
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem,
  });

  const listeners = new Map<string, Set<Listener>>();
  const addEventListener = vi.fn((type: string, listener: Listener) => {
    if (!listeners.has(type)) {
      listeners.set(type, new Set());
    }
    listeners.get(type)!.add(listener);
  });
  const removeEventListener = vi.fn((type: string, listener: Listener) => {
    listeners.get(type)?.delete(listener);
  });
  const dispatchEvent = vi.fn((event: Event) => {
    listeners.get(event.type)?.forEach((listener) => listener(event));
    return true;
  });
  vi.stubGlobal('window', { addEventListener, removeEventListener, dispatchEvent });
  vi.stubGlobal('navigator', { language: 'en-US', languages: ['en-US', 'en'] });

  return { store, setItem, listeners, dispatchEvent };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('getUiLanguage', () => {
  it('无显式选择时固定中文，忽略浏览器 en-US', () => {
    stubEnvironment(null);
    expect(getUiLanguage()).toBe('zh-CN');
    expect(currentLocale()).toBe('zh-CN');
    expect(languageButtonText(getUiLanguage())).toBe('中');
  });

  it('读共享偏好键并宽松归一化（en-GB → en-US）', () => {
    stubEnvironment('en-GB');
    expect(getUiLanguage()).toBe('en-US');
    expect(languageButtonText(getUiLanguage())).toBe('EN');
  });
});

describe('languageHeaders', () => {
  it('两个头始终是同一个语言', () => {
    stubEnvironment(null);
    expect(languageHeaders()).toEqual({
      'X-Lang': 'zh-CN',
      'Accept-Language': 'zh-CN',
    });

    setUiLanguage('en-US');
    expect(languageHeaders()).toEqual({
      'X-Lang': 'en-US',
      'Accept-Language': 'en-US',
    });
  });
});

describe('setUiLanguage', () => {
  it('写共享 localStorage 键并广播给 admin / 基座', () => {
    const env = stubEnvironment(null);
    setUiLanguage('en-US');

    expect(env.store.get(UI_LANG_STORAGE_KEY)).toBe('en-US');
    expect(env.setItem).toHaveBeenCalledWith(UI_LANG_STORAGE_KEY, 'en-US');
    expect(env.dispatchEvent).toHaveBeenCalledOnce();
    const event = env.dispatchEvent.mock.calls[0][0] as CustomEvent<string>;
    expect(event.type).toBe(UI_LANG_CHANGE_EVENT);
    expect(event.detail).toBe('en-US');
  });
});

describe('subscribeUiLanguage', () => {
  it('收到同窗口广播后回调，取消订阅后不再回调', () => {
    stubEnvironment(null);
    const listener = vi.fn();
    const unsubscribe = subscribeUiLanguage(listener);

    window.dispatchEvent(new CustomEvent(UI_LANG_CHANGE_EVENT, { detail: 'en-US' }));
    expect(listener).toHaveBeenCalledWith('en-US');

    unsubscribe();
    window.dispatchEvent(new CustomEvent(UI_LANG_CHANGE_EVENT, { detail: 'zh-CN' }));
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('跨标签页修改共享键也能跟随', () => {
    stubEnvironment(null);
    setUiLanguage('en-US'); // 另一个标签页已经把偏好写进 localStorage
    const listener = vi.fn();
    const unsubscribe = subscribeUiLanguage(listener);

    // node 环境没有 StorageEvent 构造器：事件对象手工补 key 即可
    const event = new Event('storage') as StorageEvent;
    Object.defineProperty(event, 'key', { value: UI_LANG_STORAGE_KEY });
    window.dispatchEvent(event);
    expect(listener).toHaveBeenCalledWith('en-US');
    unsubscribe();
  });
});
