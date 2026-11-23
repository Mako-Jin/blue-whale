import { defineConfig } from 'vitest/config';

// 共享包单测：Provider / hook 需要 React 渲染，翻译与语言读写需要 localStorage
export default defineConfig({
  test: {
    environment: 'jsdom',
    setupFiles: ['./test/setup.ts'],
    globals: false,
    css: false,
  },
});
