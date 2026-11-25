import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// 语言回归单测：jsdom + 真渲染。
// 刻意不复用 vite.config.ts：与本应用展示场景的 dev/preview 配置解耦。
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    testTimeout: 30000,
  },
});
