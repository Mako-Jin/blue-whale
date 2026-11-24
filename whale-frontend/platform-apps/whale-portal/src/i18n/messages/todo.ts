// 我的待办：表格列、状态标签、审批抽屉与提交提示。
//
// 状态标签集中在词典里（而不是 `Record<number, string>` 常量）：模块级常量会把文案
// 冻在首次渲染的语言上，切完语言表格里的标签仍是旧语言。

import { defineMessages } from '@bluewhale/whale-common-i18n';

/** 待办文案 */
export const todoMessages = defineMessages(
  {
    'todo.refresh': '刷新',
    'todo.col.nodeName': '任务名',
    'todo.col.instance': '流程实例',
    'todo.col.nodeKey': '节点',
    'todo.col.status': '状态',
    'todo.col.createTime': '创建时间',
    'todo.col.action': '操作',
    'todo.action.handle': '去处理',
    'todo.status.pending': '待办',
    'todo.status.approved': '已同意',
    'todo.status.rejected': '已驳回',
    'todo.status.cancelled': '已取消',
    'todo.drawer.title': '待办审批',
    'todo.reject': '驳回',
    'todo.approve': '同意',
    'todo.field.nodeKey': '节点键',
    'todo.field.assignee': '审批人',
    'todo.comment.placeholder': '填写审批意见（可选）',
    'todo.msg.approved': '已同意',
    'todo.msg.rejected': '已驳回',
    'todo.msg.submitFailed': '审批提交失败',
  },
  {
    'todo.refresh': 'Refresh',
    'todo.col.nodeName': 'Task',
    'todo.col.instance': 'Process Instance',
    'todo.col.nodeKey': 'Node',
    'todo.col.status': 'Status',
    'todo.col.createTime': 'Created',
    'todo.col.action': 'Actions',
    'todo.action.handle': 'Review',
    'todo.status.pending': 'Pending',
    'todo.status.approved': 'Approved',
    'todo.status.rejected': 'Rejected',
    'todo.status.cancelled': 'Cancelled',
    'todo.drawer.title': 'Task Approval',
    'todo.reject': 'Reject',
    'todo.approve': 'Approve',
    'todo.field.nodeKey': 'Node Key',
    'todo.field.assignee': 'Assignee',
    'todo.comment.placeholder': 'Comment (optional)',
    'todo.msg.approved': 'Approved',
    'todo.msg.rejected': 'Rejected',
    'todo.msg.submitFailed': 'Failed to submit the approval',
  },
);
