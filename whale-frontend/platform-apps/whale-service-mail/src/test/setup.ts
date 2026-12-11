// jsdom 环境补齐 antd 依赖的缺失 API，并固定单测语言（断言基于中文，见各 .test.tsx）

import { afterEach, beforeEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

// 语言只认显式选择：不写这一行，localStorage 为空时默认中文（本应用不读浏览器语言）
beforeEach(() => {
  window.localStorage.setItem('whale-admin-lang', 'zh-CN');
});

if (!window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  });
}

if (!window.ResizeObserver) {
  class ResizeObserverMock {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  window.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver;
}

// jsdom 没实现带伪元素参数的 getComputedStyle，antd 的表单/水波纹会带着
// '::before' 调用，jsdom 直接把「Not implemented」当错误打进控制台。
// 伪元素样式在单测里无人读取，吞掉第二个参数即可，不改变任何断言口径。
const nativeGetComputedStyle = window.getComputedStyle.bind(window);
window.getComputedStyle = ((element: Element) =>
  nativeGetComputedStyle(element)) as typeof window.getComputedStyle;

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});
