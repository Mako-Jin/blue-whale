import { describe, expect, it } from 'vitest';
import {
  BLUE_WHALE_CHRONICLE,
  clampPage,
  hasClassicRead,
  markClassicRead,
  pageText,
  readClassics,
  type ClassicStorage,
} from './classic';

function storage(): ClassicStorage & { dump(): string | null } {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    dump: () => map.get('bww-classics') ?? null,
  };
}

describe('classic 游戏内典籍', () => {
  it('《蓝鲸城志》有完整中英正文，英文不含中文', () => {
    const book = BLUE_WHALE_CHRONICLE;
    expect(book.pages.length).toBeGreaterThanOrEqual(6);
    expect(book.title.zh.trim()).not.toBe('');
    expect(book.title.en.trim()).not.toBe('');
    expect(/[\u4e00-\u9fff]/.test(book.title.en)).toBe(false);

    const cjk = /[\u4e00-\u9fff]/;
    for (const page of book.pages) {
      expect(page.zh.trim()).not.toBe('');
      expect(page.en.trim()).not.toBe('');
      expect(cjk.test(page.en)).toBe(false);
    }
  });

  it('页码钳在 0..total-1，非法输入回落第一页', () => {
    expect(clampPage(-3, 6)).toBe(0);
    expect(clampPage(0, 6)).toBe(0);
    expect(clampPage(5, 6)).toBe(5);
    expect(clampPage(99, 6)).toBe(5);
    expect(clampPage(Number.NaN, 6)).toBe(0);
    expect(clampPage(2, 0)).toBe(0);
  });

  it('按语言取页，越界不返回 undefined', () => {
    expect(pageText(BLUE_WHALE_CHRONICLE, 0, 'zh')).toContain('鲸背');
    expect(pageText(BLUE_WHALE_CHRONICLE, 99, 'en')).toBe(
      BLUE_WHALE_CHRONICLE.pages[BLUE_WHALE_CHRONICLE.pages.length - 1].en,
    );
  });

  it('已阅记录去重、可反复读取，损坏存档按空表处理', () => {
    const store = storage();
    expect(readClassics(store)).toEqual([]);
    expect(hasClassicRead(store, 'lanjing-chengzhi')).toBe(false);

    expect(markClassicRead(store, 'lanjing-chengzhi')).toBe(true);
    expect(markClassicRead(store, 'lanjing-chengzhi')).toBe(false);
    expect(hasClassicRead(store, 'lanjing-chengzhi')).toBe(true);
    expect(readClassics(store)).toEqual(['lanjing-chengzhi']);

    store.setItem('bww-classics', '{not json');
    expect(readClassics(store)).toEqual([]);
    store.setItem('bww-classics', '{"not":"array"}');
    expect(readClassics(store)).toEqual([]);
  });

  it('写入失败时静默返回 false，不抛错', () => {
    const broken: ClassicStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
    };
    expect(markClassicRead(broken, 'x')).toBe(false);
  });
});
