// BI 子应用根组件：左侧「数据源 / 数据集 / 图表库」，右侧渲染对应页面
//
// 基座以 activeRule=/bi 挂载；M1 仍是页内导航（本地 state），不引 react-router
// （子应用只有三级视图，路由库反而增加 qiankun 下的 basename 麻烦）。

import { useEffect, useState } from 'react';
import { Layout, Menu, Typography } from 'antd';
import DatasourcePage from './pages/DatasourcePage';
import DatasetPage from './pages/DatasetPage';
import ChartPage from './pages/ChartPage';
import { messages as m } from './messages';

const { Header, Sider, Content } = Layout;

type NavKey = 'datasource' | 'dataset' | 'chart';

/** 侧边菜单（M1 增加图表库） */
const NAV_ITEMS = [
  { key: 'datasource', label: m.navDatasource },
  { key: 'dataset', label: m.navDataset },
  { key: 'chart', label: m.navChart },
];

/** 菜单 path 由 auth 种子下发，子应用需按 URL 还原当前页（如 /bi/chart）。 */
function navFromPath(pathname: string): NavKey {
  if (pathname.includes('/chart')) {
    return 'chart';
  }
  return pathname.includes('/dataset') ? 'dataset' : 'datasource';
}

/** 导航键 → 菜单 path */
const NAV_PATHS: Record<NavKey, string> = {
  datasource: '/bi/datasource',
  dataset: '/bi/dataset',
  chart: '/bi/chart',
};

export default function App() {
  const [nav, setNav] = useState<NavKey>(() => navFromPath(window.location.pathname));

  useEffect(() => {
    const syncFromPath = () => setNav(navFromPath(window.location.pathname));
    window.addEventListener('popstate', syncFromPath);
    return () => window.removeEventListener('popstate', syncFromPath);
  }, []);

  const changeNav = (key: NavKey) => {
    setNav(key);
    const path = NAV_PATHS[key];
    if (window.location.pathname !== path) {
      window.history.replaceState(null, '', path);
    }
  };

  return (
    <Layout className="bi-layout">
      <Header className="bi-header">
        <Typography.Text className="bi-brand">{m.appTitle}</Typography.Text>
      </Header>
      <Layout>
        <Sider className="bi-sider" width={200} theme="light">
          <Menu
            mode="inline"
            selectedKeys={[nav]}
            items={NAV_ITEMS}
            onClick={({ key }) => changeNav(key as NavKey)}
            style={{ borderInlineEnd: 'none' }}
          />
        </Sider>
        <Content className="bi-content">
          {nav === 'datasource' ? <DatasourcePage /> : null}
          {nav === 'dataset' ? <DatasetPage /> : null}
          {nav === 'chart' ? <ChartPage /> : null}
        </Content>
      </Layout>
    </Layout>
  );
}
