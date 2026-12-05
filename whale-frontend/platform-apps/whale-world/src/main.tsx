// 蓝鲸城 3D 独立应用入口
//
// 已从 2D 基座的 qiankun 中拆出：本应用直接挂载 StandaloneRoot，
// 未登录先渲染登录/注册页，登录后进入 3D 世界。

import { ErrorBoundary } from '@bluewhale/whale-ui';
import ReactDOM from 'react-dom/client';
import { App as AntdApp } from 'antd';
import { ThemeProvider } from '@bluewhale/whale-common-theme';
import { initAuditLogging } from '@bluewhale/whale-log-sdk';
import StandaloneRoot from './StandaloneRoot';
import { ct } from './world/city-terms';
import { subscribeUiLanguage } from './world/uiLang';
import './index.css';
import './world-ui.css';
// 屏风系统（S2）：3D 城里的真 DOM 界面，样式独立于 2D 后台的 UI 体系
import './screen.css';
// 独立运行的登录页样式
import './world-login.css';

// 前端日志与审计接入：console 开发者日志 + 全局事件审计（REQ-SEC-006 通道③④）
initAuditLogging();

const mountNode = document.getElementById('root');
if (!mountNode) {
  throw new Error('[whale-world] 启动失败：缺少 #root 节点');
}

ReactDOM.createRoot(mountNode).render(
  <ThemeProvider>
    <AntdApp>
      <ErrorBoundary>
        <StandaloneRoot />
      </ErrorBoundary>
    </AntdApp>
  </ThemeProvider>,
);

// 浏览器标签页标题：3D 通常是独立应用，标题归本应用所有；
// 但仍保留 qiankun 嵌入分支的判定——一旦被基座拉起，改 document.title 会把
// 整个后台的标签名换成「蓝鲸城」，所以嵌入时一律不碰宿主的标题。
const syncTitle = () => {
  if ((window as { __POWERED_BY_QIANKUN__?: boolean }).__POWERED_BY_QIANKUN__) return;
  document.title = `${ct('蓝鲸城')} · 3D`;
};
syncTitle();
subscribeUiLanguage(syncTitle);
