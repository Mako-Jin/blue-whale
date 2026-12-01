// 通知与提醒（M-P4）：投递留痕与手动扫描。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const noticeMessages = defineMessages(
  {
    'notice.logs': '通知留痕',
    'notice.colTitle': '标题',
    'notice.scene': '场景',
    'notice.scenePlaceholder': '通知场景',
    'notice.sendStatus': '投递状态',
    'notice.recipient': '接收人',
    'notice.idempotencyKey': '幂等键',
    'notice.sentAt': '投递时间',
    'notice.failReason': '失败原因',
    'notice.scanParty': '扫描党务提醒',
    'notice.scanUnion': '扫描工会通知',
    'notice.partySent': '本次发出 {count} 条党务提醒',
    'notice.unionSent': '本次发出 {count} 条工会通知',
    'notice.scanFailed': '扫描失败',
    'notice.scanSummary': '本次扫描共发出 {count} 条',
    'notice.allDelivered': '所有场景均已投递过（幂等键命中），未重复发送。',
    'notice.sceneLine': '{scene}：{count} 条',
    'notice.loadFailed': '通知留痕加载失败',
  },
  {
    'notice.logs': 'Delivery log',
    'notice.colTitle': 'Title',
    'notice.scene': 'Scenario',
    'notice.scenePlaceholder': 'Scenario',
    'notice.sendStatus': 'Delivery status',
    'notice.recipient': 'Recipient',
    'notice.idempotencyKey': 'Idempotency key',
    'notice.sentAt': 'Delivered at',
    'notice.failReason': 'Failure reason',
    'notice.scanParty': 'Scan party reminders',
    'notice.scanUnion': 'Scan union notices',
    'notice.partySent': 'Sent {count} party reminders',
    'notice.unionSent': 'Sent {count} union notices',
    'notice.scanFailed': 'Scan failed',
    'notice.scanSummary': 'This scan sent {count} in total',
    'notice.allDelivered':
      'Every scenario was already delivered (idempotency key hit); nothing was resent.',
    'notice.sceneLine': '{scene}: {count}',
    'notice.loadFailed': 'Failed to load the delivery log',
  },
);
