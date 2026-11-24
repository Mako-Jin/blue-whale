// 视频子应用整体布局：顶部导航（首页 / 短视频 / 视频 / 电影 / 上传 / 我的）+ 内容区

import { Layout, Menu, Typography } from 'antd';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useI18n } from '../i18n';

const { Header, Content } = Layout;

/** 导航项：label 存词条键，渲染时现翻（模块级常量存译文会冻在首屏语言） */
const NAV_ITEMS = [
  { key: '/home', labelKey: 'shell.navHome' },
  { key: '/shorts', labelKey: 'shell.navShorts' },
  { key: '/videos', labelKey: 'shell.navVideos' },
  { key: '/movies', labelKey: 'shell.navMovies' },
  { key: '/upload', labelKey: 'shell.navUpload' },
  { key: '/mine', labelKey: 'shell.navMine' },
] as const;

/** 当前路由对应的导航项（详情页归属其列表） */
function resolveActiveKey(pathname: string): string {
  if (pathname.startsWith('/shorts')) {
    return '/shorts';
  }
  if (pathname.startsWith('/videos') || pathname.startsWith('/series')) {
    return '/videos';
  }
  if (pathname.startsWith('/movies') || pathname.startsWith('/collections')) {
    return '/movies';
  }
  if (pathname.startsWith('/upload')) {
    return '/upload';
  }
  if (pathname.startsWith('/mine')) {
    return '/mine';
  }
  return '/home';
}

export default function VideoLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useI18n();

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
          items={NAV_ITEMS.map((item) => ({ key: item.key, label: t(item.labelKey) }))}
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
