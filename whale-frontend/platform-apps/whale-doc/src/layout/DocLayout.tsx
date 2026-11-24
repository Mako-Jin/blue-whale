// 文档子应用整体布局：顶部导航（空间 / 模板 / 搜索 / 收藏）

import { Layout, Menu, Typography } from 'antd';
import { BookOutlined, FileTextOutlined, SearchOutlined, StarOutlined } from '@ant-design/icons';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useI18n } from '../i18n';

const { Header, Content } = Layout;

/** 当前路由对应的导航项 */
function resolveActiveKey(pathname: string): string {
  if (pathname.startsWith('/search')) {
    return '/search';
  }
  if (pathname.startsWith('/favorites')) {
    return '/favorites';
  }
  if (pathname.startsWith('/templates')) {
    return '/templates';
  }
  return '/spaces';
}

export default function DocLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useI18n();

  // 导航项在组件体内构造：模块级常量会把文案冻在首屏语言
  const navItems = [
    { key: '/spaces', label: t('shell.navSpaces'), icon: <BookOutlined /> },
    { key: '/templates', label: t('shell.navTemplates'), icon: <FileTextOutlined /> },
    { key: '/search', label: t('shell.navSearch'), icon: <SearchOutlined /> },
    { key: '/favorites', label: t('shell.navFavorites'), icon: <StarOutlined /> },
  ];

  return (
    <Layout style={{ minHeight: '100%', background: '#f5f6f8' }}>
      <Header
        style={{
          background: '#fff',
          borderBottom: '1px solid #f0f0f0',
          paddingInline: 24,
          display: 'flex',
          alignItems: 'center',
          gap: 24,
          height: 56,
        }}
      >
        <Typography.Title level={4} style={{ margin: 0, whiteSpace: 'nowrap' }}>
          {t('shell.appTitle')}
        </Typography.Title>
        <Menu
          mode="horizontal"
          selectedKeys={[resolveActiveKey(location.pathname)]}
          items={navItems}
          onClick={({ key }) => navigate(key)}
          style={{ flex: 1, minWidth: 0, borderBottom: 'none' }}
        />
      </Header>
      <Content style={{ padding: 24 }}>
        <Outlet />
      </Content>
    </Layout>
  );
}
