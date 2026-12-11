// 静态菜单配置 - 基座占位菜单与子应用入口
// 图标在 MainLayout 中通过 MENU_ICONS 映射，保持本文件为纯数据
//
// 语言：节点只存 `labelKey`（词条键），文案在 `i18n/messages/menu.ts` 里中英成对。
// 键名由路由路径派生（`/erp/scm/purchase` → `menu.erp.scm.purchase`）。
// 这样做的原因很实际：早先这里是 `label`（中文）+ `menuLabelEn`（英文，按 key 索引）
// 两张表，漏登记一条只在英文界面露中文，两眼都看不出来；现在漏一条 tsc 直接报错。

import type { MessageKey } from '../i18n/messages';

export interface MenuNode {
  key: string;
  /** 文案词条键（`i18n/messages/menu.ts`），渲染时按当前语言取词 */
  labelKey: MessageKey;
  /** 菜单可见所需权限码；缺省表示登录即可见（工作台/门户等无数据权限的入口） */
  permission?: string;
  children?: MenuNode[];
}

export const menuConfig: MenuNode[] = [
  { key: '/', labelKey: 'menu.home' },
  // 通知偏好（Wave 6.17d：个人设置，登录即可见，无需权限码）
  { key: '/preferences', labelKey: 'menu.preferences' },
  {
    key: '/system',
    labelKey: 'menu.system',
    children: [
      { key: '/system/users', labelKey: 'menu.system.users', permission: 'sys:user:list' },
      { key: '/system/roles', labelKey: 'menu.system.roles', permission: 'sys:role:list' },
      { key: '/system/menus', labelKey: 'menu.system.menus', permission: 'sys:menu:list' },
    ],
  },
  { key: '/portal', labelKey: 'menu.portal' },
  {
    key: '/erp',
    labelKey: 'menu.erp',
    children: [
      { key: '/erp/items', labelKey: 'menu.erp.items', permission: 'sys:erp:item:list' },
      {
        key: '/erp/suppliers',
        labelKey: 'menu.erp.suppliers',
        permission: 'sys:erp:supplier:list',
      },
      {
        key: '/erp/master-data',
        labelKey: 'menu.erp.master-data',
        permission: 'sys:erp:account:list',
      },
      {
        key: '/erp/finance/voucher',
        labelKey: 'menu.erp.finance.voucher',
        permission: 'sys:erp:voucher:list',
      },
      {
        key: '/erp/finance/arap',
        labelKey: 'menu.erp.finance.arap',
        permission: 'sys:erp:receivable:list',
      },
      {
        key: '/erp/finance/report',
        labelKey: 'menu.erp.finance.report',
        permission: 'sys:erp:report:view',
      },
      {
        key: '/erp/scm/purchase',
        labelKey: 'menu.erp.scm.purchase',
        permission: 'sys:erp:purchase:list',
      },
      { key: '/erp/scm/sales', labelKey: 'menu.erp.scm.sales', permission: 'sys:erp:sales:list' },
      { key: '/erp/scm/stock', labelKey: 'menu.erp.scm.stock', permission: 'sys:erp:stock:list' },
      {
        key: '/erp/scm/transfer',
        labelKey: 'menu.erp.scm.transfer',
        permission: 'sys:erp:transfer:list',
      },
      {
        key: '/erp/scm/stocktake',
        labelKey: 'menu.erp.scm.stocktake',
        permission: 'sys:erp:stocktake:list',
      },
      {
        key: '/erp/scm/purchase-return',
        labelKey: 'menu.erp.scm.purchase-return',
        permission: 'sys:erp:purchase-return:list',
      },
      {
        key: '/erp/scm/sales-return',
        labelKey: 'menu.erp.scm.sales-return',
        permission: 'sys:erp:sales-return:list',
      },
      {
        key: '/erp/scm/purchase-requisition',
        labelKey: 'menu.erp.scm.purchase-requisition',
        permission: 'sys:erp:purchase-requisition:list',
      },
      {
        key: '/erp/scm/sales-quotation',
        labelKey: 'menu.erp.scm.sales-quotation',
        permission: 'sys:erp:sales-quotation:list',
      },
      {
        key: '/erp/scm/price-list',
        labelKey: 'menu.erp.scm.price-list',
        permission: 'sys:erp:price-list:list',
      },
      {
        key: '/erp/scm/safety-stock',
        labelKey: 'menu.erp.scm.safety-stock',
        permission: 'sys:erp:safety-stock:list',
      },
      {
        key: '/erp/mfg/forecast',
        labelKey: 'menu.erp.mfg.forecast',
        permission: 'sys:erp:forecast:list',
      },
      { key: '/erp/mfg/mps', labelKey: 'menu.erp.mfg.mps', permission: 'sys:erp:mps:list' },
      {
        key: '/erp/mfg/production',
        labelKey: 'menu.erp.mfg.production',
        permission: 'sys:erp:production:list',
      },
      {
        key: '/erp/hr/employee',
        labelKey: 'menu.erp.hr.employee',
        permission: 'sys:erp:hr:employee:list',
      },
      {
        key: '/erp/hr/attendance',
        labelKey: 'menu.erp.hr.attendance',
        permission: 'sys:erp:hr:attendance:list',
      },
      {
        key: '/erp/hr/payroll',
        labelKey: 'menu.erp.hr.payroll',
        permission: 'sys:erp:hr:payroll:list',
      },
      {
        key: '/erp/hr/performance',
        labelKey: 'menu.erp.hr.performance',
        permission: 'sys:erp:hr:performance:list',
      },
      {
        key: '/erp/qc/inspection',
        labelKey: 'menu.erp.qc.inspection',
        permission: 'sys:erp:qc:inspection:list',
      },
      {
        key: '/erp/qc/equipment',
        labelKey: 'menu.erp.qc.equipment',
        permission: 'sys:erp:qc:equipment:list',
      },
      {
        key: '/erp/qc/metrology',
        labelKey: 'menu.erp.qc.metrology',
        permission: 'sys:erp:qc:metrology:list',
      },
      {
        key: '/erp/bi/cockpit',
        labelKey: 'menu.erp.bi.cockpit',
        permission: 'sys:erp:bi:cockpit:list',
      },
      { key: '/erp/bi/cube', labelKey: 'menu.erp.bi.cube', permission: 'sys:erp:bi:cube:query' },
      {
        key: '/erp/bi/report',
        labelKey: 'menu.erp.bi.report',
        permission: 'sys:erp:bi:report:list',
      },
      { key: '/erp/bi/alert', labelKey: 'menu.erp.bi.alert', permission: 'sys:erp:bi:alert:list' },
    ],
  },
  { key: '/oa', labelKey: 'menu.oa', permission: 'sys:oa:leave:list' },
  { key: '/mes', labelKey: 'menu.mes', permission: 'sys:mes:workorder:list' },
  {
    key: '/pdm',
    labelKey: 'menu.pdm',
    children: [
      { key: '/pdm/document', labelKey: 'menu.pdm.document', permission: 'sys:pdm:doc:list' },
      { key: '/pdm/product', labelKey: 'menu.pdm.product', permission: 'sys:pdm:product:list' },
    ],
  },
  { key: '/im', labelKey: 'menu.im', permission: 'sys:im:chat' },
  { key: '/pm', labelKey: 'menu.pm', permission: 'sys:pm:project:list' },
  { key: '/contract', labelKey: 'menu.contract', permission: 'sys:contract:list' },
  { key: '/doc', labelKey: 'menu.doc', permission: 'sys:doc:space:list' },
  { key: '/music', labelKey: 'menu.music', permission: 'sys:music:browse' },
  // 邮箱（whale-service-mail 子应用，Wave 5.89 M0 独立起服务）
  { key: '/mail', labelKey: 'menu.mail', permission: 'sys:mail:message:list' },
  // 学习培训（whale-lms 子应用，Wave 5.87；子应用内部自带横向导航，基座只留一个入口）
  { key: '/lms', labelKey: 'menu.lms', permission: 'sys:lms:browse' },
  // 党政工会（whale-party 子应用，Wave 5.88；同上）
  { key: '/party', labelKey: 'menu.party', permission: 'sys:party:browse' },
  {
    key: '/scene',
    labelKey: 'menu.scene',
    children: [
      { key: '/scene/navigation', labelKey: 'menu.scene.navigation' },
      { key: '/scene/manage', labelKey: 'menu.scene.manage', permission: 'sys:scene:list' },
      {
        key: '/scene/bindings',
        labelKey: 'menu.scene.bindings',
        permission: 'sys:scene:binding:manage',
      },
      {
        key: '/scene/visibility',
        labelKey: 'menu.scene.visibility',
        permission: 'sys:scene:visibility:manage',
      },
    ],
  },
  // AI 助手（whale-assistant 子应用，Wave 6.01；问答入口，定义/用量管理在 admin）
  { key: '/assistant', labelKey: 'menu.assistant', permission: 'sys:assistant:chat' },
  // 知识助手（whale-agent 子应用，Wave 6.18 接入；权限码与后端 @RequirePermission 一致）
  { key: '/agent', labelKey: 'menu.agent', permission: 'sys:agent:chat' },
  // IoT 设备联网（whale-iot 子应用，Wave 6.02；产品/设备/遥测/规则四页由子应用内部导航承载）
  { key: '/iot', labelKey: 'menu.iot', permission: 'sys:iot:device' },
  // 数字孪生（whale-twin 子应用，Wave 6.03；场景管理/3D 查看器由子应用内部导航承载）
  { key: '/twin', labelKey: 'menu.twin', permission: 'sys:twin:scene' },
  // 员工论坛（whale-forum 子应用，Wave 6.43；版块/收藏/管理由子应用内部导航承载）
  { key: '/forum', labelKey: 'menu.forum', permission: 'sys:forum:browse' },
  // 蓝鲸城 3D（whale-world 已拆为独立应用；点击整页跳转 /world/，不走基座路由）
  { key: '/world', labelKey: 'menu.world', permission: 'sys:world:browse' },
];

/**
 * 取菜单节点的本地化文案。
 *
 * @param node 菜单节点
 * @param t 取词函数（由调用方从 useI18n() 或 tt() 取当前语言）
 * @returns 展示文案
 */
export function localizedMenuLabel(node: MenuNode, t: (key: MessageKey) => string): string {
  return t(node.labelKey);
}

/**
 * 按当前用户权限裁剪菜单：无权限的叶子节点隐藏；目录在子节点全部隐藏时一并隐藏。
 *
 * <p>未声明 {@code permission} 的节点始终可见（工作台/门户为无数据权限的入口）。
 * 静态菜单与后端 {@code /auth/me} 的权限集合同源，避免「菜单可见但接口 403」。</p>
 *
 * @param nodes 原始菜单树
 * @param permissions 当前用户权限码集合
 * @returns 过滤后的菜单树（保持原顺序）
 */
export function filterMenuByPermissions(
  nodes: MenuNode[],
  permissions: readonly string[],
): MenuNode[] {
  const granted = new Set(permissions);
  const visible: MenuNode[] = [];
  for (const node of nodes) {
    if (node.permission && !granted.has(node.permission)) continue;
    if (node.children?.length) {
      const children = filterMenuByPermissions(node.children, permissions);
      if (children.length === 0) continue;
      visible.push({ ...node, children });
    } else {
      visible.push(node);
    }
  }
  return visible;
}

const routeNodes = new Map<string, MenuNode>();

function collectTitles(nodes: MenuNode[]): void {
  nodes.forEach((node) => {
    routeNodes.set(node.key, node);
    if (node.children) collectTitles(node.children);
  });
}
collectTitles(menuConfig);

/**
 * 根据路径取页面标题：精确匹配菜单项；子应用子路由取第一段匹配；兜底返回路径本身。
 *
 * @param pathname 当前路径
 * @param t 取词函数
 * @returns 标题
 */
export function getRouteTitle(pathname: string, t: (key: MessageKey) => string): string {
  const exact = routeNodes.get(pathname);
  if (exact) return localizedMenuLabel(exact, t);
  const segment = `/${pathname.split('/')[1]}`;
  const parent = routeNodes.get(segment);
  return parent ? localizedMenuLabel(parent, t) : pathname;
}

/**
 * 判断路径是否在静态菜单中登记（即「用户从菜单点进来的页面」）。
 *
 * <p>用于区分两类路径：菜单页（如 {@code /erp/items}，每个都应独立成标签）与子应用内部
 * 跳转的路径（如 {@code /agent/chat}，应归并到子应用入口标签，否则出现同名重复标签）。</p>
 *
 * @param pathname 当前路由路径
 * @returns 是菜单项返回 true
 */
export function hasMenuEntry(pathname: string): boolean {
  return routeNodes.has(pathname);
}

/**
 * 根据路径取面包屑文本链（如 ['系统管理', '用户管理']）。
 *
 * @param pathname 当前路径
 * @param t 取词函数
 * @returns 面包屑文本链
 */
export function getBreadcrumbItems(pathname: string, t: (key: MessageKey) => string): string[] {
  for (const item of menuConfig) {
    if (item.children) {
      const child = item.children.find((node) => node.key === pathname);
      if (child) {
        return [localizedMenuLabel(item, t), localizedMenuLabel(child, t)];
      }
    } else if (item.key === pathname) {
      return [localizedMenuLabel(item, t)];
    }
  }
  if (pathname !== '/') {
    const segment = `/${pathname.split('/')[1]}`;
    const parent = routeNodes.get(segment);
    if (parent) return [localizedMenuLabel(parent, t)];
  }
  return [];
}
