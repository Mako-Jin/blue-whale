// 字典工具：枚举值 → 词条键，渲染期现翻。
//
// 约定（与客户关系 / MES 等已完成应用一致）：模块级常量**只存词条键**，
// 绝不存中文。中文一旦被写进模块级常量，就会在 import 时冻住首屏语言，
// 切换语言后只有刷新才变——这正是这批迁移要消灭的形态。

import type { MessageKey } from '../i18n/messages';

/** 枚举值 → 词条键 */
export type LabelTable = Record<string, MessageKey>;

/** 单值取文案；表里没有就原样返回（后端新增枚举时不至于显示空白） */
export function labelOf(
  table: LabelTable,
  value: string | number | null | undefined,
  translate: (key: MessageKey) => string,
): string {
  if (value === null || value === undefined || value === '') return '-';
  const key = table[String(value)];
  return key ? translate(key) : String(value);
}

/** 整表转下拉选项；用于「状态」这类筛选框，顺序即表定义顺序 */
export function enumOptions(
  table: LabelTable,
  translate: (key: MessageKey) => string,
): { value: string; label: string }[] {
  return Object.entries(table).map(([value, key]) => ({ value, label: translate(key) }));
}

/** 审批 / 单据状态 */
export const APPROVAL_STATUS_LABEL_KEYS: LabelTable = {
  PENDING: 'dict.status.PENDING',
  APPROVED: 'dict.status.APPROVED',
  REJECTED: 'dict.status.REJECTED',
  CANCELLED: 'dict.status.CANCELLED',
  RUNNING: 'dict.status.RUNNING',
  BROKEN: 'dict.status.BROKEN',
};

/** 四态审批流（待审批 / 已通过 / 已驳回 / 已撤销）：多数申请单只有这四种，
 *  用作筛选下拉时不能带出 RUNNING / BROKEN，否则多出两个永远命中不到 0 条的选项 */
export const FLOW_STATUS_LABEL_KEYS: LabelTable = {
  PENDING: 'dict.status.PENDING',
  APPROVED: 'dict.status.APPROVED',
  REJECTED: 'dict.status.REJECTED',
  CANCELLED: 'dict.status.CANCELLED',
};

/** 工作流实例数字状态（0 运行中 / 1 已通过 / 2 已驳回 / 3 已撤销） */
export const INSTANCE_STATUS_LABEL_KEYS: LabelTable = {
  '0': 'dict.instanceStatus.0',
  '1': 'dict.instanceStatus.1',
  '2': 'dict.instanceStatus.2',
  '3': 'dict.instanceStatus.3',
};

/** 请假类型 */
export const LEAVE_TYPE_LABEL_KEYS: LabelTable = {
  ANNUAL: 'dict.leaveType.ANNUAL',
  SICK: 'dict.leaveType.SICK',
  PERSONAL: 'dict.leaveType.PERSONAL',
  MARRIAGE: 'dict.leaveType.MARRIAGE',
  MATERNITY: 'dict.leaveType.MATERNITY',
  PATERNITY: 'dict.leaveType.PATERNITY',
  BEREAVEMENT: 'dict.leaveType.BEREAVEMENT',
  COMPENSATORY: 'dict.leaveType.COMPENSATORY',
};

/** 请假时段 */
export const PERIOD_LABEL_KEYS: LabelTable = {
  AM: 'dict.period.AM',
  PM: 'dict.period.PM',
};

/** 公文方向 */
export const DOC_DIRECTION_LABEL_KEYS: LabelTable = {
  OUTGOING: 'dict.docDirection.OUTGOING',
  INCOMING: 'dict.docDirection.INCOMING',
};

/** 公文文种 */
export const DOC_KIND_LABEL_KEYS: LabelTable = {
  NOTICE: 'dict.docKind.NOTICE',
  REQUEST: 'dict.docKind.REQUEST',
  REPLY: 'dict.docKind.REPLY',
  LETTER: 'dict.docKind.LETTER',
  MINUTES: 'dict.docKind.MINUTES',
  ANNOUNCEMENT: 'dict.docKind.ANNOUNCEMENT',
};

/** 密级 */
export const SECURITY_LABEL_KEYS: LabelTable = {
  '1': 'dict.security.1',
  '2': 'dict.security.2',
  '3': 'dict.security.3',
};

/** 紧急度 */
export const URGENCY_LABEL_KEYS: LabelTable = {
  '1': 'dict.urgency.1',
  '2': 'dict.urgency.2',
  '3': 'dict.urgency.3',
};

/** 优先级 */
export const PRIORITY_LABEL_KEYS: LabelTable = {
  HIGH: 'dict.priority.HIGH',
  MEDIUM: 'dict.priority.MEDIUM',
  LOW: 'dict.priority.LOW',
};

/** 公文推送状态 */
export const PUSH_LABEL_KEYS: LabelTable = {
  PENDING: 'dict.push.PENDING',
  PUSHED: 'dict.push.PUSHED',
  FAILED: 'dict.push.FAILED',
  NONE: 'dict.push.NONE',
};
