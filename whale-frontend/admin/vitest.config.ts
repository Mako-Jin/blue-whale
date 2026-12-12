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
    // 按超时而非逻辑失败处理最省事。
    //
    // 2026-12-13 提到 180s：GitHub runner 是 2 核，同一作业里 16 个包在跑 turbo，
    // 实测同一用例从本机 18s 膨胀到 >90s，且**失败点在漂移**（forum 一轮、
    // admin 两个页面下一轮）——这是资源竞争的指纹，不是某个用例的确定性缺陷。
    // 超时只用来抓死锁：真出错（断言/异常）会立刻失败，不会等到超时。
    testTimeout: 180000,
  },
});
