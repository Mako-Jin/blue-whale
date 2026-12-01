// CRM 子应用根组件：客户、公海、线索、商机、报价、预测与目标，菜单按权限码过滤
import { useMemo } from 'react';
import { Layout, Menu, Typography } from 'antd';
import type { MenuProps } from 'antd';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import CustomerList from './pages/customer';
import CustomerDetail from './pages/customer/detail';
import PoolList from './pages/pool';
import LeadList from './pages/lead';
import OpportunityPage from './pages/opportunity';
import QuotePage from './pages/quote';
import ForecastPage from './pages/forecast';
import ContractPage from './pages/contract';
import CollectionPage from './pages/collection';
import OrderPage from './pages/order';
import InvoicePage from './pages/invoice';
import ArPage from './pages/ar';
import TicketPage from './pages/ticket';
import ServiceSlaPage from './pages/service-sla';
import KbPage from './pages/kb';
import SatisfactionPage from './pages/satisfaction';
import ReturnPage from './pages/return';
import MarketingPage from './pages/marketing';
import AnalyticsPage from './pages/analytics';
import ActionPlanPage from './pages/action-plan';
import CustomerToolsPage from './pages/customer/tools';
import { hasPermission } from './utils/permission';
import { useI18n } from './i18n';
import type { MessageKey } from './i18n/messages';

const { Header, Content, Sider } = Layout;

/** 单个菜单项定义：labelKey 指向词条，渲染期再翻译 */
interface MenuItem {
  key: string;
  labelKey: MessageKey;
  permission: string;
}

/** 全部菜单项：permission 为空表示登录即可见 */
const MENU_ITEMS: MenuItem[] = [
  { key: '/customer', labelKey: 'nav.customer', permission: 'sys:crm:customer:list' },
  { key: '/customer/tools', labelKey: 'nav.customerTools', permission: 'sys:crm:customer:import' },
  { key: '/pool', labelKey: 'nav.pool', permission: 'sys:crm:pool:view' },
  { key: '/lead', labelKey: 'nav.lead', permission: 'sys:crm:lead:list' },
  { key: '/opportunity', labelKey: 'nav.opportunity', permission: 'sys:crm:opportunity:list' },
  { key: '/quote', labelKey: 'nav.quote', permission: 'sys:crm:quote:list' },
  { key: '/forecast', labelKey: 'nav.forecast', permission: 'sys:crm:forecast:list' },
  { key: '/contract', labelKey: 'nav.contract', permission: 'sys:crm:contract:list' },
  { key: '/collection', labelKey: 'nav.collection', permission: 'sys:crm:collection:list' },
  { key: '/order', labelKey: 'nav.order', permission: 'sys:crm:order:list' },
  { key: '/invoice', labelKey: 'nav.invoice', permission: 'sys:crm:invoice:list' },
  { key: '/ar', labelKey: 'nav.ar', permission: 'sys:crm:ar:reconcile' },
  { key: '/ticket', labelKey: 'nav.ticket', permission: 'sys:crm:ticket:list' },
  { key: '/service-sla', labelKey: 'nav.serviceSla', permission: 'sys:crm:service:sla:manage' },
  { key: '/kb', labelKey: 'nav.kb', permission: 'sys:crm:kb:list' },
  { key: '/satisfaction', labelKey: 'nav.satisfaction', permission: 'sys:crm:survey:manage' },
  { key: '/return', labelKey: 'nav.return', permission: 'sys:crm:return:list' },
  { key: '/campaign', labelKey: 'nav.campaign', permission: 'sys:crm:campaign:list' },
  { key: '/nurture', labelKey: 'nav.nurture', permission: 'sys:crm:nurture:manage' },
  { key: '/marketing-send', labelKey: 'nav.marketingSend', permission: 'sys:crm:marketing:send' },
  { key: '/partner', labelKey: 'nav.partner', permission: 'sys:crm:partner:manage' },
  { key: '/dashboard', labelKey: 'nav.dashboard', permission: 'sys:crm:analytics:dashboard' },
  { key: '/analytics/funnel', labelKey: 'nav.funnel', permission: 'sys:crm:analytics:funnel' },
  {
    key: '/analytics/customer',
    labelKey: 'nav.customerAnalytics',
    permission: 'sys:crm:analytics:customer',
  },
  { key: '/analytics/ranking', labelKey: 'nav.ranking', permission: 'sys:crm:analytics:ranking' },
  {
    key: '/analytics/collection',
    labelKey: 'nav.collectionAnalytics',
    permission: 'sys:crm:analytics:collection',
  },
  { key: '/action-plan', labelKey: 'nav.actionPlan', permission: 'sys:crm:action:plan' },
  {
    key: '/analytics/snapshot',
    labelKey: 'nav.snapshot',
    permission: 'sys:crm:analytics:dashboard',
  },
  { key: '/analytics/export', labelKey: 'nav.dataExport', permission: 'sys:crm:export' },
];

/** 菜单 key 按长度倒序：否则 /customer 会抢走 /customer/tools 的高亮 */
const SELECT_KEYS = [...MENU_ITEMS]
  .map((item) => item.key)
  .sort((left, right) => right.length - left.length);

/**
 * 解析当前选中菜单：详情页归属于客户管理。
 *
 * @param pathname 当前路径
 * @returns 选中的菜单 key
 */
function resolveSelectedKey(pathname: string): string {
  const hit = SELECT_KEYS.find((key) => pathname === key || pathname.startsWith(`${key}/`));
  return hit ?? pathname;
}

export function CrmLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useI18n();

  const menuItems = useMemo<MenuProps['items']>(
    () =>
      MENU_ITEMS.filter((item) => !item.permission || hasPermission(item.permission)).map(
        ({ key, labelKey }) => ({ key, label: t(labelKey) }),
      ),
    [t],
  );

  return (
    <Layout style={{ minHeight: '100%' }}>
      <Header style={{ display: 'flex', alignItems: 'center', color: '#fff' }}>
        <span style={{ fontSize: 16, fontWeight: 600 }}>Whale CRM - {t('shell.appTitle')}</span>
        <Typography.Text style={{ color: 'rgba(255,255,255,0.65)', marginLeft: 12 }}>
          {t('shell.subtitle')}
        </Typography.Text>
      </Header>
      <Layout>
        <Sider width={200} theme="light">
          <Menu
            mode="inline"
            selectedKeys={[resolveSelectedKey(location.pathname)]}
            items={menuItems}
            onClick={({ key }) => navigate(key)}
          />
        </Sider>
        <Content style={{ padding: 16, background: '#f5f6f8' }}>
          <Routes>
            <Route path="/customer" element={<CustomerList />} />
            <Route path="/customer/tools" element={<CustomerToolsPage />} />
            <Route path="/customer/:id" element={<CustomerDetail />} />
            <Route path="/pool" element={<PoolList />} />
            <Route path="/lead" element={<LeadList />} />
            <Route path="/opportunity" element={<OpportunityPage />} />
            <Route path="/opportunity/funnel" element={<OpportunityPage />} />
            <Route path="/quote" element={<QuotePage />} />
            <Route path="/forecast" element={<ForecastPage />} />
            <Route path="/contract" element={<ContractPage />} />
            <Route path="/collection" element={<CollectionPage />} />
            <Route path="/order" element={<OrderPage />} />
            <Route path="/invoice" element={<InvoicePage />} />
            <Route path="/ar" element={<ArPage />} />
            <Route path="/ticket" element={<TicketPage />} />
            <Route path="/service-sla" element={<ServiceSlaPage />} />
            <Route path="/kb" element={<KbPage />} />
            <Route path="/satisfaction" element={<SatisfactionPage />} />
            <Route path="/return" element={<ReturnPage />} />
            <Route path="/campaign" element={<MarketingPage tab="campaign" />} />
            <Route path="/nurture" element={<MarketingPage tab="nurture" />} />
            <Route path="/marketing-send" element={<MarketingPage tab="send" />} />
            <Route path="/partner" element={<MarketingPage tab="partner" />} />
            <Route path="/dashboard" element={<AnalyticsPage tab="dashboard" />} />
            <Route path="/analytics/funnel" element={<AnalyticsPage tab="funnel" />} />
            <Route path="/analytics/customer" element={<AnalyticsPage tab="customer" />} />
            <Route path="/analytics/ranking" element={<AnalyticsPage tab="ranking" />} />
            <Route path="/analytics/collection" element={<AnalyticsPage tab="collection" />} />
            <Route path="/analytics/snapshot" element={<AnalyticsPage tab="snapshot" />} />
            <Route path="/analytics/export" element={<AnalyticsPage tab="export" />} />
            <Route path="/action-plan" element={<ActionPlanPage />} />
            <Route path="*" element={<Navigate to="/customer" replace />} />
          </Routes>
        </Content>
      </Layout>
    </Layout>
  );
}

export default function App() {
  return (
    <BrowserRouter basename="/crm">
      <CrmLayout />
    </BrowserRouter>
  );
}
