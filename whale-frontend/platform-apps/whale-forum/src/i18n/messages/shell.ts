// 子应用外壳：品牌、侧边导航、全局错误与加载态。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const shellMessages = defineMessages(
  {
    'shell.appTitle': '鲸议台',
    'shell.brand': '鲸议台',
    'shell.navHot': '鲸榜',
    'shell.navDiscovery': '发现',
    'shell.navMine': '我的',
    'shell.navCollections': '我的收藏',
    'shell.navAdmin': '管理台',
    'shell.slogan': '论坛经验 {exp} · 人发帖 · 内容沉淀 · 知识复用',
    'shell.noBoards': '暂无可见版块，请联系管理员配置版块权限',
    'shell.serviceUnavailable': '论坛服务暂不可用',
    'shell.serviceHint': '{error}（请确认 whale-forum 已启动、网关已配置 /forum/** 路由）',
    'shell.loadBoardsFailed': '无法加载版块',
    'shell.connecting': '正在连接鲸议台…',
  },
  {
    'shell.appTitle': 'Whale Forum',
    'shell.brand': 'Whale Forum',
    'shell.navHot': 'Hot chart',
    'shell.navDiscovery': 'Discover',
    'shell.navMine': 'Mine',
    'shell.navCollections': 'My collections',
    'shell.navAdmin': 'Admin',
    'shell.slogan': 'Forum XP {exp} · Post · Curate · Reuse',
    'shell.noBoards': 'No visible boards. Ask an administrator to configure board permissions.',
    'shell.serviceUnavailable': 'Forum service unavailable',
    'shell.serviceHint': '{error} (check that whale-forum is running and /forum/** is routed)',
    'shell.loadBoardsFailed': 'Failed to load boards',
    'shell.connecting': 'Connecting to Whale Forum…',
  },
);
