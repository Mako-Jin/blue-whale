import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// 菜单/权限裁剪是纯函数，但登录页与布局的「英文态零中文」必须真渲染才看得见
// （词典建好了没接进 Provider、Provider 挂上了页面又写死几处，都只有渲染才暴露），
// 所以这里用 jsdom。
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    testTimeout: 90000,
  },
});
