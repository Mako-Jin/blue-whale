// 委托词表单测：钉死"QUESTS 里每一条中文都有英文"，以及模板换序、占位符一致。
// 这里的核心不是翻译质量，而是**覆盖**——委托文案是整句，漏一条在英文界面里就是中文长句。

import { afterEach, describe, expect, it, vi } from 'vitest';

import { UI_LANG_STORAGE_KEY } from '@bluewhale/whale-auth';
import { ct, ctf } from './city-terms';
import { QUESTS } from './quests';
import { QUEST_TEMPLATES, QUEST_TERMS } from './quest-terms';

type Listener = (event: Event) => void;

const CJK = /[\u4e00-\u9fff]/;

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

/** 委托定义里全部对外文案 */
function questTexts(): string[] {
  const out: string[] = [];
  for (const def of QUESTS) {
    out.push(def.title, def.offer, def.remind, def.report, def.done, def.reward);
    for (const step of def.steps) {
      out.push(step.label);
    }
  }
  return out;
}

describe('委托词条覆盖', () => {
  it('QUESTS 的每条中文都在词表里', () => {
    const missing = questTexts().filter((text) => !(text in QUEST_TERMS));
    expect(missing).toEqual([]);
  });

  it('词表里没有空译文、英文译文不含中文', () => {
    const empty = Object.entries(QUEST_TERMS)
      .filter(([, value]) => !value.trim())
      .map(([key]) => key);
    expect(empty).toEqual([]);
    const chinese = Object.entries(QUEST_TERMS)
      .filter(([, value]) => CJK.test(value))
      .map(([key]) => key);
    expect(chinese).toEqual([]);
  });

  it('模板占位符两侧一致，英文不会漏参数', () => {
    const holes = (text: string) => (text.match(/\{(\w+)\}/g) ?? []).sort();
    const mismatch = Object.entries(QUEST_TEMPLATES)
      .filter(([key, value]) => holes(key).join() !== holes(value).join())
      .map(([key]) => key);
    expect(mismatch).toEqual([]);
  });
});

describe('ct 吃委托词表', () => {
  it('中文界面原样返回', () => {
    stubLanguage(null);
    expect(ct('认得这城')).toBe('认得这城');
    expect(ct('门吏的腰牌 · 过正门不必再验')).toBe('门吏的腰牌 · 过正门不必再验');
  });

  it('英文界面查表：标题、目标句、界面词', () => {
    stubLanguage('en-US');
    expect(ct('认得这城')).toBe('Know This City');
    expect(ct('进户部坊，绕到正房后院看粮道')).toBe(
      'Enter the Revenue district and walk round to the grain lane behind the main hall',
    );
    expect(ct('接下此事')).toBe('Accept');
  });

  it('奖励名里的分隔点不会被子串切分', () => {
    stubLanguage('en-US');
    // 「门吏的腰牌 · 过正门不必再验」若没整串登记，会退化成逐段解析
    expect(ct('门吏的腰牌 · 过正门不必再验')).toBe(
      'Gatekeeper pass · no inspection at the main gate',
    );
  });

  it('未收录文案回落原文，不返回空串', () => {
    stubLanguage('en-US');
    expect(ct('这条委托文案故意没有词条')).toBe('这条委托文案故意没有词条');
  });
});

describe('ctf 吃委托模板', () => {
  it('英文界面换模板并填占位符', () => {
    stubLanguage('en-US');
    expect(ctf('还差 {dist} 米', { dist: 12 })).toBe('12 m to go');
    expect(ctf('委托人 {dist} 米外', { dist: 8 })).toBe('Client 8 m away');
    expect(ctf('委托可回禀 · {title}', { title: 'Three Gates' })).toBe('Quest ready · Three Gates');
  });

  it('中文界面原样换数，不加英文外壳', () => {
    stubLanguage(null);
    expect(ctf('还差 {dist} 米', { dist: 12 })).toBe('还差 12 米');
  });
});
