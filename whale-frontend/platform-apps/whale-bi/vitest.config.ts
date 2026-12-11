import { defineConfig } from 'vitest/config';
import path from 'node:path';

// M0 只有接口层单测（校验路径/方法拼装），无需 jsdom；页面交互由 e2e 覆盖
export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  test: {
    environment: 'node',
    testTimeout: 30000,
  },
});
