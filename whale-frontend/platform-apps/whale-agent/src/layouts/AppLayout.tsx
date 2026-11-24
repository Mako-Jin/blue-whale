// AppLayout - 顶部栏（品牌 + 索引状态徽标 + 用户区/退出登录）+ 内容出口
// 工作台自带三栏（会话 / 消息流 / 证据），故不再提供侧边导航

import { useEffect, useState } from 'react';
import { App, Button, Layout, Space, Tag } from 'antd';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { fetchMe, logout } from '../api/auth';
import { getCurrentUser, isEmbeddedInHost, useCurrentUser } from '../api/token';
import IndexBadge from '../components/IndexBadge';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';

const { Header, Content } = Layout;

/** 重建索引权限点（与后端 @RequirePermission 一致） */
const REBUILD_PERMISSION = 'sys:agent:index:rebuild';

export default function AppLayout() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const { message } = App.useApp();
  const user = useCurrentUser();
  // 基座内嵌时顶栏由基座提供：不重复渲染品牌与退出登录，高度也不吃满视口
  const embedded = isEmbeddedInHost();
  const [permissions, setPermissions] = useState<string[]>(
    () => getCurrentUser()?.permissions ?? [],
  );

  // 首次进入补拉 /auth/me，用于「重建」按钮与权限相关的可见性
  useEffect(() => {
    if (permissions.length > 0) {
      return;
    }
    let active = true;
    fetchMe()
      .then((me) => {
        if (active) {
          setPermissions(me.permissions ?? []);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogout = async () => {
    await logout();
    message.success(tt('shell.loggedOut'));
    navigate('/login', { replace: true });
  };

  return (
    <Layout style={{ height: embedded ? '100%' : '100vh' }}>
      <Header className="agent-header">
        {embedded ? (
          // 基座内：只保留索引状态（顶栏品牌与退出登录由基座承担）
          <span className="agent-brand-sub">{t('shell.brand.short')}</span>
        ) : (
          <Space size={12} align="center">
            <span className="agent-brand">{t('shell.brand')}</span>
            <span className="agent-brand-sub">Platform &amp; Project Knowledge Agent</span>
          </Space>
        )}
        <Space size={12} align="center">
          <IndexBadge canRebuild={permissions.includes(REBUILD_PERMISSION)} />
          <span>{user?.nickname ?? user?.username ?? '-'}</span>
          {(user?.roles ?? []).map((role) => (
            <Tag key={role} color="blue">
              {role}
            </Tag>
          ))}
          {embedded ? null : (
            <Button type="primary" danger size="small" onClick={() => void handleLogout()}>
              {t('shell.logout')}
            </Button>
          )}
        </Space>
      </Header>
      <Content className="agent-content" data-path={location.pathname}>
        <Outlet />
      </Content>
    </Layout>
  );
}
