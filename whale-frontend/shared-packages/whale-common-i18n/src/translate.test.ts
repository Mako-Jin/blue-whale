/**
 * 翻译核心测试：语言切换、占位符、缺键回落，以及"非组件模块现读语言"。
 *
 * <p>这里刻意不测具体业务文案——本包只有机制，没有词表；
 * 词表由各应用自己的门禁去校验中英一致。</p>
 */

import { afterEach, describe, expect, it } from 'vitest';

import { LANGUAGE_STORAGE_KEY } from './language';
import { createTranslator, translateWith } from './translate';
import type { Dictionary } from './types';

const DICT: Dictionary = {
  'zh-CN': {
    'greet.hello': '你好',
    'greet.named': '你好，{name}',
    'greet.count': '共 {count} 条',
    'greet.onlyZh': '仅中文',
    'greet.empty': '',
  },
  'en-US': {
    'greet.hello': 'Hello',
    'greet.named': 'Hello, {name}',
    'greet.count': '{count} items',
    'greet.onlyZh': 'Chinese only fallback',
    'greet.empty': '',
  },
};

afterEach(() => {
  window.localStorage.clear();
});

describe('translateWith', () => {
  it('按语言取对应文案', () => {
    expect(translateWith(DICT, 'zh-CN', 'greet.hello')).toBe('你好');
    expect(translateWith(DICT, 'en-US', 'greet.hello')).toBe('Hello');
  });

  it('按占位符替换参数，多个占位符互不影响', () => {
    expect(translateWith(DICT, 'en-US', 'greet.named', { name: 'admin' })).toBe('Hello, admin');
    expect(translateWith(DICT, 'zh-CN', 'greet.named', { name: '张三' })).toBe('你好，张三');
    expect(translateWith(DICT, 'zh-CN', 'greet.count', { count: 12 })).toBe('共 12 条');
  });

  it('占位符缺参时保留原样，不渲染 undefined', () => {
    expect(translateWith(DICT, 'en-US', 'greet.named')).toBe('Hello, {name}');
    expect(translateWith(DICT, 'en-US', 'greet.named', {})).toBe('Hello, {name}');
    expect(translateWith(DICT, 'en-US', 'greet.named', { name2: 'x' })).toBe('Hello, {name}');
  });

  it('参数为 0 / 空串时照常替换（0 是合法值，不能当成缺参）', () => {
    expect(translateWith(DICT, 'zh-CN', 'greet.count', { count: 0 })).toBe('共 0 条');
    expect(translateWith(DICT, 'zh-CN', 'greet.named', { name: '' })).toBe('你好，');
  });

  it('英文缺键回落中文，键不存在时返回键本身，永不返回空串', () => {
    const partial = { ...DICT, 'en-US': { 'greet.hello': 'Hello' } } as unknown as Dictionary;
    expect(translateWith(partial, 'en-US', 'greet.onlyZh')).toBe('仅中文');
    expect(translateWith(DICT, 'en-US', 'greet.missing')).toBe('greet.missing');
    expect(translateWith(DICT, 'en-US', 'greet.missing', { a: 1 })).toBe('greet.missing');
  });
});

describe('createTranslator', () => {
  it('每次调用现读语言，不缓存首次结果', () => {
    const tt = createTranslator(DICT);
    expect(tt('greet.hello')).toBe('你好');
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en-US');
    expect(tt('greet.hello')).toBe('Hello');
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'zh-CN');
    expect(tt('greet.hello')).toBe('你好');
  });

  it('不读浏览器语言：localStorage 为空时固定中文', () => {
    // jsdom 的 navigator.language 是 en-US，若实现跟随浏览器这里会变英文（bbec96db 教训）
    expect(navigator.language.toLowerCase().startsWith('en')).toBe(true);
    expect(createTranslator(DICT)('greet.hello')).toBe('你好');
  });

  it('占位符透传', () => {
    expect(createTranslator(DICT)('greet.named', { name: '鲸' })).toBe('你好，鲸');
  });
});
