// 调度派工：工单拆分、任务派工、筛选与提示。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const dispatchMessages = defineMessages(
  {
    'dispatch.pendingSplit': '待拆分工单',
    'dispatch.emptyPending': '暂无可拆分的已接收工单',
    'dispatch.tasks': '工序任务',
    'dispatch.seqNo': '工序顺序',
    'dispatch.workCenter': '工作中心',
    'dispatch.plannedDispatched': '计划 / 已派工',
    'dispatch.split': '拆分',
    'dispatch.confirmSplit': '按已发布工艺路线拆分为工序任务？',
    'dispatch.splitSuccess': '拆分成功，生成 {count} 道工序任务',
    'dispatch.splitFailed': '拆分失败：请确认工单已接收、未拆分且工艺路线已发布',
    'dispatch.dispatchLine': '派工产线',
    'dispatch.teamOptional': '班组（可选）',
    'dispatch.remarkPlaceholder': '派工备注',
    'dispatch.dispatchSelected': '派工（已选 {count}）',
    'dispatch.lineRequired': '请选择派工产线',
    'dispatch.success': '派工成功',
    'dispatch.failed': '派工失败：请确认任务均处于待派工状态且工单一致',
  },
  {
    'dispatch.pendingSplit': 'Work orders to split',
    'dispatch.emptyPending': 'No received work orders available for splitting',
    'dispatch.tasks': 'Operation tasks',
    'dispatch.seqNo': 'Sequence',
    'dispatch.workCenter': 'Work center',
    'dispatch.plannedDispatched': 'Planned / dispatched',
    'dispatch.split': 'Split',
    'dispatch.confirmSplit': 'Split into operation tasks using the released routing?',
    'dispatch.splitSuccess': 'Split completed, {count} operation tasks created',
    'dispatch.splitFailed':
      'Split failed: make sure the work order is received, not yet split, and its routing is released',
    'dispatch.dispatchLine': 'Production line',
    'dispatch.teamOptional': 'Team (optional)',
    'dispatch.remarkPlaceholder': 'Dispatch remark',
    'dispatch.dispatchSelected': 'Dispatch ({count} selected)',
    'dispatch.lineRequired': 'Select a production line to dispatch to',
    'dispatch.success': 'Dispatched',
    'dispatch.failed':
      'Dispatch failed: make sure all tasks are waiting for dispatch and belong to the same work order',
  },
);
