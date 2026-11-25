// PDM 子应用根组件：图文档/产品结构/零件库/BOM/变更/工艺/协同，受权限码控制菜单可见性
import { useMemo } from 'react';
import { Layout, Menu } from 'antd';
import type { MenuProps } from 'antd';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import DocumentCenter from './pages/document';
import ProductCenter from './pages/ProductCenter';
import PartLibrary from './pages/part';
import PartDedup from './pages/part/dedup';
import BomLibrary from './pages/bom';
import ChangeCenter from './pages/change';
import ChangeOrderCenter from './pages/change/order';
import ChangeNoticeCenter from './pages/change/notice';
import ChangeTraceCenter from './pages/change/trace';
import ProcessRouteCenter from './pages/process';
import DeliverableCenter from './pages/collab/deliverable';
import ReviewCenter from './pages/collab/review';
import PreviewCenter from './pages/collab/preview';
import SyncCenter from './pages/integration/sync';
import ReconcileCenter from './pages/integration/reconcile';
import { hasPermission } from './utils/permission';
import { useI18n } from './i18n';
import type { MessageKey } from './i18n/messages';

const { Header, Content, Sider } = Layout;

/**
 * 全部菜单项：权限码为空表示登录即可见。
 *
 * 只存词条键，渲染时现翻——文案在模块级被求值一次会把语言冻在首屏。
 * 权限过滤也必须在组件内做：模块级只算一次，基座登录态刷新后菜单不会跟着变。
 */
const MENU_ITEMS: { key: string; labelKey: MessageKey; permission: string }[] = [
  { key: '/document', labelKey: 'nav.document', permission: 'sys:pdm:doc:list' },
  { key: '/product', labelKey: 'nav.product', permission: 'sys:pdm:product:list' },
  { key: '/part', labelKey: 'nav.part', permission: 'sys:pdm:part:list' },
  { key: '/part/dedup', labelKey: 'nav.partDedup', permission: 'sys:pdm:part:dedup:list' },
  { key: '/bom', labelKey: 'nav.bom', permission: 'sys:pdm:bom:list' },
  { key: '/change', labelKey: 'nav.change', permission: 'sys:pdm:change:list' },
  { key: '/change/order', labelKey: 'nav.changeOrder', permission: 'sys:pdm:change:order:list' },
  { key: '/change/notice', labelKey: 'nav.changeNotice', permission: 'sys:pdm:change:notice:list' },
  { key: '/change/trace', labelKey: 'nav.changeTrace', permission: 'sys:pdm:change:trace:list' },
  { key: '/process/route', labelKey: 'nav.processRoute', permission: 'sys:pdm:process:list' },
  {
    key: '/collab/deliverable',
    labelKey: 'nav.deliverable',
    permission: 'sys:pdm:collab:deliverable:list',
  },
  { key: '/collab/review', labelKey: 'nav.review', permission: 'sys:pdm:collab:review:list' },
  { key: '/collab/preview', labelKey: 'nav.preview', permission: 'sys:pdm:collab:preview:list' },
  { key: '/integration/sync', labelKey: 'nav.sync', permission: 'sys:pdm:int:sync:list' },
  {
    key: '/integration/reconcile',
    labelKey: 'nav.reconcile',
    permission: 'sys:pdm:int:reconcile:list',
  },
];

/** 外壳（含菜单与路由）：单独导出供语言回归测试挂载 */
export function PdmLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useI18n();

  const menuItems: MenuProps['items'] = useMemo(
    () =>
      MENU_ITEMS.filter((item) => !item.permission || hasPermission(item.permission)).map(
        ({ key, labelKey }) => ({ key, label: t(labelKey) }),
      ),
    [t],
  );

  return (
    <Layout style={{ minHeight: '100%' }}>
      <Header style={{ display: 'flex', alignItems: 'center', color: '#fff' }}>
        <span style={{ fontSize: 16, fontWeight: 600 }}>
          Whale PDM - {t('shell.appTitle')}
        </span>
      </Header>
      <Layout>
        <Sider width={200} theme="light">
          <Menu
            mode="inline"
            selectedKeys={[location.pathname]}
            items={menuItems}
            onClick={({ key }) => navigate(key)}
          />
        </Sider>
        <Content style={{ padding: 16 }}>
          <Routes>
            <Route path="/document" element={<DocumentCenter />} />
            <Route path="/product" element={<ProductCenter />} />
            <Route path="/part" element={<PartLibrary />} />
            <Route path="/part/dedup" element={<PartDedup />} />
            <Route path="/bom" element={<BomLibrary />} />
            <Route path="/change" element={<ChangeCenter />} />
            <Route path="/change/order" element={<ChangeOrderCenter />} />
            <Route path="/change/notice" element={<ChangeNoticeCenter />} />
            <Route path="/change/trace" element={<ChangeTraceCenter />} />
            <Route path="/process/route" element={<ProcessRouteCenter />} />
            <Route path="/collab/deliverable" element={<DeliverableCenter />} />
            <Route path="/collab/review" element={<ReviewCenter />} />
            <Route path="/collab/preview" element={<PreviewCenter />} />
            <Route path="/integration/sync" element={<SyncCenter />} />
            <Route path="/integration/reconcile" element={<ReconcileCenter />} />
            <Route path="*" element={<Navigate to="/document" replace />} />
          </Routes>
        </Content>
      </Layout>
    </Layout>
  );
}

export default function App() {
  return (
    <BrowserRouter basename="/pdm">
      <PdmLayout />
    </BrowserRouter>
  );
}
