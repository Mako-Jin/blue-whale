import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 8001,
    proxy: {
      // 开发期将后端服务各一级前缀转发到网关（8080），复用网关鉴权/黑名单校验链路
      // 注意：必须同时匹配「前缀后无路径」的集合型接口（如 POST /user、POST /role、POST /menu），
      // 否则这些请求会落到 vite 自身返回 404。
      // Wave 5.73 修复：/pay、/message、/archive、/config 为 5.7x 新增服务前缀，
      // 此前未纳入白名单，导致新服务页面在开发环境所有请求 404（页面表现为空列表）。
      // Wave 6.01：新增 /assistant（AI 助手平台 whale-assistant）。
      '^/(v1|auth|user|dept|role|menu|permission|audit|job|file|tenant|pay|message|archive|config|music|assistant|map)(/|$)':
        {
          target: 'http://localhost:8080',
          changeOrigin: true,
        },
    },
  },
  build: {
    target: 'esnext',
    sourcemap: false,
  },
});
