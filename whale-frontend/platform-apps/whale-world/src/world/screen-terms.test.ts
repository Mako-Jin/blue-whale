// 屏风页词条与模板单测：钉死"中文原样、英文查表、未收录回落、模板语序整句换"。
// 词表自身的完整性（无空译文、译文无中文）也在这里兜一层——门禁挂掉时单测仍能发现。

import { afterEach, describe, expect, it, vi } from 'vitest';

import { UI_LANG_STORAGE_KEY } from '@bluewhale/whale-auth';
import { SCREEN_TERMS, SCREEN_TEMPLATES, t, tf } from './screen-terms';

type Listener = (event: Event) => void;

/** 只桩掉语言偏好读取所需的两个宿主对象（词条本身是纯函数） */
function stubLanguage(stored: string | null) {
  const store = new Map<string, string>();
  if (stored) {
    store.set(UI_LANG_STORAGE_KEY, stored);
  }
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
  });

  const listeners = new Map<string, Set<Listener>>();
  vi.stubGlobal('window', {
    addEventListener: (type: string, listener: Listener) => {
      if (!listeners.has(type)) {
        listeners.set(type, new Set());
      }
      listeners.get(type)!.add(listener);
    },
    removeEventListener: (type: string, listener: Listener) => {
      listeners.get(type)?.delete(listener);
    },
    dispatchEvent: (event: Event) => {
      listeners.get(event.type)?.forEach((listener) => listener(event));
      return true;
    },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('t', () => {
  it('中文界面原样返回，即使词表里有译文', () => {
    stubLanguage(null);
    expect(t('采购订单')).toBe('采购订单');
    expect(t('单号')).toBe('单号');
  });

  it('英文界面返回词表译文', () => {
    stubLanguage('en-US');
    expect(t('采购订单')).toBe('Purchase order');
    expect(t('单号')).toBe('Doc no.');
  });

  it('未收录文案回落中文原文，不返回空串', () => {
    stubLanguage('en-US');
    expect(t('这条文案故意没有词条')).toBe('这条文案故意没有词条');
    expect(t('')).toBe('');
  });
});

describe('tf', () => {
  it('英文界面整句换模板并填充占位符', () => {
    stubLanguage('en-US');
    expect(tf('共 {total} 条 · 第 {page}/{pages} 页', { total: 12, page: 1, pages: 3 })).toBe(
      '12 rows · page 1/3',
    );
    expect(tf('{label} · {count} 条', { label: 'Purchase order', count: 5 })).toBe(
      'Purchase order · 5 rows',
    );
  });

  it('中文界面直接用原文模板，行为与加 i18n 之前一致', () => {
    stubLanguage(null);
    expect(tf('共 {total} 条 · 第 {page}/{pages} 页', { total: 12, page: 2, pages: 3 })).toBe(
      '共 12 条 · 第 2/3 页',
    );
  });

  it('占位符缺值时填空串，不把 undefined 印到屏上', () => {
    stubLanguage('en-US');
    expect(tf('刷新于 {time}', {})).toBe('Refreshed at ');
  });
});

describe('概览区动态字段', () => {
  it('KPI 标签、陈旧徽标、演示快照跟着语言走', () => {
    stubLanguage('en-US');
    expect(t('营收')).toBe('Revenue');
    expect(t('未关闭')).toBe('Open');
    expect(t('陈旧')).toBe('Stale');
    expect(t('经营驾驶舱')).toBe('Operations cockpit');
    expect(t('本期 营收 / 成本 / 利润')).toBe('Revenue / cost / profit this period');
    expect(t('演示数据：首行带备注')).toBe('Demo data: the first row carries a remark');
  });

  it('服务端已本地化的英文标签过 t() 保持原样，不会被二次翻译', () => {
    stubLanguage('en-US');
    expect(t('Revenue')).toBe('Revenue');
    expect(t('Login history')).toBe('Login history');
  });

  it('中文界面原样返回', () => {
    stubLanguage(null);
    expect(t('经营驾驶舱')).toBe('经营驾驶舱');
  });
});

describe('词表自身', () => {
  it('没有空译文', () => {
    const empty = Object.entries(SCREEN_TERMS)
      .filter(([, value]) => !value.trim())
      .map(([key]) => key);
    expect(empty).toEqual([]);
  });

  it('英文译文里不含中文', () => {
    const cjk = /[\u4e00-\u9fff]/;
    const bad = Object.entries(SCREEN_TERMS)
      .filter(([, value]) => cjk.test(value))
      .map(([key]) => key);
    expect(bad).toEqual([]);
  });

  it('模板的占位符两侧一致，避免英文漏参数', () => {
    for (const [zh, en] of Object.entries(SCREEN_TEMPLATES)) {
      const slots = (text: string) => (text.match(/\{(\w+)\}/g) ?? []).sort();
      expect(slots(en), `${zh} -> ${en}`).toEqual(slots(zh));
    }
  });
});
