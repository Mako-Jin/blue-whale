import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// 页面级单测：jsdom + antd 真渲染。
// 刻意不复用 vite.config.ts：那里面挂了 qiankun 插件，测试跑不到生命周期，
// 只会多一层与断言无关的干扰。
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    testTimeout: 90000,
  },
});
