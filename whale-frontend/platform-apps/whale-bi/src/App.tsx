// BI 子应用根组件：左侧「数据源 / 数据集 / 图表库 / 大屏看板」
//
// 基座以 activeRule=/bi 挂载；仍不引 react-router（子应用只有少量视图，路由库反而
// 增加 qiankun 下的 basename 麻烦）。编辑器与查看页用 pathname 解析，支持直接刷新/深链。

import { useEffect, useState } from 'react';
import { Layout, Menu, Typography } from 'antd';
import DatasourcePage from './pages/DatasourcePage';
import DatasetPage from './pages/DatasetPage';
import ChartPage from './pages/ChartPage';
import DashboardPage from './pages/DashboardPage';
import DashboardEditorPage from './pages/DashboardEditorPage';
import DashboardViewPage from './pages/DashboardViewPage';
import SharePage from './pages/SharePage';
import EmbedPage from './pages/EmbedPage';
import ThemePage from './pages/ThemePage';
import QueryLogPage from './pages/QueryLogPage';
import ExtractPage from './pages/ExtractPage';
import PreAggregatePage from './pages/PreAggregatePage';
import SubscriptionPage from './pages/SubscriptionPage';
import ExportPage from './pages/ExportPage';
import { useI18n, type MessageKey } from './i18n';

const { Header, Sider, Content } = Layout;

type NavKey =
  | 'datasource'
  | 'dataset'
  | 'chart'
  | 'dashboard'
  | 'share'
  | 'theme'
  | 'querylog'
  | 'extract'
  | 'preagg'
  | 'subscription'
  | 'export';

/** 当前视图：普通页面 / 大屏编辑器 / 已发布查看 / 嵌入页 */
type Route =
  | { view: 'page'; nav: NavKey }
  | { view: 'editor'; id: string }
  | { view: 'viewer'; code: string }
  | { view: 'embed'; code: string };

/** 侧边菜单（M2 增加大屏看板，M3 增加分享与开放，M4 增加主题与查询审计，M5b 增加订阅与导出） */
// 常量只存词条键：模块级拿不到 hook，存译文会把菜单冻在首屏语言上
const NAV_ITEMS: Array<{ key: NavKey; labelKey: MessageKey }> = [
  { key: 'datasource', labelKey: 'shell.navDatasource' },
  { key: 'dataset', labelKey: 'shell.navDataset' },
  { key: 'chart', labelKey: 'shell.navChart' },
  { key: 'dashboard', labelKey: 'shell.navDashboard' },
  { key: 'share', labelKey: 'shell.navShare' },
  { key: 'theme', labelKey: 'theme.title' },
  { key: 'querylog', labelKey: 'querylog.title' },
  { key: 'extract', labelKey: 'shell.navExtract' },
  { key: 'preagg', labelKey: 'preagg.title' },
  { key: 'subscription', labelKey: 'shell.navSubscription' },
  { key: 'export', labelKey: 'shell.navExport' },
];

/** 菜单 path 由 auth 种子下发，子应用需按 URL 还原当前页（如 /bi/chart）。 */
function navFromPath(pathname: string): NavKey {
  if (pathname.includes('/dashboard')) {
    return 'dashboard';
  }
  if (pathname.includes('/share')) {
    return 'share';
  }
  if (pathname.includes('/theme')) {
    return 'theme';
  }
  if (pathname.includes('/query-log')) {
    return 'querylog';
  }
  if (pathname.includes('/extract')) {
    return 'extract';
  }
  if (pathname.includes('/pre-aggregate')) {
    return 'preagg';
  }
  if (pathname.includes('/subscription')) {
    return 'subscription';
  }
  if (pathname.includes('/export')) {
    return 'export';
  }
  if (pathname.includes('/chart')) {
    return 'chart';
  }
  return pathname.includes('/dataset') ? 'dataset' : 'datasource';
}

/** URL → 视图（嵌入页/编辑器/查看页优先） */
function routeFromPath(pathname: string): Route {
  const embed = pathname.match(/\/embed\/([^/?]+)/);
  if (embed) {
    return { view: 'embed', code: embed[1] };
  }
  const editor = pathname.match(/\/dashboard\/([^/]+)\/edit\/?$/);
  if (editor) {
    return { view: 'editor', id: editor[1] };
  }
  const viewer = pathname.match(/\/dashboard\/([^/]+)\/view\/?$/);
  if (viewer) {
    return { view: 'viewer', code: viewer[1] };
  }
  return { view: 'page', nav: navFromPath(pathname) };
}

/** 导航键 → 菜单 path */
const NAV_PATHS: Record<NavKey, string> = {
  datasource: '/bi/datasource',
  dataset: '/bi/dataset',
  chart: '/bi/chart',
  dashboard: '/bi/dashboard',
  share: '/bi/share',
  theme: '/bi/theme',
  querylog: '/bi/query-log',
  extract: '/bi/extract',
  preagg: '/bi/pre-aggregate',
  subscription: '/bi/subscription',
  export: '/bi/export',
};

export default function App() {
  const { t } = useI18n();
  const [route, setRoute] = useState<Route>(() => routeFromPath(window.location.pathname));

  useEffect(() => {
    const syncFromPath = () => setRoute(routeFromPath(window.location.pathname));
    window.addEventListener('popstate', syncFromPath);
    return () => window.removeEventListener('popstate', syncFromPath);
  }, []);

  const go = (next: Route, path: string) => {
    setRoute(next);
    if (window.location.pathname !== path) {
      window.history.pushState(null, '', path);
    }
  };

  const changeNav = (key: NavKey) => {
    const path = NAV_PATHS[key];
    setRoute({ view: 'page', nav: key });
    if (window.location.pathname !== path) {
      window.history.replaceState(null, '', path);
    }
  };

  const backToList = () => {
    setRoute({ view: 'page', nav: 'dashboard' });
    window.history.replaceState(null, '', NAV_PATHS.dashboard);
  };

  if (route.view === 'embed') {
    return <EmbedPage code={route.code} />;
  }

  if (route.view === 'editor') {
    return (
      <div className="bi-editor-shell">
        <DashboardEditorPage id={route.id} onBack={backToList} />
      </div>
    );
  }

  if (route.view === 'viewer') {
    return <DashboardViewPage code={route.code} onBack={backToList} />;
  }

  return (
    <Layout className="bi-layout">
      <Header className="bi-header">
        <Typography.Text className="bi-brand">{t('shell.appTitle')}</Typography.Text>
      </Header>
      <Layout>
        <Sider className="bi-sider" width={200} theme="light">
          <Menu
            mode="inline"
            selectedKeys={[route.nav]}
            items={NAV_ITEMS.map((item) => ({ key: item.key, label: t(item.labelKey) }))}
            onClick={({ key }) => changeNav(key as NavKey)}
            style={{ borderInlineEnd: 'none' }}
          />
        </Sider>
        <Content className="bi-content">
          {route.nav === 'datasource' ? <DatasourcePage /> : null}
          {route.nav === 'dataset' ? <DatasetPage /> : null}
          {route.nav === 'chart' ? <ChartPage /> : null}
          {route.nav === 'dashboard' ? (
            <DashboardPage
              onEdit={(id) => go({ view: 'editor', id }, `${NAV_PATHS.dashboard}/${id}/edit`)}
              onView={(code) => go({ view: 'viewer', code }, `${NAV_PATHS.dashboard}/${code}/view`)}
            />
          ) : null}
          {route.nav === 'share' ? <SharePage /> : null}
          {route.nav === 'theme' ? <ThemePage /> : null}
          {route.nav === 'querylog' ? <QueryLogPage /> : null}
          {route.nav === 'extract' ? <ExtractPage /> : null}
          {route.nav === 'preagg' ? <PreAggregatePage /> : null}
          {route.nav === 'subscription' ? <SubscriptionPage /> : null}
          {route.nav === 'export' ? <ExportPage /> : null}
        </Content>
      </Layout>
    </Layout>
  );
}
