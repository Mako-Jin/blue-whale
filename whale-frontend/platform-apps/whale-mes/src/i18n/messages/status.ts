// 枚举文案：工单状态 / 优先级 / 工序任务状态。
//
// 这些值在工单、看板、派工、执行、排程多个页面重复出现，抽一处避免各页各自维护一份中文。
// 各页只保留"值 → 颜色"表，文案统一从这里取。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const statusMessages = defineMessages(
  {
    'woStatus.RECEIVED': '已接收',
    'woStatus.DISPATCHED': '已派工',
    'woStatus.IN_PROGRESS': '生产中',
    'woStatus.PAUSED': '已暂停',
    'woStatus.COMPLETED': '已完工',
    'woStatus.CLOSED': '已关闭',
    'woStatus.CANCELLED': '已取消',
    'prio.NORMAL': '普通',
    'prio.URGENT': '紧急',
    'taskStatus.PLANNED': '待派工',
    'taskStatus.DISPATCHED': '已派工',
    'taskStatus.IN_PROGRESS': '生产中',
    'taskStatus.PAUSED': '已暂停',
    'taskStatus.COMPLETED': '已完工',
    'taskStatus.SCRAPPED': '已报废',
  },
  {
    'woStatus.RECEIVED': 'Received',
    'woStatus.DISPATCHED': 'Dispatched',
    'woStatus.IN_PROGRESS': 'In progress',
    'woStatus.PAUSED': 'Paused',
    'woStatus.COMPLETED': 'Completed',
    'woStatus.CLOSED': 'Closed',
    'woStatus.CANCELLED': 'Cancelled',
    'prio.NORMAL': 'Normal',
    'prio.URGENT': 'Urgent',
    'taskStatus.PLANNED': 'To dispatch',
    'taskStatus.DISPATCHED': 'Dispatched',
    'taskStatus.IN_PROGRESS': 'In progress',
    'taskStatus.PAUSED': 'Paused',
    'taskStatus.COMPLETED': 'Completed',
    'taskStatus.SCRAPPED': 'Scrapped',
  },
);
