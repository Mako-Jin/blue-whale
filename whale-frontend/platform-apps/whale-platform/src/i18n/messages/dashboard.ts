// 工作台首页文案。

import { defineMessages } from '@bluewhale/whale-common-i18n';

/** 工作台文案 */
export const dashboardMessages = defineMessages(
  {
    'dashboard.title': '工作台',
    'dashboard.welcome': '欢迎回来，{name}！这里是 BlueWhale 微服务平台基座首页。',
    'dashboard.hint':
      '通过左侧菜单访问平台功能；门户 / ERP / OA 子应用由 qiankun 按路由自动挂载。',
    'dashboard.col.user': '当前用户',
    'dashboard.col.roles': '角色',
  },
  {
    'dashboard.title': 'Workspace',
    'dashboard.welcome': 'Welcome back, {name}! This is the BlueWhale platform home.',
    'dashboard.hint':
      'Use the sidebar to reach platform features; Portal / ERP / OA sub-apps are mounted by qiankun per route.',
    'dashboard.col.user': 'Signed in as',
    'dashboard.col.roles': 'Roles',
  },
);
