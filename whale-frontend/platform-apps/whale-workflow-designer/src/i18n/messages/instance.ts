// 流程实例监控：列表与详情抽屉。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const instanceMessages = defineMessages(
  {
    'instance.listTitle': '流程实例列表',
    'instance.cancelConfirm': '确认撤销该流程实例？',
    'instance.cancel': '撤销',
    'instance.namePattern': '{name}（{key}）',
    'instance.detailTitle': '流程实例详情',
    'instance.id': '实例 ID',
    'instance.businessKey': '业务键',
    'instance.traceTitle': '流转轨迹',
    'instance.noTasks': '暂无任务轨迹',
    'instance.assigneePrefix': '审批人：{name}',
    'instance.commentPrefix': '意见：{text}',
    'instance.timePrefix': '时间：{time}',
    'instance.nodeFallback': '节点 {index}',
  },
  {
    'instance.listTitle': 'Process instances',
    'instance.cancelConfirm': 'Cancel this process instance?',
    'instance.cancel': 'Cancel',
    'instance.namePattern': '{name} ({key})',
    'instance.detailTitle': 'Process instance details',
    'instance.id': 'Instance ID',
    'instance.businessKey': 'Business key',
    'instance.traceTitle': 'Task trail',
    'instance.noTasks': 'No task trail yet',
    'instance.assigneePrefix': 'Assignee: {name}',
    'instance.commentPrefix': 'Comment: {text}',
    'instance.timePrefix': 'Time: {time}',
    'instance.nodeFallback': 'Node {index}',
  },
);
