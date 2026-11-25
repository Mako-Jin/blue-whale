// 生产看板：标题、任务列与空态。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const boardMessages = defineMessages(
  {
    'board.title': '生产看板',
    'board.titleWithDate': '生产看板（{date}）',
    'board.taskNo': '任务编号',
    'board.emptyActiveTasks': '暂无执行中的工序任务',
  },
  {
    'board.title': 'Production board',
    'board.titleWithDate': 'Production board ({date})',
    'board.taskNo': 'Task no.',
    'board.emptyActiveTasks': 'No operation tasks in progress',
  },
);
