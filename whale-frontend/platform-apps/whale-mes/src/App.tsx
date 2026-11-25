// MES 子应用根组件：左侧菜单 + 路由，工作台包含工单 / 派工 / 执行 / 看板 / 主数据 / 追溯 / 质量 / 设备 / 采集
import { useMemo, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Layout, Menu } from 'antd';
import type { MenuProps } from 'antd';
import List from './pages/List';
import MasterDataPage from './pages/MasterDataPage';
import DispatchPage from './pages/DispatchPage';
import SchedulingPage from './pages/SchedulingPage';
import ExecutionPage from './pages/ExecutionPage';
import BoardPage from './pages/BoardPage';
import TracePage from './pages/TracePage';
import QualityPage from './pages/QualityPage';
import EquipmentPage from './pages/EquipmentPage';
import CollectPage from './pages/CollectPage';
import WorkforcePage from './pages/WorkforcePage';
import DashboardPage from './pages/DashboardPage';
import FormModal from './pages/Form';
import type { MesWorkOrder } from './api/mes';
import { useI18n } from './i18n';
import type { MessageKey } from './i18n/messages';

const { Header, Content, Sider } = Layout;

/** 菜单项：生产工单 / 调度派工 / 生产执行 / 生产看板 / 基础主数据 / 物料追溯 / 线边仓 / 车间质量 / 设备 / 采集。
 *
 * 只存词条键，渲染时现翻——文案在模块级被求值一次会把语言冻在首屏。
 */
const MENU_ITEMS: { key: string; labelKey: MessageKey }[] = [
  { key: '/dashboard', labelKey: 'nav.dashboard' },
  { key: '/work-order', labelKey: 'nav.workOrder' },
  { key: '/dispatch', labelKey: 'nav.dispatch' },
  { key: '/dispatch/schedule', labelKey: 'nav.schedule' },
  { key: '/execution', labelKey: 'nav.execution' },
  { key: '/board', labelKey: 'nav.board' },
  { key: '/master-data', labelKey: 'nav.masterData' },
  { key: '/trace', labelKey: 'nav.trace' },
  { key: '/line-side', labelKey: 'nav.lineSide' },
  { key: '/quality/plan', labelKey: 'nav.qualityPlan' },
  { key: '/quality/first-article', labelKey: 'nav.qualityFirstArticle' },
  { key: '/quality/ipqc', labelKey: 'nav.qualityIpqc' },
  { key: '/quality/ncr', labelKey: 'nav.qualityNcr' },
  { key: '/quality/disposition', labelKey: 'nav.qualityDisposition' },
  { key: '/quality/rework', labelKey: 'nav.qualityRework' },
  { key: '/quality/spc', labelKey: 'nav.qualitySpc' },
  { key: '/quality/board', labelKey: 'nav.qualityBoard' },
  { key: '/equipment/ledger', labelKey: 'nav.equipmentLedger' },
  { key: '/equipment/status', labelKey: 'nav.equipmentStatus' },
  { key: '/equipment/maintenance', labelKey: 'nav.equipmentMaintenance' },
  { key: '/equipment/repair', labelKey: 'nav.equipmentRepair' },
  { key: '/equipment/spare', labelKey: 'nav.equipmentSpare' },
  { key: '/equipment/oee', labelKey: 'nav.equipmentOee' },
  { key: '/collect/device', labelKey: 'nav.collectDevice' },
  { key: '/collect/point', labelKey: 'nav.collectPoint' },
  { key: '/collect/sample', labelKey: 'nav.collectSample' },
  { key: '/collect/board', labelKey: 'nav.collectBoard' },
  { key: '/collect/archive', labelKey: 'nav.collectArchive' },
  { key: '/workforce/team', labelKey: 'nav.workforceTeam' },
  { key: '/workforce/shift', labelKey: 'nav.workforceShift' },
  { key: '/workforce/handover', labelKey: 'nav.workforceHandover' },
  { key: '/workforce/work-hour', labelKey: 'nav.workforceWorkHour' },
  { key: '/workforce/performance', labelKey: 'nav.workforcePerformance' },
  { key: '/workforce/skill', labelKey: 'nav.workforceSkill' },
];

/**
 * 当前菜单定位键：最长前缀优先。
 *
 * 直接把 key 列表按长度倒序，避免 `/dispatch` 抢走 `/dispatch/schedule`
 * （手写第二份清单最容易在加菜单时漏改，这里改为从 MENU_ITEMS 派生）。
 */
const MENU_KEYS = MENU_ITEMS.map((item) => item.key).sort((a, b) => b.length - a.length);

/** 应用外壳：菜单、内容区与工单表单弹窗（单独导出供语言回归测试挂载） */
export function MesShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useI18n();
  // 菜单文案必须在这里现翻：放进模块级常量会把语言冻在首屏
  const menuItems: MenuProps['items'] = useMemo(
    () => MENU_ITEMS.map(({ key, labelKey }) => ({ key, label: t(labelKey) })),
    [t],
  );
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<MesWorkOrder | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const selectedKey = MENU_KEYS.find((key) => location.pathname.startsWith(key)) ?? '/work-order';

  const handleMenuClick: MenuProps['onClick'] = ({ key }) => {
    navigate(key);
  };

  const handleEdit = (item: MesWorkOrder) => {
    setEditing(item);
    setFormOpen(true);
  };

  const handleCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const handleSaved = () => {
    setFormOpen(false);
    setEditing(null);
    setRefreshKey((key) => key + 1);
  };

  return (
    <Layout style={{ minHeight: '100%' }}>
      <Header style={{ display: 'flex', alignItems: 'center', color: '#fff' }}>
        <span style={{ fontSize: 16, fontWeight: 600 }}>Whale MES - {t('shell.appTitle')}</span>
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
          <Routes>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route
              path="/work-order"
              element={<List refreshKey={refreshKey} onCreate={handleCreate} onEdit={handleEdit} />}
            />
            <Route path="/master-data" element={<MasterDataPage />} />
            <Route path="/dispatch" element={<DispatchPage />} />
            <Route path="/dispatch/schedule" element={<SchedulingPage />} />
            <Route path="/execution" element={<ExecutionPage />} />
            <Route path="/board" element={<BoardPage />} />
            <Route path="/trace" element={<TracePage initialTab="barcode" />} />
            <Route path="/trace/barcode" element={<TracePage initialTab="barcode" />} />
            <Route path="/trace/batch" element={<TracePage initialTab="batch" />} />
            <Route path="/trace/query" element={<TracePage initialTab="query" />} />
            <Route path="/trace/scan" element={<TracePage initialTab="scan" />} />
            <Route path="/trace/scan-rule" element={<TracePage initialTab="scan" />} />
            <Route path="/line-side" element={<TracePage initialTab="stock" />} />
            <Route path="/line-side/stock" element={<TracePage initialTab="stock" />} />
            <Route path="/line-side/replenishment" element={<TracePage initialTab="replenish" />} />
            <Route path="/quality" element={<QualityPage initialTab="plan" />} />
            <Route path="/quality/plan" element={<QualityPage initialTab="plan" />} />
            <Route
              path="/quality/first-article"
              element={<QualityPage initialTab="first-article" />}
            />
            <Route path="/quality/ipqc" element={<QualityPage initialTab="ipqc" />} />
            <Route path="/quality/ncr" element={<QualityPage initialTab="ncr" />} />
            <Route path="/quality/disposition" element={<QualityPage initialTab="disposition" />} />
            <Route path="/quality/rework" element={<QualityPage initialTab="rework" />} />
            <Route path="/quality/spc" element={<QualityPage initialTab="spc" />} />
            <Route path="/quality/board" element={<QualityPage initialTab="board" />} />
            <Route path="/equipment" element={<EquipmentPage initialTab="ledger" />} />
            <Route path="/equipment/ledger" element={<EquipmentPage initialTab="ledger" />} />
            <Route path="/equipment/status" element={<EquipmentPage initialTab="status" />} />
            <Route
              path="/equipment/maintenance"
              element={<EquipmentPage initialTab="maintenance" />}
            />
            <Route path="/equipment/repair" element={<EquipmentPage initialTab="repair" />} />
            <Route path="/equipment/spare" element={<EquipmentPage initialTab="spare" />} />
            <Route path="/equipment/oee" element={<EquipmentPage initialTab="oee" />} />
            <Route path="/collect" element={<CollectPage initialTab="device" />} />
            <Route path="/collect/device" element={<CollectPage initialTab="device" />} />
            <Route path="/collect/point" element={<CollectPage initialTab="point" />} />
            <Route path="/collect/sample" element={<CollectPage initialTab="sample" />} />
            <Route path="/collect/board" element={<CollectPage initialTab="board" />} />
            <Route path="/collect/archive" element={<CollectPage initialTab="archive" />} />
            <Route path="/workforce" element={<WorkforcePage initialTab="team" />} />
            <Route path="/workforce/team" element={<WorkforcePage initialTab="team" />} />
            <Route path="/workforce/shift" element={<WorkforcePage initialTab="shift" />} />
            <Route path="/workforce/handover" element={<WorkforcePage initialTab="handover" />} />
            <Route path="/workforce/work-hour" element={<WorkforcePage initialTab="work-hour" />} />
            <Route
              path="/workforce/performance"
              element={<WorkforcePage initialTab="performance" />}
            />
            <Route path="/workforce/skill" element={<WorkforcePage initialTab="skill" />} />
            <Route path="*" element={<Navigate to="/work-order" replace />} />
          </Routes>
        </Content>
      </Layout>
      <FormModal
        open={formOpen}
        initial={editing}
        onCancel={() => setFormOpen(false)}
        onSaved={handleSaved}
      />
    </Layout>
  );
}

export default function App() {
  return (
    <BrowserRouter basename="/mes">
      <MesShell />
    </BrowserRouter>
  );
}
