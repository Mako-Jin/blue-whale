import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  sourcemap: true,
  clean: true,
  // React / antd / dayjs / 语言偏好都从宿主取：包内不自带第二份，避免 hook 与外层 Provider 分家
  external: ['react', 'react-dom', 'antd', 'dayjs', '@bluewhale/whale-auth'],
});
