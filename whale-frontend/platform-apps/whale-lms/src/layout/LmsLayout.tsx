// 学习子应用布局：顶部导航（课程 / 培训 / 题库 / 试卷 / 考试 / 判分 / 证书 / 我的）+ 内容区。
//
// M1 提供课程域界面，M2 增培训计划，M3-1 增题库与试卷，M3-2 增考试与判分，
// M4-1 增证书模板、证书管理与我的证书，M4-2 增学分与我的学分，M5 增集成设置；
// 看板导航随后续波次增量注册。
// 导航项超过宽度时由 antd 的 horizontal Menu 自动收进「更多」，无需另行分组。

import { Layout, Menu, Typography } from 'antd';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';

const { Header, Content } = Layout;

/** 导航项（与基座菜单 /lms/* 路径对齐）：只存词条键，渲染时现翻 */
const NAV_ITEMS: { key: string; labelKey: MessageKey }[] = [
  { key: '/course', labelKey: 'nav.course' },
  { key: '/training', labelKey: 'nav.training' },
  { key: '/question', labelKey: 'nav.question' },
  { key: '/paper', labelKey: 'nav.paper' },
  { key: '/exam', labelKey: 'nav.exam' },
  { key: '/grade', labelKey: 'nav.grade' },
  { key: '/cert', labelKey: 'nav.cert' },
  { key: '/certificate', labelKey: 'nav.certificate' },
  { key: '/credit', labelKey: 'nav.credit' },
  { key: '/my-exam', labelKey: 'nav.myExam' },
  { key: '/my-cert', labelKey: 'nav.myCert' },
  { key: '/my-credit', labelKey: 'nav.myCredit' },
  { key: '/my', labelKey: 'nav.myLearning' },
  { key: '/integration', labelKey: 'nav.integration' },
  { key: '/analytics', labelKey: 'nav.analytics' },
];

/** 答题页归属于「考试」导航（路径前缀与导航项不同，单独映射） */
const NAV_ALIAS: Record<string, string> = { '/attempt': '/exam' };

/**
 * 解析当前导航选中项。
 *
 * <p>先取精确命中，再取「最长前缀命中」——不能用列表顺序取第一个前缀命中：
 * {@code /cert} 是 {@code /certificate} 的前缀、{@code /my} 是 {@code /my-cert} 的前缀，
 * 按顺序判断会把后两个页面点亮成前一个。</p>
 *
 * @param pathname 当前路径
 * @return 导航 key
 */
function resolveSelected(pathname: string): string {
  const alias = Object.keys(NAV_ALIAS).find((prefix) => pathname.startsWith(prefix));
  if (alias) {
    return NAV_ALIAS[alias];
  }
  const exact = NAV_ITEMS.find((item) => pathname === item.key);
  if (exact) {
    return exact.key;
  }
  const hits = NAV_ITEMS.filter((item) => pathname.startsWith(item.key));
  hits.sort((left, right) => right.key.length - left.key.length);
  return hits[0]?.key ?? '/course';
}

export default function LmsLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useI18n();
  const navItems = NAV_ITEMS.map((item) => ({ key: item.key, label: t(item.labelKey) }));

  return (
    <Layout style={{ minHeight: '100%', background: '#f5f6f8' }}>
      <Header
        style={{
          background: '#fff',
          borderBottom: '1px solid #f0f0f0',
          paddingInline: 24,
          display: 'flex',
          alignItems: 'center',
          gap: 16,
          height: 56,
          lineHeight: '56px',
        }}
      >
        <Typography.Title level={5} style={{ margin: 0, whiteSpace: 'nowrap' }}>
          {t('shell.appTitle')}
        </Typography.Title>
        <Menu
          mode="horizontal"
          selectedKeys={[resolveSelected(location.pathname)]}
          items={navItems}
          onClick={(info) => navigate(info.key)}
          style={{ flex: 1, minWidth: 0, borderBottom: 'none' }}
        />
      </Header>
      <Content style={{ padding: 16 }}>
        <Outlet />
      </Content>
    </Layout>
  );
}
