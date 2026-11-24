// 音乐子应用整体布局：顶部导航（发现 / 曲库 / 歌单 / 搜索 / 上传作品 / 我的作品）+ 底部全局播放条

import { Layout, Menu, Typography } from 'antd';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';
import PlayerBar from '../player/PlayerBar';

const { Header, Content } = Layout;

/** 导航项（只存词条键，渲染时现翻，切语言后菜单跟着变） */
const NAV_ITEMS: Array<{ key: string; labelKey: MessageKey }> = [
  { key: '/discover', labelKey: 'shell.nav.discover' },
  { key: '/library', labelKey: 'shell.nav.library' },
  { key: '/playlist', labelKey: 'shell.nav.playlist' },
  { key: '/search', labelKey: 'shell.nav.search' },
  { key: '/upload', labelKey: 'shell.nav.upload' },
  { key: '/mine', labelKey: 'shell.nav.mine' },
  { key: '/my-music', labelKey: 'shell.nav.myMusic' },
];

/** 当前路由对应的导航项（歌曲详情归入曲库，歌单详情归入歌单） */
function resolveActiveKey(pathname: string): string {
  if (pathname.includes('/upload')) {
    return '/upload';
  }
  if (pathname.includes('/my-music')) {
    return '/my-music';
  }
  if (pathname.includes('/mine')) {
    return '/mine';
  }
  if (pathname.includes('/playlist')) {
    return '/playlist';
  }
  if (pathname.includes('/search')) {
    return '/search';
  }
  if (pathname.includes('/discover')) {
    return '/discover';
  }
  return '/library';
}

export default function MusicLayout() {
  const { t } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();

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
      <Content style={{ padding: 24, paddingBottom: 96 }}>
        <Outlet />
      </Content>
      <PlayerBar />
    </Layout>
  );
}
