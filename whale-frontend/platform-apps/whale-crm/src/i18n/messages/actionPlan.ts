// 行动计划页：规则化行动项的生成、筛选与手工关闭。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const actionPlanMessages = defineMessages(
  {
    'ap.title': '行动计划',
    'ap.generate': '生成行动项',
    'ap.generateDone': '已生成 {count} 条行动项（去重键保证不重复）',
    'ap.closed': '行动项已关闭',
    'ap.rule': '规则',
    'ap.heading': '标题',
    'ap.suggestion': '建议',
    'ap.dueDate': '截止日期',
    'ap.open': '待处理',
    'ap.closedStatus': '已关闭',
    'ap.close': '关闭',
    'ap.notice':
      '行动计划为规则化建议：低活客户、商机逾期、目标缺口、合同到期、应收逾期、低满意度；同一对象同一周期只生成一次。',
    'ap.ruleList': '规则清单',
    'ap.threshold': '阈值 {days} 天',
    'ap.closeTitle': '关闭行动项',
    'ap.confirmClose': '确认关闭',
    'ap.closeReason': '关闭原因',
    'ap.requiredReason': '请输入关闭原因',
  },
  {
    'ap.title': 'Action plans',
    'ap.generate': 'Generate action items',
    'ap.generateDone': 'Generated {count} action items (deduplicated by key)',
    'ap.closed': 'Action item closed',
    'ap.rule': 'Rule',
    'ap.heading': 'Title',
    'ap.suggestion': 'Suggestion',
    'ap.dueDate': 'Due date',
    'ap.open': 'Open',
    'ap.closedStatus': 'Closed',
    'ap.close': 'Close',
    'ap.notice':
      'Action plans are rule-based suggestions: inactive customers, overdue opportunities, target gaps, expiring contracts, overdue receivables and low satisfaction. Each object generates at most once per period.',
    'ap.ruleList': 'Rule list',
    'ap.threshold': 'Threshold {days} days',
    'ap.closeTitle': 'Close action item',
    'ap.confirmClose': 'Confirm close',
    'ap.closeReason': 'Close reason',
    'ap.requiredReason': 'Please enter the close reason',
  },
);
