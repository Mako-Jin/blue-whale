// 门户外壳的文案：品牌名与左侧导航。
//
// 导航文案写在词典里而不是菜单常量里：菜单项是「一项一条」，写在常量里时新增一项
// 常常只补了中文，英文界面就多出一条中文菜单——而这类遗漏在中文界面完全看不见。

import { defineMessages } from '@bluewhale/whale-common-i18n';

/** 门户外壳文案 */
export const navMessages = defineMessages(
  {
    'nav.brand': 'Whale Portal 企业门户',
    'nav.dashboard': '工作台',
    'nav.todo': '我的待办',
    'nav.notice': '消息通知',
    'nav.inbox': '消息中心',
    'nav.assistant': 'AI 助手',
  },
  {
    'nav.brand': 'Whale Portal',
    'nav.dashboard': 'Workspace',
    'nav.todo': 'My Tasks',
    'nav.notice': 'Notifications',
    'nav.inbox': 'Messages',
    'nav.assistant': 'AI Assistant',
  },
);
