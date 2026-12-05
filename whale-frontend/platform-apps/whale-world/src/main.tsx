import { ErrorBoundary } from '@bluewhale/whale-ui';
import ReactDOM from 'react-dom/client';
import { App as AntdApp } from 'antd';
import { ThemeProvider } from '@bluewhale/whale-common-theme';
import { initAuditLogging } from '@bluewhale/whale-log-sdk';
import { renderWithQiankun } from 'vite-plugin-qiankun/dist/helper';
import App from './App';
import StandaloneRoot from './StandaloneRoot';
import { ct } from './world/city-terms';
import { subscribeUiLanguage } from './world/uiLang';
import './index.css';
import './world-ui.css';
// 屏风系统（S2）：3D 城里的真 DOM 界面，样式独立于 2D 后台的 UI 体系
import './screen.css';
// 独立运行的登录页样式（仅在非 qiankun 模式使用）
import './world-login.css';

// 前端日志与审计接入：console 开发者日志 + 全局事件审计（REQ-SEC-006 通道③④）
initAuditLogging();

let root: ReactDOM.Root | null = null;

/** qiankun 注入的 props（基座用到 container / getToken / getPermissions） */
interface QiankunProps {
  container?: HTMLElement;
  getToken?: () => string | null;
  getPermissions?: () => string[] | null;
}

function render(props?: QiankunProps) {
  const container = props?.container ?? document;
  const mountNode = container.querySelector<HTMLElement>('#root');
  if (!mountNode) {
    throw new Error('[whale-world] 挂载失败：容器内缺少 #root 节点');
  }

  root = ReactDOM.createRoot(mountNode);
  root.render(
    <ThemeProvider>
      <AntdApp>
        <ErrorBoundary>
          <App getToken={props?.getToken} getPermissions={props?.getPermissions} />
        </ErrorBoundary>
      </AntdApp>
    </ThemeProvider>,
  );
}

if (!(window as unknown as { __POWERED_BY_QIANKUN__?: boolean }).__POWERED_BY_QIANKUN__) {
  const standaloneNode = document.getElementById('root');
  if (!standaloneNode) {
    throw new Error('[whale-world] 启动失败：缺少 #root 节点');
  }
  root = ReactDOM.createRoot(standaloneNode);
  root.render(
    <ThemeProvider>
      <AntdApp>
        <ErrorBoundary>
          <StandaloneRoot />
        </ErrorBoundary>
      </AntdApp>
    </ThemeProvider>,
  );
  /* 浏览器标签页标题只在独立页（直接开 /world/）时归本应用；作为微前端嵌进基座时
     document.title 是基座的，改了会把整个后台的标签名换成「蓝鲸城 3D」。
     静态 index.html 里的标题是语言中立的品牌串，真正的语言化在这里做。 */
  const syncTitle = () => {
    document.title = `${ct('蓝鲸城')} · 3D`;
  };
  syncTitle();
  subscribeUiLanguage(syncTitle);
}

export async function bootstrap() {}

export async function mount(props: QiankunProps) {
  render(props);
}

export async function unmount() {
  root?.unmount();
  root = null;
}

// 把生命周期注册进 vite-plugin-qiankun 的桥接表：产物 index.html 由插件注入的脚本
// 从 window.moudleQiankunAppLifeCycles['whale-world'] 取生命周期。缺这一步时基座内
// mount 的 Promise 永不 resolve —— 表现为白屏且无报错。
renderWithQiankun({
  bootstrap,
  mount,
  unmount,
  // 基座不调用 update；保留空实现以满足插件的生命周期类型
  update: () => Promise.resolve(),
});
