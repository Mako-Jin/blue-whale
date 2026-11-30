// ERP 子应用根组件：Layout + 菜单，物料/供应商/主数据/凭证/应收应付/报表/供应链
import { useMemo, useState } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { Layout, Menu } from 'antd';
import type { MenuProps } from 'antd';
import List from './pages/List';
import FormModal from './pages/Form';
import SupplierList from './pages/SupplierList';
import SupplierFormModal from './pages/SupplierForm';
import MasterDataPage from './pages/MasterDataPage';
import VoucherPage from './pages/VoucherPage';
import ArApPage from './pages/ArApPage';
import ReportPage from './pages/ReportPage';
import AssetPage from './pages/AssetPage';
import CostPage from './pages/CostPage';
import BudgetPage from './pages/BudgetPage';
import TreasuryPage from './pages/TreasuryPage';
import PurchaseOrderPage from './pages/PurchaseOrderPage';
import SalesOrderPage from './pages/SalesOrderPage';
import StockPage from './pages/StockPage';
import TransferPage from './pages/TransferPage';
import StocktakePage from './pages/StocktakePage';
import PurchaseReturnPage from './pages/PurchaseReturnPage';
import SalesReturnPage from './pages/SalesReturnPage';
import PurchaseRequisitionPage from './pages/PurchaseRequisitionPage';
import SalesQuotationPage from './pages/SalesQuotationPage';
import PriceListPage from './pages/PriceListPage';
import SafetyStockPage from './pages/SafetyStockPage';
import ForecastPage from './pages/ForecastPage';
import MpsPage from './pages/MpsPage';
import ProductionPage from './pages/ProductionPage';
import MrpRunPage from './pages/MrpRunPage';
import MrpOrderPage from './pages/MrpOrderPage';
import WorkCenterPage from './pages/WorkCenterPage';
import CrpPage from './pages/CrpPage';
import MesReconcilePage from './pages/MesReconcilePage';
import EmployeePage from './pages/EmployeePage';
import AttendancePage from './pages/AttendancePage';
import PayrollPage from './pages/PayrollPage';
import PerformancePage from './pages/PerformancePage';
import QcInspectionPage from './pages/QcInspectionPage';
import QcEquipmentPage from './pages/QcEquipmentPage';
import QcMetrologyPage from './pages/QcMetrologyPage';
import AnalyticsPage from './pages/AnalyticsPage';
import { useI18n } from './i18n';
import type { MessageKey } from './i18n/messages';
import { type ErpItem, type ErpSupplier } from './api/erp';

const { Header, Content, Sider } = Layout;

/** 菜单项：key 为菜单标识，labelKey 为词条键（渲染期 t(labelKey) 现翻） */
const MENU_ITEMS: Array<{ key: string; labelKey: MessageKey }> = [
  { key: 'item-list', labelKey: 'nav.item-list' },
  { key: 'item-create', labelKey: 'nav.item-create' },
  { key: 'supplier-list', labelKey: 'nav.supplier-list' },
  { key: 'supplier-create', labelKey: 'nav.supplier-create' },
  { key: 'masterdata', labelKey: 'nav.masterdata' },
  { key: 'voucher', labelKey: 'nav.voucher' },
  { key: 'arap', labelKey: 'nav.arap' },
  { key: 'report', labelKey: 'nav.report' },
  { key: 'asset', labelKey: 'nav.asset' },
  { key: 'cost', labelKey: 'nav.cost' },
  { key: 'budget', labelKey: 'nav.budget' },
  { key: 'treasury', labelKey: 'nav.treasury' },
  { key: 'purchase', labelKey: 'nav.purchase' },
  { key: 'sales', labelKey: 'nav.sales' },
  { key: 'stock', labelKey: 'nav.stock' },
  { key: 'transfer', labelKey: 'nav.transfer' },
  { key: 'stocktake', labelKey: 'nav.stocktake' },
  { key: 'purchase-return', labelKey: 'nav.purchase-return' },
  { key: 'sales-return', labelKey: 'nav.sales-return' },
  { key: 'purchase-requisition', labelKey: 'nav.purchase-requisition' },
  { key: 'sales-quotation', labelKey: 'nav.sales-quotation' },
  { key: 'price-list', labelKey: 'nav.price-list' },
  { key: 'safety-stock', labelKey: 'nav.safety-stock' },
  { key: 'forecast', labelKey: 'nav.forecast' },
  { key: 'mps', labelKey: 'nav.mps' },
  { key: 'production', labelKey: 'nav.production' },
  { key: 'work-center', labelKey: 'nav.work-center' },
  { key: 'crp', labelKey: 'nav.crp' },
  { key: 'mes-reconcile', labelKey: 'nav.mes-reconcile' },
  { key: 'mrp-run', labelKey: 'nav.mrp-run' },
  { key: 'mrp-order', labelKey: 'nav.mrp-order' },
  { key: 'hr-employee', labelKey: 'nav.hr-employee' },
  { key: 'hr-attendance', labelKey: 'nav.hr-attendance' },
  { key: 'hr-payroll', labelKey: 'nav.hr-payroll' },
  { key: 'hr-performance', labelKey: 'nav.hr-performance' },
  { key: 'qc-inspection', labelKey: 'nav.qc-inspection' },
  { key: 'qc-equipment', labelKey: 'nav.qc-equipment' },
  { key: 'qc-metrology', labelKey: 'nav.qc-metrology' },
  { key: 'bi-cockpit', labelKey: 'nav.bi-cockpit' },
  { key: 'bi-cube', labelKey: 'nav.bi-cube' },
  { key: 'bi-report', labelKey: 'nav.bi-report' },
  { key: 'bi-alert', labelKey: 'nav.bi-alert' },
];

type PageKind =
  | 'item'
  | 'supplier'
  | 'masterdata'
  | 'voucher'
  | 'arap'
  | 'report'
  | 'asset'
  | 'cost'
  | 'budget'
  | 'treasury'
  | 'purchase'
  | 'sales'
  | 'stock'
  | 'transfer'
  | 'stocktake'
  | 'purchase-return'
  | 'sales-return'
  | 'purchase-requisition'
  | 'sales-quotation'
  | 'price-list'
  | 'safety-stock'
  | 'forecast'
  | 'mps'
  | 'production'
  | 'work-center'
  | 'crp'
  | 'mes-reconcile'
  | 'mrp-run'
  | 'mrp-order'
  | 'hr-employee'
  | 'hr-attendance'
  | 'hr-payroll'
  | 'hr-performance'
  | 'qc-inspection'
  | 'qc-equipment'
  | 'qc-metrology'
  | 'bi-cockpit'
  | 'bi-cube'
  | 'bi-report'
  | 'bi-alert';

/** 按宿主菜单路径决定初始页 */
function initialPage(): PageKind {
  const path = window.location.pathname;
  if (path.includes('/erp/master-data')) return 'masterdata';
  if (path.includes('/erp/finance/voucher')) return 'voucher';
  if (path.includes('/erp/finance/arap')) return 'arap';
  if (path.includes('/erp/finance/asset')) return 'asset';
  if (path.includes('/erp/finance/cost')) return 'cost';
  if (path.includes('/erp/finance/budget')) return 'budget';
  if (path.includes('/erp/finance/treasury')) return 'treasury';
  if (path.includes('/erp/finance/report')) return 'report';
  if (path.includes('/erp/scm/purchase-return')) return 'purchase-return';
  if (path.includes('/erp/scm/sales-return')) return 'sales-return';
  if (path.includes('/erp/scm/purchase-requisition')) return 'purchase-requisition';
  if (path.includes('/erp/scm/sales-quotation')) return 'sales-quotation';
  if (path.includes('/erp/scm/price-list')) return 'price-list';
  if (path.includes('/erp/scm/safety-stock')) return 'safety-stock';
  if (path.includes('/erp/scm/purchase')) return 'purchase';
  if (path.includes('/erp/scm/sales')) return 'sales';
  if (path.includes('/erp/scm/stocktake')) return 'stocktake';
  if (path.includes('/erp/scm/transfer')) return 'transfer';
  if (path.includes('/erp/scm/stock')) return 'stock';
  if (path.includes('/erp/mfg/mrp/planned-order')) return 'mrp-order';
  if (path.includes('/erp/mfg/mrp')) return 'mrp-run';
  if (path.includes('/erp/mfg/forecast')) return 'forecast';
  if (path.includes('/erp/mfg/mps')) return 'mps';
  if (path.includes('/erp/mfg/work-center')) return 'work-center';
  if (path.includes('/erp/mfg/crp')) return 'crp';
  if (path.includes('/erp/mfg/mes-reconcile')) return 'mes-reconcile';
  if (path.includes('/erp/mfg/production')) return 'production';
  if (path.includes('/erp/hr/employee')) return 'hr-employee';
  if (path.includes('/erp/hr/attendance')) return 'hr-attendance';
  if (path.includes('/erp/hr/payroll')) return 'hr-payroll';
  if (path.includes('/erp/hr/performance')) return 'hr-performance';
  if (path.includes('/erp/qc/inspection')) return 'qc-inspection';
  if (path.includes('/erp/qc/equipment')) return 'qc-equipment';
  if (path.includes('/erp/qc/metrology')) return 'qc-metrology';
  if (path.includes('/erp/bi/cockpit')) return 'bi-cockpit';
  if (path.includes('/erp/bi/cube')) return 'bi-cube';
  if (path.includes('/erp/bi/report')) return 'bi-report';
  if (path.includes('/erp/bi/alert')) return 'bi-alert';
  if (path.includes('/erp/supplier')) return 'supplier';
  return 'item';
}

/** 初始菜单选中项（存量页面使用 list 后缀 key） */
function initialKey(): string {
  const page = initialPage();
  return page === 'item' || page === 'supplier' ? `${page}-list` : page;
}

/** 菜单 key 到页面 */
function pageOfKey(key: string): PageKind {
  if (key.startsWith('supplier')) return 'supplier';
  if (
    key === 'masterdata' ||
    key === 'voucher' ||
    key === 'arap' ||
    key === 'report' ||
    key === 'asset' ||
    key === 'cost' ||
    key === 'budget' ||
    key === 'treasury' ||
    key === 'purchase' ||
    key === 'sales' ||
    key === 'stock' ||
    key === 'transfer' ||
    key === 'stocktake' ||
    key === 'purchase-return' ||
    key === 'sales-return' ||
    key === 'purchase-requisition' ||
    key === 'sales-quotation' ||
    key === 'price-list' ||
    key === 'safety-stock' ||
    key === 'forecast' ||
    key === 'mps' ||
    key === 'production' ||
    key === 'work-center' ||
    key === 'crp' ||
    key === 'mes-reconcile' ||
    key === 'mrp-run' ||
    key === 'mrp-order' ||
    key === 'hr-employee' ||
    key === 'hr-attendance' ||
    key === 'hr-payroll' ||
    key === 'hr-performance' ||
    key === 'qc-inspection' ||
    key === 'qc-equipment' ||
    key === 'qc-metrology' ||
    key === 'bi-cockpit' ||
    key === 'bi-cube' ||
    key === 'bi-report' ||
    key === 'bi-alert'
  ) {
    return key;
  }
  return 'item';
}

/** 页面标题键（与菜单共用 nav.* 词条） */
const PAGE_TITLE: Record<PageKind, MessageKey> = {
  item: 'nav.item-list',
  supplier: 'nav.supplier-list',
  masterdata: 'nav.masterdata',
  voucher: 'nav.voucher',
  arap: 'nav.arap',
  report: 'nav.report',
  asset: 'nav.asset',
  cost: 'nav.cost',
  budget: 'nav.budget',
  treasury: 'nav.treasury',
  purchase: 'nav.purchase',
  sales: 'nav.sales',
  stock: 'nav.stock',
  transfer: 'nav.transfer',
  stocktake: 'nav.stocktake',
  'purchase-return': 'nav.purchase-return',
  'sales-return': 'nav.sales-return',
  'purchase-requisition': 'nav.purchase-requisition',
  'sales-quotation': 'nav.sales-quotation',
  'price-list': 'nav.price-list',
  'safety-stock': 'nav.safety-stock',
  forecast: 'nav.forecast',
  mps: 'nav.mps',
  production: 'nav.production',
  'work-center': 'nav.work-center',
  crp: 'nav.crp',
  'mes-reconcile': 'nav.mes-reconcile',
  'mrp-run': 'nav.mrp-run',
  'mrp-order': 'nav.mrp-order',
  'hr-employee': 'nav.hr-employee',
  'hr-attendance': 'nav.hr-attendance',
  'hr-payroll': 'nav.hr-payroll',
  'hr-performance': 'nav.hr-performance',
  'qc-inspection': 'nav.qc-inspection',
  'qc-equipment': 'nav.qc-equipment',
  'qc-metrology': 'nav.qc-metrology',
  'bi-cockpit': 'nav.bi-cockpit',
  'bi-cube': 'nav.bi-cube',
  'bi-report': 'nav.bi-report',
  'bi-alert': 'nav.bi-alert',
};

export default function App() {
  const { t } = useI18n();
  const [page, setPage] = useState<PageKind>(initialPage);
  const [selectedKey, setSelectedKey] = useState(initialKey);
  const [itemFormOpen, setItemFormOpen] = useState(false);
  const [supplierFormOpen, setSupplierFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ErpItem | null>(null);
  const [editingSupplier, setEditingSupplier] = useState<ErpSupplier | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  // 菜单标签渲染期现翻：把中文冻在模块级常量里，切语言后只有刷新才变
  const menuItems = useMemo<MenuProps['items']>(
    () => MENU_ITEMS.map(({ key, labelKey }) => ({ key, label: t(labelKey) })),
    [t],
  );

  const handleMenuClick: MenuProps['onClick'] = ({ key }) => {
    setSelectedKey(key);
    if (key === 'item-create') {
      setPage('item');
      setEditingItem(null);
      setItemFormOpen(true);
      return;
    }
    if (key === 'supplier-create') {
      setPage('supplier');
      setEditingSupplier(null);
      setSupplierFormOpen(true);
      return;
    }
    setPage(pageOfKey(key));
  };

  const handleEditItem = (item: ErpItem) => {
    setEditingItem(item);
    setItemFormOpen(true);
  };

  const handleEditSupplier = (supplier: ErpSupplier) => {
    setEditingSupplier(supplier);
    setSupplierFormOpen(true);
  };

  const handleSaved = () => {
    setItemFormOpen(false);
    setSupplierFormOpen(false);
    setEditingItem(null);
    setEditingSupplier(null);
    setRefreshKey((key) => key + 1);
  };

  return (
    <BrowserRouter basename="/erp">
      <Layout style={{ minHeight: '100%' }}>
        <Header style={{ display: 'flex', alignItems: 'center', color: '#fff' }}>
          <span style={{ fontSize: 16, fontWeight: 600 }}>
            Whale ERP - {t(PAGE_TITLE[page])}
          </span>
        </Header>
        <Layout>
          <Sider width={200} theme="light">
            <Menu
              mode="inline"
              selectedKeys={[selectedKey]}
              items={menuItems}
              onClick={handleMenuClick}
            />
          </Sider>
          <Content style={{ padding: 16 }}>
            {page === 'supplier' ? (
              <SupplierList
                refreshKey={refreshKey}
                onCreate={() => {
                  setEditingSupplier(null);
                  setSupplierFormOpen(true);
                }}
                onEdit={handleEditSupplier}
              />
            ) : null}
            {page === 'item' ? (
              <List
                refreshKey={refreshKey}
                onCreate={() => {
                  setEditingItem(null);
                  setItemFormOpen(true);
                }}
                onEdit={handleEditItem}
              />
            ) : null}
            {page === 'masterdata' ? <MasterDataPage /> : null}
            {page === 'voucher' ? <VoucherPage /> : null}
            {page === 'arap' ? <ArApPage /> : null}
            {page === 'report' ? <ReportPage /> : null}
            {page === 'asset' ? <AssetPage /> : null}
            {page === 'cost' ? <CostPage /> : null}
            {page === 'budget' ? <BudgetPage /> : null}
            {page === 'treasury' ? <TreasuryPage /> : null}
            {page === 'purchase' ? <PurchaseOrderPage /> : null}
            {page === 'sales' ? <SalesOrderPage /> : null}
            {page === 'stock' ? <StockPage /> : null}
            {page === 'transfer' ? <TransferPage /> : null}
            {page === 'stocktake' ? <StocktakePage /> : null}
            {page === 'purchase-return' ? <PurchaseReturnPage /> : null}
            {page === 'sales-return' ? <SalesReturnPage /> : null}
            {page === 'purchase-requisition' ? <PurchaseRequisitionPage /> : null}
            {page === 'sales-quotation' ? <SalesQuotationPage /> : null}
            {page === 'price-list' ? <PriceListPage /> : null}
            {page === 'safety-stock' ? <SafetyStockPage /> : null}
            {page === 'forecast' ? <ForecastPage /> : null}
            {page === 'mps' ? <MpsPage /> : null}
            {page === 'production' ? <ProductionPage /> : null}
            {page === 'work-center' ? <WorkCenterPage /> : null}
            {page === 'crp' ? <CrpPage /> : null}
            {page === 'mes-reconcile' ? <MesReconcilePage /> : null}
            {page === 'mrp-run' ? <MrpRunPage /> : null}
            {page === 'mrp-order' ? <MrpOrderPage /> : null}
            {page === 'hr-employee' ? <EmployeePage /> : null}
            {page === 'hr-attendance' ? <AttendancePage /> : null}
            {page === 'hr-payroll' ? <PayrollPage /> : null}
            {page === 'hr-performance' ? <PerformancePage /> : null}
            {page === 'qc-inspection' ? <QcInspectionPage /> : null}
            {page === 'qc-equipment' ? <QcEquipmentPage /> : null}
            {page === 'qc-metrology' ? <QcMetrologyPage /> : null}
            {page === 'bi-cockpit' ? <AnalyticsPage initialTab="cockpit" /> : null}
            {page === 'bi-cube' ? <AnalyticsPage initialTab="cube" /> : null}
            {page === 'bi-report' ? <AnalyticsPage initialTab="report" /> : null}
            {page === 'bi-alert' ? <AnalyticsPage initialTab="alert" /> : null}
          </Content>
        </Layout>
      </Layout>
      <FormModal
        open={itemFormOpen}
        initial={editingItem}
        onCancel={() => setItemFormOpen(false)}
        onSaved={handleSaved}
      />
      <SupplierFormModal
        open={supplierFormOpen}
        initial={editingSupplier}
        onCancel={() => setSupplierFormOpen(false)}
        onSaved={handleSaved}
      />
    </BrowserRouter>
  );
}
