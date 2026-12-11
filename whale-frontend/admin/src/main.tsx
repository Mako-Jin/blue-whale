import React from 'react';
import { ErrorBoundary } from '@bluewhale/whale-ui';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App as AntdApp } from 'antd';
import { ThemeProvider } from '@bluewhale/whale-common-theme';
import '@bluewhale/whale-common-theme/styles/console.css';
import { initAuditLogging } from '@bluewhale/whale-log-sdk';
import App from './App';
import { bindDocumentTitle } from '@bluewhale/whale-common-i18n';
import { I18nProvider, AntdLocaleProvider } from './i18n';
import { tt } from './i18n/t';
import { bootstrapAuth } from './api/token';
import { setReauthPrompt } from './api/client';
import { promptReauth } from './api/reauth';
import './index.css';

// 前端日志与审计接入：console 开发者日志 + 全局事件审计（REQ-SEC-006 通道③④）
initAuditLogging();

// 二次认证（Wave 6.22）：注册验密弹窗，危险操作 428 时自动弹窗并重放
setReauthPrompt(promptReauth);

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
              <BrowserRouter>
                <ErrorBoundary>
                  <App />
                </ErrorBoundary>
              </BrowserRouter>
            </AntdApp>
          </AntdLocaleProvider>
        </ThemeProvider>
      </I18nProvider>
    </React.StrictMode>,
  );
});

// 标签页标题：独立运行时跟随语言；嵌入基座时共享包内部放手（改标题会波及基座
// 与其他子应用）。静态 index.html 只放语言中立的品牌串，避免首屏闪中文。
bindDocumentTitle(() => tt('app.title'));
