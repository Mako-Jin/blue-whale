import React from 'react';
import { ErrorBoundary } from '@bluewhale/whale-ui';
import ReactDOM from 'react-dom/client';
import { App as AntdApp } from 'antd';
import { ThemeProvider } from '@bluewhale/whale-common-theme';
import { initAuditLogging } from '@bluewhale/whale-log-sdk';
import { renderWithQiankun } from 'vite-plugin-qiankun/dist/helper';
import App from './App';
import { setPlatformHostProps } from './api/client';
import { bindDocumentTitle } from '@bluewhale/whale-common-i18n';
import { AntdLocaleProvider, I18nProvider } from './i18n';
import { tt } from './i18n/t';
import './index.css';

// 前端日志与审计接入：console 开发者日志 + 全局事件审计（REQ-SEC-006 通道③④）
initAuditLogging();

let root: ReactDOM.Root | null = null;

function render(props?: { container?: HTMLElement }) {
  const container = props?.container ?? document;
  const mountNode = container.querySelector('#root') as HTMLElement;

  root = ReactDOM.createRoot(mountNode);
  root.render(
    <React.StrictMode>
      <I18nProvider>
        <ThemeProvider>
          <AntdLocaleProvider>
            <AntdApp>
              <ErrorBoundary>
                <App />
              </ErrorBoundary>
            </AntdApp>
          </AntdLocaleProvider>
        </ThemeProvider>
      </I18nProvider>
    </React.StrictMode>,
  );
}

if (!(window as unknown as { __POWERED_BY_QIANKUN__?: boolean }).__POWERED_BY_QIANKUN__) {
  render();
}

// 标签页标题：独立运行时跟随语言，嵌入基座时共享包内部直接放手（改标题会把
// 基座与其他子应用的标签名一起换掉）。判定与订阅都在共享包里，这里只给当前标题。
bindDocumentTitle(() => tt('layout.title'));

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

// 把生命周期注册进 vite-plugin-qiankun 的桥接表：产物 index.html 由插件注入的脚本
// 从 window.moudleQiankunAppLifeCycles['whale-service-mail'] 取生命周期。缺这一步时基座内
// mount 的 Promise 永不 resolve —— 表现为白屏且无报错。
renderWithQiankun({
  bootstrap,
  mount,
  unmount,
  // 基座不调用 update；保留空实现以满足插件的生命周期类型
  update: () => Promise.resolve(),
});
