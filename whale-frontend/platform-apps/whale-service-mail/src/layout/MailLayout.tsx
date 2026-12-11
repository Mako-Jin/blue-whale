// 邮箱子应用布局：顶部导航 + 语言切换 + 内容区。
//
// 三栏阅读界面需要占满视口高度（列表与阅读区各自滚动），因此内容区
// 用 flex:1 + minHeight:0 撑开——少了 minHeight:0，子元素会被内容顶高，
// 底部就会被裁掉且滚动条不出现。

import { Layout, Menu, Typography } from 'antd';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';

import { LanguageSwitcher, LocalePreferenceSync, useI18n } from '../i18n';

const { Header, Content } = Layout;

/**
 * 解析当前导航选中项。
 *
 * @param pathname 当前路径
 * @param navItems 导航项
 * @returns 导航 key
 */
function resolveSelected(pathname: string, navItems: { key: string }[]): string {
  const exact = navItems.find((item) => pathname === item.key);
  if (exact) {
    return exact.key;
  }
  const hits = navItems.filter((item) => item.key !== '/' && pathname.startsWith(item.key));
  hits.sort((left, right) => right.key.length - left.key.length);
  return hits[0]?.key ?? '/';
}

export default function MailLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useI18n();

  // 导航项必须建在组件内：放模块级常量会把 label 冻在首次渲染的语言上，
  // 之后切语言时 antd Menu 拿到的是同一份对象引用，界面不会变
  const navItems = [
    { key: '/', label: t('layout.nav.mail') },
    { key: '/account', label: t('layout.nav.account') },
  ];

  return (
    <Layout
      style={{ height: '100%', background: '#f5f6f8', display: 'flex', flexDirection: 'column' }}
    >
      {/* 登录后校对服务端语言偏好：换设备登录时顶栏语言跟随账号 */}
      <LocalePreferenceSync />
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
          flex: '0 0 auto',
        }}
      >
        <Typography.Title level={5} style={{ margin: 0, whiteSpace: 'nowrap' }}>
          {t('layout.title')}
        </Typography.Title>
        <Menu
          mode="horizontal"
          selectedKeys={[resolveSelected(location.pathname, navItems)]}
          items={navItems}
          onClick={(info) => navigate(info.key)}
          style={{ flex: 1, minWidth: 0, borderBottom: 'none' }}
        />
        <LanguageSwitcher />
      </Header>
      <Content style={{ padding: 16, flex: 1, minHeight: 0, display: 'flex' }}>
        <Outlet />
      </Content>
    </Layout>
  );
}
