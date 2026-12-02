// OA 子应用根组件：审批中心 + 人事模块多路由菜单，按权限码过滤菜单可见性
import { useMemo, useState } from 'react';
import { Button, Drawer, Grid, Layout, Menu } from 'antd';
import type { MenuProps } from 'antd';
import { MenuOutlined } from '@ant-design/icons';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import ApprovalCenter from './pages/approval';
import ApprovalDelegate from './pages/approval/delegate';
import ApprovalMonitor from './pages/approval/monitor';
import LeaveCenter from './pages/hr/leave';
import LeaveTypeCenter from './pages/hr/leave-type';
import LeaveBalanceCenter from './pages/hr/leave-balance';
import ProfileCenter from './pages/hr/profile';
import EmployeeChangePage from './pages/hr/change';
import CalendarCenter from './pages/hr/calendar';
import OvertimePage from './pages/hr/overtime';
import TripPage from './pages/hr/trip';
import AttendancePunchPage from './pages/attendance/punch';
import AttendanceDailyPage from './pages/attendance/daily';
import AttendanceRulesPage from './pages/attendance/rules';
import AttendanceCorrectionPage from './pages/attendance/correction';
import ExpenseApplyPage from './pages/expense/apply';
import ExpenseLedgerPage from './pages/expense/ledger';
import ExpenseCategoryPage from './pages/expense/category';
import VehicleAdminPage from './pages/admin/vehicle';
import SealAdminPage from './pages/admin/seal';
import PurchaseAdminPage from './pages/admin/purchase';
import OutgoingDocPage from './pages/document/outgoing';
import IncomingDocPage from './pages/document/incoming';
import DocumentTemplatePage from './pages/document/template';
import DocumentArchivePage from './pages/document/archive';
import CollabMeetingPage from './pages/collab/meeting';
import CollabNoticePage from './pages/collab/notice';
import CollabTaskPage from './pages/collab/task';
import CollabCalendarPage from './pages/collab/calendar';
import CollabDrivePage from './pages/collab/drive';
import CollabDirectoryPage from './pages/collab/directory';
import CollabWorkbenchPage from './pages/collab/workbench';
import CulturePage from './pages/culture';
import PollPage from './pages/poll';
import SuggestionPage from './pages/suggestion';
import ReportPage from './pages/report';
import { hasPermission } from './utils/permission';
import { useI18n } from './i18n';
import type { MessageKey } from './i18n/messages';

const { Header, Content, Sider } = Layout;

/** 全部菜单项：key 为 basename 之后的路径，labelKey 为词条键，permission 为列表权限码 */
const MENU_ITEMS: Array<{ key: string; labelKey: MessageKey; permission: string }> = [
  { key: '/approval', labelKey: 'nav.approval', permission: 'sys:oa:approval:list' },
  { key: '/approval/delegate', labelKey: 'nav.delegate', permission: 'sys:oa:approval:delegate' },
  { key: '/approval/monitor', labelKey: 'nav.monitor', permission: 'sys:oa:approval:monitor' },
  { key: '/hr/leave', labelKey: 'nav.leave', permission: 'sys:oa:leave:list' },
  { key: '/hr/overtime', labelKey: 'nav.overtime', permission: 'sys:oa:overtime:list' },
  { key: '/hr/trip', labelKey: 'nav.trip', permission: 'sys:oa:trip:list' },
  { key: '/hr/leave-type', labelKey: 'nav.leaveType', permission: 'sys:oa:hr:leave-type:list' },
  { key: '/hr/leave-balance', labelKey: 'nav.leaveBalance', permission: 'sys:oa:hr:balance:list' },
  { key: '/hr/profile', labelKey: 'nav.profile', permission: 'sys:oa:hr:profile:list' },
  { key: '/hr/change', labelKey: 'nav.change', permission: 'sys:oa:hr:change:list' },
  { key: '/hr/calendar', labelKey: 'nav.hrCalendar', permission: 'sys:oa:hr:calendar:list' },
  { key: '/attendance/punch', labelKey: 'nav.punch', permission: 'sys:oa:attendance:record:list' },
  { key: '/attendance/daily', labelKey: 'nav.daily', permission: 'sys:oa:attendance:daily:list' },
  {
    key: '/attendance/rules',
    labelKey: 'nav.attendanceRules',
    permission: 'sys:oa:attendance:config:list',
  },
  {
    key: '/attendance/correction',
    labelKey: 'nav.correction',
    permission: 'sys:oa:attendance:config:list',
  },
  { key: '/expense/apply', labelKey: 'nav.expenseApply', permission: 'sys:oa:expense:list' },
  { key: '/expense/ledger', labelKey: 'nav.expenseLedger', permission: 'sys:oa:expense:list' },
  {
    key: '/expense/category',
    labelKey: 'nav.expenseCategory',
    permission: 'sys:oa:expense:category:list',
  },
  { key: '/admin/vehicle', labelKey: 'nav.vehicle', permission: 'sys:oa:vehicle:list' },
  { key: '/admin/seal', labelKey: 'nav.seal', permission: 'sys:oa:seal:list' },
  { key: '/admin/purchase', labelKey: 'nav.purchase', permission: 'sys:oa:purchase:list' },
  { key: '/document/outgoing', labelKey: 'nav.docOutgoing', permission: 'sys:oa:document:list' },
  { key: '/document/incoming', labelKey: 'nav.docIncoming', permission: 'sys:oa:document:list' },
  {
    key: '/document/template',
    labelKey: 'nav.docTemplate',
    permission: 'sys:oa:document:template',
  },
  { key: '/document/archive', labelKey: 'nav.docArchive', permission: 'sys:oa:document:archive' },
  { key: '/collab/meeting', labelKey: 'nav.meeting', permission: 'sys:oa:meeting:list' },
  { key: '/collab/calendar', labelKey: 'nav.collabCalendar', permission: 'sys:oa:calendar:list' },
  { key: '/collab/drive', labelKey: 'nav.drive', permission: 'sys:oa:drive:list' },
  { key: '/collab/directory', labelKey: 'nav.directory', permission: 'sys:oa:directory:view' },
  { key: '/collab/workbench', labelKey: 'nav.workbench', permission: 'sys:oa:workbench:view' },
  { key: '/collab/notice', labelKey: 'nav.notice', permission: 'sys:oa:notice:list' },
  { key: '/collab/task', labelKey: 'nav.task', permission: 'sys:oa:task:list' },
  { key: '/culture', labelKey: 'nav.culture', permission: 'sys:oa:culture:list' },
  { key: '/poll', labelKey: 'nav.poll', permission: 'sys:oa:poll:list' },
  { key: '/suggestion', labelKey: 'nav.suggestion', permission: 'sys:oa:suggestion:list' },
  { key: '/report', labelKey: 'nav.report', permission: 'sys:oa:report:list' },
];

/** 默认落地页：首个可见菜单，避免无审批权限的用户落到 403 页面 */
const DEFAULT_PATH =
  MENU_ITEMS.find((item) => !item.permission || hasPermission(item.permission))?.key ?? '/approval';

export function OaLayout() {
  const { t } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();
  const screens = Grid.useBreakpoint();
  // < lg（992）走抽屉导航：375 手机与 768 竖屏平板都不保留固定侧栏，
  // 把 200px 横向空间让给表格与表单（表格自身横向滚动）。
  const isMobile = !screens.lg;
  const [menuOpen, setMenuOpen] = useState(false);

  // 菜单标签渲染期现翻：把中文冻在模块级常量里，切语言后只有刷新才变
  const menuItems = useMemo<MenuProps['items']>(
    () =>
      MENU_ITEMS.filter((item) => !item.permission || hasPermission(item.permission)).map(
        ({ key, labelKey }) => ({ key, label: t(labelKey) }),
      ),
    [t],
  );

  return (
    <Layout style={{ minHeight: '100%' }}>
      <Header
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          paddingInline: isMobile ? 12 : 24,
          color: '#fff',
        }}
      >
        {isMobile ? (
          <Button
            type="text"
            icon={<MenuOutlined />}
            aria-label={t('shell.menu')}
            onClick={() => setMenuOpen(true)}
            style={{ color: '#fff' }}
          />
        ) : null}
        <span style={{ fontSize: 16, fontWeight: 600 }}>Whale OA - {t('shell.appTitle')}</span>
      </Header>
      <Layout>
        {isMobile ? null : (
          <Sider width={200} theme="light">
            <Menu
              mode="inline"
              selectedKeys={[location.pathname]}
              items={menuItems}
              onClick={({ key }) => navigate(key)}
            />
          </Sider>
        )}
        <Content style={{ padding: isMobile ? 12 : 16 }}>
          <Routes>
            <Route path="/approval" element={<ApprovalCenter />} />
            <Route path="/approval/delegate" element={<ApprovalDelegate />} />
            <Route path="/approval/monitor" element={<ApprovalMonitor />} />
            <Route path="/hr/leave" element={<LeaveCenter />} />
            <Route path="/hr/overtime" element={<OvertimePage />} />
            <Route path="/hr/trip" element={<TripPage />} />
            <Route path="/hr/leave-type" element={<LeaveTypeCenter />} />
            <Route path="/hr/leave-balance" element={<LeaveBalanceCenter />} />
            <Route path="/hr/profile" element={<ProfileCenter />} />
            <Route path="/hr/change" element={<EmployeeChangePage />} />
            <Route path="/hr/calendar" element={<CalendarCenter />} />
            <Route path="/attendance/punch" element={<AttendancePunchPage />} />
            <Route path="/attendance/daily" element={<AttendanceDailyPage />} />
            <Route path="/attendance/rules" element={<AttendanceRulesPage />} />
            <Route path="/attendance/correction" element={<AttendanceCorrectionPage />} />
            <Route path="/expense/apply" element={<ExpenseApplyPage />} />
            <Route path="/expense/ledger" element={<ExpenseLedgerPage />} />
            <Route path="/expense/category" element={<ExpenseCategoryPage />} />
            <Route path="/admin/vehicle" element={<VehicleAdminPage />} />
            <Route path="/admin/seal" element={<SealAdminPage />} />
            <Route path="/admin/purchase" element={<PurchaseAdminPage />} />
            <Route path="/document/outgoing" element={<OutgoingDocPage />} />
            <Route path="/document/incoming" element={<IncomingDocPage />} />
            <Route path="/document/template" element={<DocumentTemplatePage />} />
            <Route path="/document/archive" element={<DocumentArchivePage />} />
            <Route path="/collab/meeting" element={<CollabMeetingPage />} />
            <Route path="/collab/calendar" element={<CollabCalendarPage />} />
            <Route path="/collab/drive" element={<CollabDrivePage />} />
            <Route path="/collab/directory" element={<CollabDirectoryPage />} />
            <Route path="/collab/workbench" element={<CollabWorkbenchPage />} />
            <Route path="/collab/notice" element={<CollabNoticePage />} />
            <Route path="/collab/task" element={<CollabTaskPage />} />
            <Route path="/culture" element={<CulturePage />} />
            <Route path="/poll" element={<PollPage />} />
            <Route path="/suggestion" element={<SuggestionPage />} />
            <Route path="/report" element={<ReportPage />} />
            <Route path="*" element={<Navigate to={DEFAULT_PATH} replace />} />
          </Routes>
        </Content>
      </Layout>
      {isMobile ? (
        <Drawer
          open={menuOpen}
          placement="left"
          width={240}
          title={`Whale OA - ${t('shell.appTitle')}`}
          onClose={() => setMenuOpen(false)}
          styles={{ body: { padding: 0 } }}
        >
          <Menu
            mode="inline"
            selectedKeys={[location.pathname]}
            items={menuItems}
            onClick={({ key }) => {
              navigate(key);
              setMenuOpen(false);
            }}
          />
        </Drawer>
      ) : null}
    </Layout>
  );
}

export default function App() {
  return (
    <BrowserRouter basename="/oa">
      <OaLayout />
    </BrowserRouter>
  );
}
