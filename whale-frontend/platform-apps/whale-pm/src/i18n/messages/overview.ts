// 项目概览页文案：统计卡、进行中迭代与最近动态。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const overviewMessages = defineMessages(
  {
    'overview.totalItems': '工作项总数',
    'overview.inProgress': '处理中',
    'overview.done': '已完成',
    'overview.totalPoints': '故事点合计',
    'overview.activeSprint': '进行中迭代',
    'overview.noActiveSprint': '当前没有进行中的迭代',
    'overview.recentActivity': '最近动态',
    'overview.summary': '共 {count} 个工作项，类型分布：',
  },
  {
    'overview.totalItems': 'Total work items',
    'overview.inProgress': 'In progress',
    'overview.done': 'Completed',
    'overview.totalPoints': 'Total story points',
    'overview.activeSprint': 'Active sprint',
    'overview.noActiveSprint': 'No sprint in progress',
    'overview.recentActivity': 'Recent activity',
    'overview.summary': '{count} work items in total, by type:',
  },
);
