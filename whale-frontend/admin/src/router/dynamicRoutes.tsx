// 动态路由与侧边导航：由 GET /auth/me 返回的 menus 驱动
// 菜单为空时 getDynamicRoutes / getSidebarItems 均返回 []，调用方回退到静态导航

import { Result } from 'antd';
import { useI18n } from '../i18n';
import type { MenuProps } from 'antd';
import type { ComponentType } from 'react';
import type { RouteObject } from 'react-router-dom';
import type { MenuNode } from '../api/token';
import ArchiveCategoryList from '../pages/archive/CategoryList';
import ArchiveItemList from '../pages/archive/ItemList';
import ArchivePendingList from '../pages/archive/PendingList';
import AbacPolicyList from '../pages/system/abac-policy/AbacPolicyList';
import ArchiveRuleList from '../pages/archive/RuleList';
import ArchiveSyncStatus from '../pages/archive/SyncStatus';
import AssistantDefinitionList from '../pages/assistant/DefinitionList';
import AssistantUsageBoard from '../pages/assistant/UsageBoard';
import ConfigItemList from '../pages/config/ItemList';
import BrandList from '../pages/system/brand/BrandList';
import DeptList from '../pages/dept/DeptList';
import CropList from '../pages/farm/CropList';
import FileList from '../pages/file/FileList';
import FileQuota from '../pages/file/FileQuota';
import MyFileList from '../pages/file/MyFileList';
import GatewayAccessList from '../pages/gateway/AccessList';
import JobList from '../pages/job/JobList';
import LoginHistoryList from '../pages/system/login-history/LoginHistoryList';
import MapProviderSettings from '../pages/map/ProviderSettings';
import MenuList from '../pages/menu/MenuList';
import OAuthClientList from '../pages/system/oauth-client/OAuthClientList';
import PermStrategyList from '../pages/system/perm-strategy/PermStrategyList';
import RoleConstraintList from '../pages/system/role-constraint/RoleConstraintList';
import SessionList from '../pages/system/session/SessionList';
import UserGroupList from '../pages/system/user-group/UserGroupList';
import UserProfilePage from '../pages/system/user-profile/UserProfilePage';
import AnnouncementList from '../pages/message/AnnouncementList';
import TemplateList from '../pages/message/TemplateList';
import OrderList from '../pages/pay/OrderList';
import PermissionList from '../pages/permission/PermissionList';
import ResourceList from '../pages/system/api-resource/ResourceList';
import RoleList from '../pages/role/RoleList';
import CatalogPage from '../pages/music/CatalogPage';
import PasswordPolicy from '../pages/system/password-policy';
import AppealAudit from '../pages/music/AppealAudit';
import CommentAudit from '../pages/music/CommentAudit';
import PlaylistList from '../pages/music/PlaylistList';
import SongList from '../pages/music/SongList';
import TenantConfigList from '../pages/tenant/TenantConfig';
import TenantList from '../pages/tenant/TenantList';
import TenantMemberList from '../pages/tenant/TenantMemberList';
import UserList from '../pages/user/UserList';
import VideoCatalogPage from '../pages/video/CatalogPage';
import VideoCommentAudit from '../pages/video/CommentAudit';
import VideoContentList from '../pages/video/ContentList';
import VideoMovieList from '../pages/video/MovieList';
import VideoStatPage from '../pages/video/StatPage';

/** 侧边导航项类型（与 antd Menu items 对齐） */
export type SidebarItem = NonNullable<MenuProps['items']>[number];

/**
 * 组件标识 → 页面组件（契约键：user / role / menu / tenant / dept / permission / job / file / archive/*）。
 *
 * <p>只登记由后端 {@code sys_menu.component} 驱动的页面；`/components` 是开发用的静态路由，
 * 由 App.tsx 直接渲染，不进本表——否则会留下永远匹配不到菜单种子的死键。</p>
 */
const COMPONENT_MAP: Record<
  | 'user'
  | 'role'
  | 'menu'
  | 'tenant'
  | 'tenant/member'
  | 'tenant/config'
  | 'dept'
  | 'permission'
  | 'job'
  | 'file'
  | 'file/mine'
  | 'file/quota'
  | 'gateway/access'
  | 'map/provider'
  | 'farm/crops'
  | 'message/template'
  | 'message/announce'
  | 'pay/order'
  | 'config/item'
  | 'assistant/definition'
  | 'assistant/usage'
  | 'archive/category'
  | 'archive/rule'
  | 'archive/item'
  | 'archive/pending'
  | 'archive/sync'
  | 'music/songs'
  | 'music/catalog'
  | 'music/playlists'
  | 'music/comments'
  | 'music/appeals'
  | 'video/content-list'
  | 'video/movie-list'
  | 'video/catalog'
  | 'video/comment-audit'
  | 'video/stat'
  | 'password-policy'
  | 'system/brand'
  | 'system/user-profile'
  | 'system/user-group'
  | 'system/api-resource'
  | 'system/perm-strategy'
  | 'system/role-constraint'
  | 'system/session'
  | 'system/login-history'
  | 'system/oauth-client'
  | 'system/abac-policy',
  ComponentType
> = {
  user: UserList,
  role: RoleList,
  menu: MenuList,
  tenant: TenantList,
  'tenant/member': TenantMemberList,
  'tenant/config': TenantConfigList,
  dept: DeptList,
  permission: PermissionList,
  job: JobList,
  file: FileList,
  'file/mine': MyFileList,
  'file/quota': FileQuota,
  'gateway/access': GatewayAccessList,
  'map/provider': MapProviderSettings,
  'farm/crops': CropList,
  'message/template': TemplateList,
  'message/announce': AnnouncementList,
  'pay/order': OrderList,
  'config/item': ConfigItemList,
  'assistant/definition': AssistantDefinitionList,
  'assistant/usage': AssistantUsageBoard,
  'archive/category': ArchiveCategoryList,
  'archive/rule': ArchiveRuleList,
  'archive/item': ArchiveItemList,
  'archive/pending': ArchivePendingList,
  'archive/sync': ArchiveSyncStatus,
  'music/songs': SongList,
  'music/catalog': CatalogPage,
  'music/playlists': PlaylistList,
  'music/comments': CommentAudit,
  'music/appeals': AppealAudit,
  'video/content-list': VideoContentList,
  'video/movie-list': VideoMovieList,
  'video/catalog': VideoCatalogPage,
  'video/comment-audit': VideoCommentAudit,
  'video/stat': VideoStatPage,
  'password-policy': PasswordPolicy,
  'system/brand': BrandList,
  'system/user-profile': UserProfilePage,
  'system/user-group': UserGroupList,
  'system/api-resource': ResourceList,
  'system/perm-strategy': PermStrategyList,
  'system/role-constraint': RoleConstraintList,
  'system/session': SessionList,
  'system/login-history': LoginHistoryList,
  'system/oauth-client': OAuthClientList,
  'system/abac-policy': AbacPolicyList,
};

type ComponentKey = keyof typeof COMPONENT_MAP;

/** 未匹配到已注册组件时的占位页——渲染在布局内容区，保证不崩溃 */
// eslint-disable-next-line react-refresh/only-export-components -- 内部占位组件，不对外导出
function UnmatchedPage() {
  const { t } = useI18n();
  return <Result status="404" title={t('nav.unmatchedTitle')} subTitle={t('nav.unmatchedSub')} />;
}

/** visible=0 隐藏、status=0 停用；字段缺省视为可见/启用 */
function isActive(node: MenuNode): boolean {
  return node.visible !== 0 && node.status !== 0;
}

function isComponentKey(value: string): value is ComponentKey {
  return Object.prototype.hasOwnProperty.call(COMPONENT_MAP, value);
}

/**
 * 解析组件标识，同时兼容契约键与路径式取值：
 * user / role / menu / dept / permission / job / file，
 * 以及 system/user/index → user、system/dept/index → dept、system/job/index → job 等
 */
function resolveComponent(component?: string): ComponentType | undefined {
  if (!component) {
    return undefined;
  }
  const normalized = component
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .replace(/\/index$/, '');
  if (isComponentKey(normalized)) {
    return COMPONENT_MAP[normalized];
  }
  // 路径式取值：从末段向前匹配契约键（如 system/user/index 命中 user）
  const segments = normalized.split('/');
  for (let i = segments.length - 1; i >= 0; i -= 1) {
    const segment = segments[i];
    if (isComponentKey(segment)) {
      return COMPONENT_MAP[segment];
    }
  }
  return undefined;
}

function toAbsolutePath(path?: string): string | undefined {
  const trimmed = path?.trim();
  if (!trimmed) {
    return undefined;
  }
  // 动态路由挂在同级 "/" 布局下，统一输出绝对路径
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

function buildRoutes(nodes: MenuNode[], acc: RouteObject[] = []): RouteObject[] {
  nodes.filter(isActive).forEach((node) => {
    // 有子节点视为分组目录，仅递归展开，不生成自身路由
    if (node.children?.length) {
      buildRoutes(node.children, acc);
      return;
    }
    const path = toAbsolutePath(node.path);
    if (!path) {
      return;
    }
    const Component = resolveComponent(node.component);
    acc.push({
      path,
      element: Component ? <Component /> : <UnmatchedPage />,
    });
  });
  return acc;
}

function buildSidebarItems(nodes: MenuNode[]): SidebarItem[] {
  return [...nodes]
    .filter(isActive)
    .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))
    .flatMap<SidebarItem>((node) => {
      const children = node.children?.length ? buildSidebarItems(node.children) : [];
      // 原本声明的子菜单被过滤为空 → 整个分组不再展示
      if (node.children?.length && children.length === 0) {
        return [];
      }
      const key = node.path?.trim() || `menu-${node.id}`;
      if (children.length > 0) {
        return [{ key, label: node.name, children }];
      }
      return [{ key, label: node.name }];
    });
}

/** 面包屑节点：key 用于 React 列表，path 用于定位菜单层级 */
export interface MenuTrailEntry {
  key: string;
  label: string;
  path: string;
}

/**
 * 按当前路径在菜单树中回溯祖先链（含自身）。
 *
 * <p>目录节点 path 是子路径前缀，因此先按前缀进入分支再递归；叶节点要求路径完全相等。
 * 未命中返回空数组，由调用方回退到静态路由标题。</p>
 */
export function findMenuTrail(menus: MenuNode[] | undefined, pathname: string): MenuTrailEntry[] {
  if (!menus?.length || !pathname) {
    return [];
  }
  const walk = (nodes: MenuNode[], acc: MenuTrailEntry[]): MenuTrailEntry[] | undefined => {
    for (const node of nodes) {
      if (!isActive(node)) {
        continue;
      }
      const path = node.path?.trim();
      if (!path) {
        continue;
      }
      const prefix = path.endsWith('/') ? path : `${path}/`;
      if (pathname !== path && !pathname.startsWith(prefix)) {
        continue;
      }
      const entry: MenuTrailEntry = { key: String(node.id), label: node.name, path };
      const next = [...acc, entry];
      if (pathname === path) {
        return next;
      }
      const hit = walk(node.children ?? [], next);
      if (hit) {
        return hit;
      }
    }
    return undefined;
  };
  return walk(menus, []) ?? [];
}

/** 由菜单树生成动态子路由（绝对路径）；菜单为空返回 [] */
export function getDynamicRoutes(menus?: MenuNode[]): RouteObject[] {
  if (!menus?.length) {
    return [];
  }
  return buildRoutes(menus);
}

/** 由菜单树生成侧边导航项；菜单为空返回 []，调用方据此回退静态导航 */
export function getSidebarItems(menus?: MenuNode[]): SidebarItem[] {
  if (!menus?.length) {
    return [];
  }
  return buildSidebarItems(menus);
}

/** 收集导航项全部 key（含子菜单），用于计算当前选中项 */
export function collectMenuKeys(items?: SidebarItem[]): string[] {
  const keys: string[] = [];
  const walk = (list?: SidebarItem[]) => {
    list?.forEach((item) => {
      if (!item || !('key' in item) || item.key == null) {
        return;
      }
      keys.push(String(item.key));
      if ('children' in item) {
        walk(item.children as SidebarItem[]);
      }
    });
  };
  walk(items);
  return keys;
}
