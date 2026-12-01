import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// 页面级单测：jsdom + antd 真渲染，API 层统一 vi.mock（见各 *.test.tsx）
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    // antd 全量渲染在 jsdom 下单用例可达数秒；全量并发时 CPU 争抢会把「十几秒」的
    // 抽屉/回滚类用例顶过 30s（实测 ItemList 回滚用例单跑 18s、并发跑超 30s），
    // 按超时而非逻辑失败处理最省事，60s 兜底
    testTimeout: 90000,
  },
});
