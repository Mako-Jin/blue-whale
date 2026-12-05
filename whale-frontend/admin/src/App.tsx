// BlueWhale Admin 路由入口：登录页 + 受保护后台（权限门 + 主框架 + 子路由）
// 子路由 = 静态基础路由 + 由 /auth/me 的 menus 派生的动态路由（menus 为空仅静态）

import { Result, Spin } from 'antd';
import type { RouteObject } from 'react-router-dom';
import { useRoutes } from 'react-router-dom';
import { useCurrentUser } from './api/token';
import { useI18n } from './i18n';
import AdminLayout from './layouts/AdminLayout';
import ComponentsDemo from './pages/demo/ComponentsDemo';
import HomePage from './pages/Home';
import LoginPage from './pages/Login';
import RegisterPage from './pages/Register';
import MenuList from './pages/menu/MenuList';
import RoleList from './pages/role/RoleList';
import TenantList from './pages/tenant/TenantList';
import UserList from './pages/user/UserList';
import { getDynamicRoutes } from './router/dynamicRoutes';
import PermissionGate from './router/PermissionGate';
import { GuestOnly, RequireAuth } from './router/guards';

/**
 * 未命中任何子路由时的兜底页。
 *
 * <p>动态路由依赖 /auth/me 返回的 menus：刷新/深链进入时首帧必然匹配不到，
 * 若没有通配路由会整页空白且守卫也不会执行。这里先等待 menus 加载，
 * 加载完成后仍无匹配才展示 404，避免把有效深链误判成不存在。</p>
 */
function RouteFallback() {
  const user = useCurrentUser();
  const { t } = useI18n();
  if (!user?.menus?.length) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 80 }}>
        <Spin size="large" />
      </div>
    );
  }
  return <Result status="404" title={t('nav.unmatchedTitle')} subTitle={t('nav.unmatchedSub')} />;
}

export default function App() {
  const user = useCurrentUser();
  // menus 派生动态路由，与静态子路由同挂载在 "/" 布局下
  const dynamicRoutes = getDynamicRoutes(user?.menus);

  const routes: RouteObject[] = [
    {
      path: '/login',
      element: (
        <GuestOnly>
          <LoginPage />
        </GuestOnly>
      ),
    },
    {
      path: '/register',
      element: (
        <GuestOnly>
          <RegisterPage />
        </GuestOnly>
      ),
    },
    {
      path: '/',
      element: (
        <RequireAuth>
          <PermissionGate>
            <AdminLayout />
          </PermissionGate>
        </RequireAuth>
      ),
      children: [
        { index: true, element: <HomePage /> },
        { path: 'users', element: <UserList /> },
        { path: 'roles', element: <RoleList /> },
        { path: 'menus', element: <MenuList /> },
        { path: 'tenants', element: <TenantList /> },
        { path: 'components', element: <ComponentsDemo /> },
        ...dynamicRoutes,
        // 通配兜底必须放在最后：静态路径优先级高于 '*'，有效动态路由加载完成后会抢占命中
        { path: '*', element: <RouteFallback /> },
      ],
    },
  ];

  return useRoutes(routes);
}
