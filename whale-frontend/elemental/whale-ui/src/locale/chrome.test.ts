// 组件自带文案的语言出口：中文基线、英文覆盖、占位符替换、语言来源只用共享键。
import { afterEach, describe, expect, it, vi } from 'vitest';
import { chromeText } from './chrome';

/** 只桩掉语言偏好读取需要的宿主对象 */
function stubLang(stored: string | null) {
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => (key === 'whale-admin-lang' ? stored : null),
    setItem: () => undefined,
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('chromeText 组件自带文案', () => {
  it('默认中文：查询 / 重置 / 共 N 条', () => {
    stubLang(null);
    expect(chromeText('search.submit')).toBe('查询');
    expect(chromeText('search.reset')).toBe('重置');
    expect(chromeText('table.total', { count: 12 })).toBe('共 12 条');
  });

  it('英文偏好下整块切换，占位符按参数渲染', () => {
    stubLang('en-US');
    expect(chromeText('search.submit')).toBe('Search');
    expect(chromeText('table.total', { count: 12 })).toBe('12 items');
    expect(chromeText('attachment.tooMany', { limit: 3 })).toBe('Up to 3 files allowed');
    expect(chromeText('attachment.uploadFailedHttp', { status: 413 })).toBe(
      'Upload failed (HTTP 413)',
    );
  });

  it('不读浏览器语言：没有显式偏好时固定中文', () => {
    stubLang(null);
    // jsdom 的 navigator.language 是 en-US，若实现读了它这里会变成英文
    expect(chromeText('common.delete')).toBe('删除');
  });

  it('占位符缺参时保留原样，不渲染成 undefined', () => {
    stubLang('en-US');
    expect(chromeText('attachment.fileId', {})).toBe('File #{id}');
  });
});
