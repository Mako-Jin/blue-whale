import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// 页面级单测：jsdom + antd 真渲染。
// 刻意不复用 vite.config.ts：那里挂了开发期代理与构建目标，与文案断言无关。
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    testTimeout: 90000,
  },
});
