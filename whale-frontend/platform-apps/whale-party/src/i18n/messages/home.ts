// 工作台（M-P0）：门禁状态、实施进度与领域边界。
// 里程碑名称由后端返回，前端只按 M-Px 前缀判断已落地，不存中文名单。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const homeMessages = defineMessages(
  {
    'home.gateLoadFailed': '门禁状态加载失败',
    'home.gateUnreadable': '无法读取门禁状态',
    'home.gateHint':
      '{error}。若为 403，请确认当前账号拥有 sys:party:browse 权限（migration-5.88-party-m0.sql 已登记给党务管理员与租户管理员）。',
    'home.gatePassed': '需求门禁已通过',
    'home.gateNotPassed': '需求门禁未通过',
    'home.progress': '实施进度',
    'home.boundaries': '领域边界',
    'home.delivered': '已落地',
    'home.notStarted': '待启动',
  },
  {
    'home.gateLoadFailed': 'Failed to load gate status',
    'home.gateUnreadable': 'Cannot read gate status',
    'home.gateHint':
      '{error}. If this is a 403, confirm the current account has sys:party:browse (granted to party admins and tenant admins by migration-5.88-party-m0.sql).',
    'home.gatePassed': 'Demand gate passed',
    'home.gateNotPassed': 'Demand gate not passed',
    'home.progress': 'Implementation progress',
    'home.boundaries': 'Domain boundaries',
    'home.delivered': 'Delivered',
    'home.notStarted': 'Not started',
  },
);
