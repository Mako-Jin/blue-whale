// CRM 子应用通用文案 / 字典 / 时间格式化
//
// 设计约束：模块级常量只存「枚举值 → 词条键」，绝不存中文字符串。
// 渲染期由页面用 labelOf / enumOptions 现翻，切语言才会即时生效。

import type { MessageKey } from '../i18n/messages';

/** 翻译函数签名（useI18n().t 与 tt 都满足） */
export type Translate = (key: MessageKey) => string;

/** 按枚举值取展示文案；未登记的枚举值原样返回，避免吞掉后端新增值 */
export function labelOf(
  table: Record<string, MessageKey>,
  value: string | null | undefined,
  translate: Translate,
): string {
  if (!value) {
    return '-';
  }
  const key = table[value];
  return key ? translate(key) : value;
}

/** 把「枚举值 → 词条键」表转成 antd Select 的 options；values 可限定顺序与子集 */
export function enumOptions(
  table: Record<string, MessageKey>,
  translate: Translate,
  values?: string[],
): { value: string; label: string }[] {
  const entries = values
    ? values.map((value) => [value, table[value]] as const)
    : Object.entries(table);
  return entries
    .filter((entry): entry is readonly [string, MessageKey] => Boolean(entry[1]))
    .map(([value, key]) => ({ value, label: translate(key) }));
}

/** 客户状态文案 */
export const CUSTOMER_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  ACTIVE: 'dict.customerStatus.ACTIVE',
  INACTIVE: 'dict.customerStatus.INACTIVE',
  MERGED: 'dict.customerStatus.MERGED',
};

/** 客户等级文案（兼容存量 KEY / NORMAL / POTENTIAL） */
export const CUSTOMER_LEVEL_LABEL_KEYS: Record<string, MessageKey> = {
  A: 'dict.custLevel.A',
  B: 'dict.custLevel.B',
  C: 'dict.custLevel.C',
  D: 'dict.custLevel.D',
  KEY: 'dict.custLevel.A',
  NORMAL: 'dict.custLevel.C',
  POTENTIAL: 'dict.custLevel.D',
};

/** 客户等级下拉可选值（别名只用于展示，不进下拉） */
export const CUSTOMER_LEVEL_VALUES = ['A', 'B', 'C', 'D'];

/** 公海状态文案 */
export const POOL_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  OWNED: 'dict.poolStatus.OWNED',
  IN_POOL: 'dict.poolStatus.IN_POOL',
};

/** 跟进渠道文案 */
export const FOLLOW_UP_CHANNEL_LABEL_KEYS: Record<string, MessageKey> = {
  CALL: 'dict.followUpChannel.CALL',
  VISIT: 'dict.followUpChannel.VISIT',
  EMAIL: 'dict.followUpChannel.EMAIL',
  IM: 'dict.followUpChannel.IM',
  WECHAT: 'dict.followUpChannel.WECHAT',
  OTHER: 'dict.followUpChannel.OTHER',
};

/** 负责人变更动作文案 */
export const OWNER_LOG_ACTION_LABEL_KEYS: Record<string, MessageKey> = {
  CLAIM: 'dict.ownerLogAction.CLAIM',
  RELEASE: 'dict.ownerLogAction.RELEASE',
  ASSIGN: 'dict.ownerLogAction.ASSIGN',
  RECYCLE: 'dict.ownerLogAction.RECYCLE',
};

/** 格式化后端 LocalDateTime（兼容 ISO 与 yyyy-MM-dd HH:mm:ss） */
export function formatDateTime(value?: string | null): string {
  if (!value) {
    return '-';
  }
  return value.replace('T', ' ').slice(0, 19);
}

/** 线索状态文案 */
export const LEAD_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  NEW: 'dict.leadStatus.NEW',
  CONTACTED: 'dict.leadStatus.CONTACTED',
  QUALIFIED: 'dict.leadStatus.QUALIFIED',
  CONVERTED: 'dict.leadStatus.CONVERTED',
  INVALID: 'dict.leadStatus.INVALID',
};

/** 线索状态标签色 */
export const LEAD_STATUS_COLOR: Record<string, string> = {
  NEW: 'blue',
  CONTACTED: 'cyan',
  QUALIFIED: 'green',
  CONVERTED: 'purple',
  INVALID: 'red',
};

/** 商机阶段文案 */
export const OPPORTUNITY_STAGE_LABEL_KEYS: Record<string, MessageKey> = {
  CONTACT: 'dict.oppStage.CONTACT',
  PROPOSAL: 'dict.oppStage.PROPOSAL',
  NEGOTIATION: 'dict.oppStage.NEGOTIATION',
  WON: 'dict.oppStage.WON',
  LOST: 'dict.oppStage.LOST',
};

/** 商机阶段标签色 */
export const OPPORTUNITY_STAGE_COLOR: Record<string, string> = {
  CONTACT: 'blue',
  PROPOSAL: 'cyan',
  NEGOTIATION: 'orange',
  WON: 'green',
  LOST: 'red',
};

/** 报价状态文案 */
export const QUOTE_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  DRAFT: 'dict.quoteStatus.DRAFT',
  PENDING_APPROVAL: 'dict.quoteStatus.PENDING_APPROVAL',
  APPROVED: 'dict.quoteStatus.APPROVED',
  REJECTED: 'dict.quoteStatus.REJECTED',
};

/** 报价状态标签色 */
export const QUOTE_STATUS_COLOR: Record<string, string> = {
  DRAFT: 'default',
  PENDING_APPROVAL: 'processing',
  APPROVED: 'success',
  REJECTED: 'error',
};

/** 预测 / 目标周期类型文案 */
export const FORECAST_PERIOD_TYPE_LABEL_KEYS: Record<string, MessageKey> = {
  MONTH: 'dict.periodType.MONTH',
  QUARTER: 'dict.periodType.QUARTER',
};

/** 预测 / 目标统计范围文案 */
export const FORECAST_SCOPE_TYPE_LABEL_KEYS: Record<string, MessageKey> = {
  USER: 'dict.forecastScope.USER',
  DEPT: 'dict.forecastScope.DEPT',
};

/** 预测调整字段文案 */
export const FORECAST_FIELD_LABEL_KEYS: Record<string, MessageKey> = {
  PIPELINE: 'dict.forecastField.PIPELINE',
  BEST: 'dict.forecastField.BEST',
  COMMIT: 'dict.forecastField.COMMIT',
};

/** 合同续约状态文案 */
export const CONTRACT_RENEWAL_LABEL_KEYS: Record<string, MessageKey> = {
  PENDING: 'dict.renewal.PENDING',
  RENEWED: 'dict.renewal.RENEWED',
  NOT_RENEWED: 'dict.renewal.NOT_RENEWED',
};

/** 合同续约状态标签色 */
export const CONTRACT_RENEWAL_COLOR: Record<string, string> = {
  PENDING: 'gold',
  RENEWED: 'green',
  NOT_RENEWED: 'red',
};

/** 回款计划状态文案 */
export const COLLECTION_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  OPEN: 'dict.collectionStatus.OPEN',
  CANCELLED: 'dict.collectionStatus.CANCELLED',
};

/** 回款催收优先级文案 */
export const COLLECTION_PRIORITY_LABEL_KEYS: Record<string, MessageKey> = {
  HIGH: 'dict.collectionPriority.HIGH',
  MEDIUM: 'dict.collectionPriority.MEDIUM',
  LOW: 'dict.collectionPriority.LOW',
};

/** 回款催收优先级标签色 */
export const COLLECTION_PRIORITY_COLOR: Record<string, string> = {
  HIGH: 'red',
  MEDIUM: 'orange',
  LOW: 'default',
};

/** 催收动作文案 */
export const COLLECTION_ACTION_LABEL_KEYS: Record<string, MessageKey> = {
  CALL: 'dict.collectionAction.CALL',
  VISIT: 'dict.collectionAction.VISIT',
  EMAIL: 'dict.collectionAction.EMAIL',
  REMINDER: 'dict.collectionAction.REMINDER',
  PROMISE: 'dict.collectionAction.PROMISE',
};

/** 商务订单状态文案 */
export const ORDER_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  DRAFT: 'dict.orderStatus.DRAFT',
  PENDING_APPROVAL: 'dict.orderStatus.PENDING_APPROVAL',
  APPROVED: 'dict.orderStatus.APPROVED',
  REJECTED: 'dict.orderStatus.REJECTED',
  PUSHING: 'dict.orderStatus.PUSHING',
  PUSHED: 'dict.orderStatus.PUSHED',
  PUSH_FAILED: 'dict.orderStatus.PUSH_FAILED',
  CANCELLED: 'dict.orderStatus.CANCELLED',
};

/** 商务订单状态标签色 */
export const ORDER_STATUS_COLOR: Record<string, string> = {
  DRAFT: 'default',
  PENDING_APPROVAL: 'processing',
  APPROVED: 'success',
  REJECTED: 'error',
  PUSHING: 'processing',
  PUSHED: 'green',
  PUSH_FAILED: 'red',
  CANCELLED: 'default',
};

/** 商务订单来源类型文案 */
export const ORDER_SOURCE_LABEL_KEYS: Record<string, MessageKey> = {
  MANUAL: 'dict.orderSource.MANUAL',
  QUOTE: 'dict.orderSource.QUOTE',
  CONTRACT: 'dict.orderSource.CONTRACT',
};

/** 开票申请状态文案 */
export const INVOICE_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  DRAFT: 'dict.invoiceStatus.DRAFT',
  PENDING_APPROVAL: 'dict.invoiceStatus.PENDING_APPROVAL',
  APPROVED: 'dict.invoiceStatus.APPROVED',
  REJECTED: 'dict.invoiceStatus.REJECTED',
  ISSUED: 'dict.invoiceStatus.ISSUED',
  SENT: 'dict.invoiceStatus.SENT',
  RED_FLUSHED: 'dict.invoiceStatus.RED_FLUSHED',
  CANCELLED: 'dict.invoiceStatus.CANCELLED',
};

/** 开票申请状态标签色 */
export const INVOICE_STATUS_COLOR: Record<string, string> = {
  DRAFT: 'default',
  PENDING_APPROVAL: 'processing',
  APPROVED: 'success',
  REJECTED: 'error',
  ISSUED: 'green',
  SENT: 'cyan',
  RED_FLUSHED: 'purple',
  CANCELLED: 'default',
};

/** 开票申请类型文案 */
export const INVOICE_REQUEST_TYPE_LABEL_KEYS: Record<string, MessageKey> = {
  NORMAL: 'dict.invoiceRequestType.NORMAL',
  RED_FLUSH: 'dict.invoiceRequestType.RED_FLUSH',
};

/** 发票类型文案 */
export const INVOICE_TYPE_LABEL_KEYS: Record<string, MessageKey> = {
  VAT_SPECIAL: 'dict.invoiceType.VAT_SPECIAL',
  VAT_NORMAL: 'dict.invoiceType.VAT_NORMAL',
  ELECTRONIC: 'dict.invoiceType.ELECTRONIC',
};

/** 抬头类型文案 */
export const INVOICE_TITLE_TYPE_LABEL_KEYS: Record<string, MessageKey> = {
  COMPANY: 'dict.invoiceTitleType.COMPANY',
  PERSONAL: 'dict.invoiceTitleType.PERSONAL',
};

/** 工单优先级文案 */
export const TICKET_PRIORITY_LABEL_KEYS: Record<string, MessageKey> = {
  P1: 'dict.ticketPriority.P1',
  P2: 'dict.ticketPriority.P2',
  P3: 'dict.ticketPriority.P3',
};

/** 工单优先级标签色 */
export const TICKET_PRIORITY_COLOR: Record<string, string> = {
  P1: 'red',
  P2: 'orange',
  P3: 'default',
};

/** 工单状态文案 */
export const TICKET_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  NEW: 'dict.ticketStatus.NEW',
  ASSIGNED: 'dict.ticketStatus.ASSIGNED',
  PROCESSING: 'dict.ticketStatus.PROCESSING',
  WAITING_CUSTOMER: 'dict.ticketStatus.WAITING_CUSTOMER',
  RESOLVED: 'dict.ticketStatus.RESOLVED',
  CLOSED: 'dict.ticketStatus.CLOSED',
  REOPENED: 'dict.ticketStatus.REOPENED',
  CANCELLED: 'dict.ticketStatus.CANCELLED',
};

/** 工单状态标签色 */
export const TICKET_STATUS_COLOR: Record<string, string> = {
  NEW: 'blue',
  ASSIGNED: 'cyan',
  PROCESSING: 'processing',
  WAITING_CUSTOMER: 'gold',
  RESOLVED: 'green',
  CLOSED: 'default',
  REOPENED: 'purple',
  CANCELLED: 'default',
};

/** 工单处理动作文案 */
export const TICKET_ACTION_LABEL_KEYS: Record<string, MessageKey> = {
  CREATE: 'dict.ticketAction.CREATE',
  ASSIGN: 'dict.ticketAction.ASSIGN',
  PROCESS: 'dict.ticketAction.PROCESS',
  COMMENT: 'dict.ticketAction.COMMENT',
  PAUSE: 'dict.ticketAction.PAUSE',
  RESUME: 'dict.ticketAction.RESUME',
  ESCALATE: 'dict.ticketAction.ESCALATE',
  RESOLVE: 'dict.ticketAction.RESOLVE',
  CLOSE: 'dict.ticketAction.CLOSE',
  REOPEN: 'dict.ticketAction.REOPEN',
  CANCEL: 'dict.ticketAction.CANCEL',
  FOLLOW_UP: 'dict.ticketAction.FOLLOW_UP',
};

/** 知识引用可见范围文案 */
export const KB_VISIBLE_SCOPE_LABEL_KEYS: Record<string, MessageKey> = {
  INTERNAL: 'dict.kbScope.INTERNAL',
  PUBLIC: 'dict.kbScope.PUBLIC',
};

/** 知识引用状态文案 */
export const KB_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  ENABLED: 'dict.kbStatus.ENABLED',
  DISABLED: 'dict.kbStatus.DISABLED',
};

/** 知识引用状态标签色 */
export const KB_STATUS_COLOR: Record<string, string> = {
  ENABLED: 'green',
  DISABLED: 'default',
};

/** 满意度问卷状态文案 */
export const SURVEY_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  SENT: 'dict.surveyStatus.SENT',
  USED: 'dict.surveyStatus.USED',
  EXPIRED: 'dict.surveyStatus.EXPIRED',
  REVOKED: 'dict.surveyStatus.REVOKED',
};

/** 满意度问卷状态标签色 */
export const SURVEY_STATUS_COLOR: Record<string, string> = {
  SENT: 'processing',
  USED: 'green',
  EXPIRED: 'orange',
  REVOKED: 'default',
};

/** 退换货申请状态文案 */
export const RETURN_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  DRAFT: 'dict.returnStatus.DRAFT',
  PENDING_APPROVAL: 'dict.returnStatus.PENDING_APPROVAL',
  APPROVED: 'dict.returnStatus.APPROVED',
  REJECTED: 'dict.returnStatus.REJECTED',
  EXECUTING: 'dict.returnStatus.EXECUTING',
  COMPLETED: 'dict.returnStatus.COMPLETED',
  FAILED: 'dict.returnStatus.FAILED',
  CANCELLED: 'dict.returnStatus.CANCELLED',
};

/** 退换货申请状态标签色 */
export const RETURN_STATUS_COLOR: Record<string, string> = {
  DRAFT: 'default',
  PENDING_APPROVAL: 'processing',
  APPROVED: 'success',
  REJECTED: 'error',
  EXECUTING: 'processing',
  COMPLETED: 'green',
  FAILED: 'red',
  CANCELLED: 'default',
};

/** 退换货申请类型文案（本期仅退货可执行） */
export const RETURN_TYPE_LABEL_KEYS: Record<string, MessageKey> = {
  RETURN: 'dict.returnType.RETURN',
  EXCHANGE: 'dict.returnType.EXCHANGE',
};
