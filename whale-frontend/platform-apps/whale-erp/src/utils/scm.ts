// 供应链单据公共文案与格式化：采购订单/销售订单/库存页共用

import type { MessageKey } from '../i18n/messages';

/** 单据状态文案键（渲染期 t() 现翻，不冻中文） */
export const SCM_STATUS_LABEL: Record<string, MessageKey> = {
  DRAFT: 'dict.status.DRAFT',
  APPROVED: 'dict.status.APPROVED',
  PARTIALLY_RECEIVED: 'dict.status.PARTIALLY_RECEIVED',
  RECEIVED: 'dict.status.RECEIVED',
  PARTIALLY_SHIPPED: 'dict.status.PARTIALLY_SHIPPED',
  SHIPPED: 'dict.status.SHIPPED',
  POSTED: 'dict.status.POSTED',
  PUBLISHED: 'dict.status.PUBLISHED',
  RELEASED: 'dict.status.RELEASED',
  IN_PROGRESS: 'dict.status.IN_PROGRESS',
  COMPLETED: 'dict.status.COMPLETED',
  CLOSED: 'dict.status.CLOSED',
  CANCELLED: 'dict.status.CANCELLED',
  RUNNING: 'dict.status.RUNNING',
  FAILED: 'dict.status.FAILED',
  PLANNED: 'dict.status.PLANNED',
  CONVERTED: 'dict.status.CONVERTED',
};

/** 状态取文案：未登记的枚举原样返回，便于新状态灰显而不是报错 */
export function scmStatusLabel(status: string, translate: (key: MessageKey) => string): string {
  const key = SCM_STATUS_LABEL[status];
  return key ? translate(key) : status;
}

/** 单据状态颜色 */
export function scmStatusColor(status: string): string {
  if (
    status === 'RECEIVED' ||
    status === 'SHIPPED' ||
    status === 'POSTED' ||
    status === 'PUBLISHED' ||
    status === 'COMPLETED' ||
    status === 'CONVERTED'
  )
    return 'green';
  if (
    status === 'PARTIALLY_RECEIVED' ||
    status === 'PARTIALLY_SHIPPED' ||
    status === 'IN_PROGRESS' ||
    status === 'RUNNING'
  )
    return 'orange';
  if (status === 'CANCELLED' || status === 'FAILED') return 'red';
  if (status === 'APPROVED' || status === 'RELEASED' || status === 'PLANNED') return 'blue';
  return 'default';
}

/** 数量格式化（最多 4 位小数，去掉末尾零） */
export function quantity(value: number | undefined): string {
  return String(Number(value ?? 0));
}

/** 金额格式化 */
export function money(value: number | undefined): string {
  return Number(value ?? 0).toFixed(2);
}
