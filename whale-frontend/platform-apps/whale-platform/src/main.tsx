import React from 'react';
import { ErrorBoundary } from '@bluewhale/whale-ui';
import ReactDOM from 'react-dom/client';
import { App as AntdApp } from 'antd';
import { initAuditLogging } from '@bluewhale/whale-log-sdk';
import { ThemeProvider } from '@bluewhale/whale-common-theme';
import '@bluewhale/whale-common-theme/styles/console.css';
import Root from './Root';
import { bootstrapAuth } from './api/token';
import { bindDocumentTitle } from '@bluewhale/whale-common-i18n';
import { AntdLocaleProvider, I18nProvider } from './i18n';
import { tt } from './i18n/t';
import './index.css';

// 前端日志与审计接入：console 开发者日志 + 全局事件审计（REQ-SEC-006 通道③④）
initAuditLogging();

// 启动静默续期（V-03）：内存无 accessToken 时用 HttpOnly 刷新 Cookie 换新一次，
// Cookie 不在则按未登录进入（守卫重定向 /login）；完成后再渲染路由以稳定守卫判定
const API_BASE: string = import.meta.env.VITE_API_BASE_URL ?? '';
bootstrapAuth(API_BASE).finally(() => {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <I18nProvider>
        <ThemeProvider>
          <AntdLocaleProvider>
            <AntdApp>
              <ErrorBoundary>
                <Root />
              </ErrorBoundary>
            </AntdApp>
          </AntdLocaleProvider>
        </ThemeProvider>
      </I18nProvider>
    </React.StrictMode>,
  );
});

// 标签页标题：基座每次都是独立运行（子应用才是被嵌入的一方），所以标题直接归自己，
// 但仍走共享实现——判定嵌入/独立的规则只应存在一处。
bindDocumentTitle(() => tt('common.brand'));
