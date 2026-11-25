import ReactDOM from 'react-dom/client';
import { bindDocumentTitle } from '@bluewhale/whale-common-i18n';
import App from './App';
import { I18nProvider } from './i18n';
import { tt } from './i18n/t';
import './index.css';

// 标签页标题：独立运行时跟随语言（嵌入场景不存在，本站不挂 qiankun）
bindDocumentTitle(() => tt('shell.appTitle'));

const mountNode = document.getElementById('root');
if (mountNode) {
  ReactDOM.createRoot(mountNode).render(
    <I18nProvider>
      <App />
    </I18nProvider>,
  );
}
