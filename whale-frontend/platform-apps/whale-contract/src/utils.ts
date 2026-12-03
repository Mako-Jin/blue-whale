// 合同子应用通用展示工具：枚举文案、标签颜色、权限判断、日期格式化
//
// 模块级选项常量只存词条键：它们在 import 时求值，写死文案会把界面冻在首屏语言。
// helper 在被渲染时调用 tt() 现读当前语言，保证切到英文后枚举标签立即跟随。

import dayjs from 'dayjs';
import type { ContractStatus } from './api/contract';
import { getPermissions } from './api/client';
import type { MessageKey } from './i18n/messages';
import { tt } from './i18n/t';

/** 合同类别选项 */
export const CATEGORY_OPTIONS: Array<{ value: string; label: MessageKey }> = [
  { value: 'PURCHASE', label: 'enum.category.purchase' },
  { value: 'SALES', label: 'enum.category.sales' },
  { value: 'SERVICE', label: 'enum.category.service' },
  { value: 'LEASE', label: 'enum.category.lease' },
  { value: 'OTHER', label: 'enum.category.other' },
];

/** 合同状态选项（筛选用） */
export const STATUS_OPTIONS: Array<{ value: ContractStatus; label: MessageKey }> = [
  { value: 'DRAFT', label: 'enum.contractStatus.draft' },
  { value: 'APPROVING', label: 'enum.contractStatus.approving' },
  { value: 'APPROVED', label: 'enum.contractStatus.approved' },
  { value: 'REJECTED', label: 'enum.contractStatus.rejected' },
  { value: 'WITHDRAWN', label: 'enum.contractStatus.withdrawn' },
  { value: 'SIGNING', label: 'enum.contractStatus.signing' },
  { value: 'SIGNED', label: 'enum.contractStatus.signed' },
  { value: 'EFFECTIVE', label: 'enum.contractStatus.effective' },
  { value: 'ARCHIVED', label: 'enum.contractStatus.archived' },
  { value: 'TERMINATED', label: 'enum.contractStatus.terminated' },
  { value: 'VOID', label: 'enum.contractStatus.void' },
];

/** 相对方类型选项 */
export const PARTY_TYPE_OPTIONS: Array<{ value: string; label: MessageKey }> = [
  { value: 'A', label: 'enum.partyType.a' },
  { value: 'B', label: 'enum.partyType.b' },
  { value: 'OTHER', label: 'enum.partyType.other' },
];

/** 合同类别文案 */
export function categoryLabel(category?: string): string {
  const key = CATEGORY_OPTIONS.find((option) => option.value === category)?.label;
  return key ? tt(key) : (category ?? '-');
}

/** 合同状态文案 */
export function statusLabel(status?: string): string {
  const key = STATUS_OPTIONS.find((option) => option.value === status)?.label;
  return key ? tt(key) : (status ?? '-');
}

/** 合同状态标签颜色 */
export function statusColor(status?: string): string {
  switch (status) {
    case 'APPROVING':
    case 'SIGNING':
      return 'processing';
    case 'APPROVED':
    case 'SIGNED':
      return 'blue';
    case 'EFFECTIVE':
      return 'green';
    case 'REJECTED':
    case 'TERMINATED':
    case 'VOID':
      return 'red';
    case 'ARCHIVED':
      return 'default';
    case 'WITHDRAWN':
      return 'orange';
    default:
      return 'default';
  }
}

/** 相对方类型文案 */
export function partyTypeLabel(type?: string | null): string {
  const key = PARTY_TYPE_OPTIONS.find((option) => option.value === type)?.label;
  return key ? tt(key) : (type ?? '-');
}

/** 格式化时间（空值返回 -） */
export function formatTime(value?: string | null): string {
  return value ? dayjs(value).format('YYYY-MM-DD HH:mm') : '-';
}

/** 格式化日期（空值返回 -） */
export function formatDate(value?: string | null): string {
  return value ? dayjs(value).format('YYYY-MM-DD') : '-';
}

/** 判断是否拥有权限码（无缓存时返回 false，按钮隐藏） */
export function hasPermission(code: string): boolean {
  return getPermissions().includes(code);
}

/** 印章类型选项 */
export const SEAL_TYPE_OPTIONS: Array<{ value: string; label: MessageKey }> = [
  { value: 'COMPANY', label: 'enum.sealType.company' },
  { value: 'CONTRACT', label: 'enum.sealType.contract' },
  { value: 'LEGAL', label: 'enum.sealType.legal' },
  { value: 'FINANCE', label: 'enum.sealType.finance' },
  { value: 'SIGNATURE', label: 'enum.sealType.signature' },
];

/** 印章状态选项 */
export const SEAL_STATUS_OPTIONS: Array<{ value: string; label: MessageKey }> = [
  { value: 'ENABLED', label: 'enum.sealStatus.enabled' },
  { value: 'DISABLED', label: 'enum.sealStatus.disabled' },
];

/** 签署任务状态选项 */
export const SIGN_TASK_STATUS_OPTIONS: Array<{ value: string; label: MessageKey }> = [
  { value: 'PENDING', label: 'enum.signTaskStatus.pending' },
  { value: 'SIGNING', label: 'enum.signTaskStatus.signing' },
  { value: 'SIGNED', label: 'enum.signTaskStatus.signed' },
  { value: 'REFUSED', label: 'enum.signTaskStatus.refused' },
  { value: 'EXPIRED', label: 'enum.signTaskStatus.expired' },
];

/** 印章类型文案 */
export function sealTypeLabel(type?: string | null): string {
  const key = SEAL_TYPE_OPTIONS.find((option) => option.value === type)?.label;
  return key ? tt(key) : (type ?? '-');
}

/** 签署任务状态文案 */
export function signTaskStatusLabel(status?: string | null): string {
  const key = SIGN_TASK_STATUS_OPTIONS.find((option) => option.value === status)?.label;
  return key ? tt(key) : (status ?? '-');
}

/** 签署任务状态标签颜色 */
export function signTaskStatusColor(status?: string | null): string {
  switch (status) {
    case 'PENDING':
    case 'SIGNING':
      return 'processing';
    case 'SIGNED':
      return 'green';
    case 'REFUSED':
      return 'red';
    case 'EXPIRED':
      return 'default';
    default:
      return 'default';
  }
}
