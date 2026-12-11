// BI 子应用入口：qiankun 生命周期 + 独立运行兜底
//
// 生命周期必须经 renderWithQiankun 注册进插件桥接表（window.moudleQiankunAppLifeCycles），
// 否则基座 mount 的 Promise 永不 resolve —— 表现为白屏且无报错。
// M0 不接 i18n/主题：基座已提供 antd ConfigProvider 主题，子应用只保证独立运行时能跑。

import React from 'react';
import { ErrorBoundary } from '@bluewhale/whale-ui';
import ReactDOM from 'react-dom/client';
import { App as AntdApp } from 'antd';
import { renderWithQiankun } from 'vite-plugin-qiankun/dist/helper';
import App from './App';
import { setPlatformHostProps } from './api/client';
import './index.css';

let root: ReactDOM.Root | null = null;

function render(props?: { container?: HTMLElement }) {
  const container = props?.container ?? document;
  const mountNode = container.querySelector('#root') as HTMLElement;

  root = ReactDOM.createRoot(mountNode);
  root.render(
    <React.StrictMode>
      <AntdApp>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </AntdApp>
    </React.StrictMode>,
  );
}

if (!(window as unknown as { __POWERED_BY_QIANKUN__?: boolean }).__POWERED_BY_QIANKUN__) {
  render();
}

export async function bootstrap() {}

export async function mount(props: { container?: HTMLElement; getToken?: () => string | null }) {
  // 基座 accessToken 为内存态，经 props 注入读取器（独立运行时为 null）
  setPlatformHostProps(props);
  render(props);
}

export async function unmount() {
  root?.unmount();
  root = null;
  setPlatformHostProps(null);
}

renderWithQiankun({
  bootstrap,
  mount,
  unmount,
  // 基座不调用 update；保留空实现以满足插件的生命周期类型
  update: () => Promise.resolve(),
});
