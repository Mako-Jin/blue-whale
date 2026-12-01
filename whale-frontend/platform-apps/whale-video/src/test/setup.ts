// jsdom 环境补齐 antd 依赖的缺失 API
import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';
import { cleanup, configure } from '@testing-library/react';

configure({ asyncUtilTimeout: 5000 });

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

if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = vi.fn();
}

// 短视频滑播页用 IntersectionObserver 观察当前可见项
if (!window.IntersectionObserver) {
  class IntersectionObserverMock {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  }
  window.IntersectionObserver = IntersectionObserverMock as unknown as typeof IntersectionObserver;
}

// jsdom 未实现 HTMLMediaElement.play/pause，播放器调用会被 not-implemented 噪声干扰
if (!HTMLMediaElement.prototype.play) {
  HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined);
}
if (!HTMLMediaElement.prototype.pause) {
  HTMLMediaElement.prototype.pause = vi.fn();
}

// jsdom 未实现 getComputedStyle(elt, pseudoElt)：antd/rc-util 打开 Modal 时读滚动条宽度会传
// 伪元素参数，jsdom 直接抛 not-implemented 并打整条 React 调用栈，Modal 用例因此从秒级
// 拖到 40s+，撞上 vitest 的 30s 超时。测试不依赖伪元素样式，这里丢弃该参数。
const jsdomGetComputedStyle = window.getComputedStyle.bind(window);
window.getComputedStyle = ((elt: Element) =>
  jsdomGetComputedStyle(elt)) as typeof window.getComputedStyle;

afterEach(() => {
  cleanup();
});
