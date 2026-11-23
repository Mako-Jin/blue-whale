import { defineConfig } from 'vitest/config';

// 语言设施以纯函数为主（偏好读写、订阅、请求头），node 环境即可，无需 jsdom/three。
export default defineConfig({
  test: {
    environment: 'node',
    css: false,
  },
});
