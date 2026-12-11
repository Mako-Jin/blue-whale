import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import qiankun from 'vite-plugin-qiankun';
import { qiankunReactPreambleFix } from '../../vite-plugins/vite-qiankun-preamble';
import path from 'node:path';

const microAppName = 'whale-bi';

export default defineConfig({
  plugins: [
    react(),
    qiankun(microAppName, {
      useDevMode: true,
    }),
    // qiankun 内嵌时把 react-refresh 预导改写为经典脚本（仅 dev），详见 vite-plugins/vite-qiankun-preamble.ts
    qiankunReactPreambleFix(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  server: {
    host: '0.0.0.0',
    // 端口唯一权威清单见 docs/service-catalog.md §七（qiankun 子应用区段）
    // 8126 = BI（8124 已被 whale-world 占用）
    port: 8126,
    cors: true,
    headers: {
      'Access-Control-Allow-Origin': '*',
    },
    // 独立运行（非基座内嵌）时，把 BI 真实接口段转发到网关。
    // 不能写成 `^/bi(/|$)`：子应用 base 本身就是 `/bi`，那样连 `GET /bi/`（qiankun
    // 拉取的入口 HTML）、`/bi/src/*`、`/bi/@vite/client` 一起被转发到网关，入口 401。
    // 故只匹配 `/bi/v1/**` 与 `/bi/open/**` 两个后端段（`/bi/embed/**` 由前端承接）。
    proxy: {
      '^/bi/(v1|open)(/|$)': { target: 'http://127.0.0.1:8080', changeOrigin: true },
    },
  },
  preview: {
    port: 8126,
  },
  base: '/bi',
  build: {
    target: 'esnext',
    sourcemap: false,
  },
});
