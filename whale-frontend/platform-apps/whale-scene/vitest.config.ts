import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// 页面级单测：jsdom + antd 真渲染。
// 刻意不复用 vite.config.ts：那里挂了 qiankun 插件与基座生命周期桥接，
// 与文案断言无关，反而会让 lazy 路由测试多一层干扰。
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    testTimeout: 30000,
  },
});
