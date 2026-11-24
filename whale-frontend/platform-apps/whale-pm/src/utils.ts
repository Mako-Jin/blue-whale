// PM 子应用通用展示工具：枚举文案、标签颜色、权限判断
//
// 枚举数组只存词条键、并且以函数形式导出：模块级常量会在首屏就把文案定死，
// 切语言后下拉框里还是旧语言（组件重渲染也不会重建那个常量）。

import dayjs from 'dayjs';
import type { StatusCategory, Priority, WorkItemType } from './api/pm';
import { getPermissions } from './api/client';
import { tt } from './i18n/t';
import type { MessageKey } from './i18n/messages';

/** 工作项类型 → 词条键 */
const TYPE_KEYS: Record<WorkItemType, MessageKey> = {
  EPIC: 'enum.type.epic',
  STORY: 'enum.type.story',
  TASK: 'enum.type.task',
  BUG: 'enum.type.bug',
  SUBTASK: 'enum.type.subtask',
};

/** 优先级 → 词条键 */
const PRIORITY_KEYS: Record<Priority, MessageKey> = {
  HIGHEST: 'enum.priority.highest',
  HIGH: 'enum.priority.high',
  MEDIUM: 'enum.priority.medium',
  LOW: 'enum.priority.low',
  LOWEST: 'enum.priority.lowest',
};

/** 项目角色 → 词条键 */
const ROLE_KEYS: Record<string, MessageKey> = {
  ADMIN: 'enum.role.admin',
  MEMBER: 'enum.role.member',
  VIEWER: 'enum.role.viewer',
};

/** 状态分类 → 词条键 */
const CATEGORY_KEYS: Record<StatusCategory, MessageKey> = {
  TODO: 'enum.category.todo',
  IN_PROGRESS: 'enum.category.inProgress',
  DONE: 'enum.category.done',
};

/** 关联类型 → 词条键 */
const LINK_TYPE_KEYS: Record<string, MessageKey> = {
  BLOCKS: 'enum.link.blocks',
  BLOCKED_BY: 'enum.link.blockedBy',
  RELATES: 'enum.link.relates',
  DUPLICATES: 'enum.link.duplicates',
  DUPLICATED_BY: 'enum.link.duplicatedBy',
};

/** 工作项类型选项 */
export function typeOptions(): Array<{ value: WorkItemType; label: string }> {
  return (Object.keys(TYPE_KEYS) as WorkItemType[]).map((value) => ({
    value,
    label: tt(TYPE_KEYS[value]),
  }));
}

/** 优先级选项 */
export function priorityOptions(): Array<{ value: Priority; label: string }> {
  return (Object.keys(PRIORITY_KEYS) as Priority[]).map((value) => ({
    value,
    label: tt(PRIORITY_KEYS[value]),
  }));
}

/** 项目角色选项 */
export function roleOptions(): Array<{ value: string; label: string }> {
  return Object.keys(ROLE_KEYS).map((value) => ({ value, label: tt(ROLE_KEYS[value]) }));
}

/** 状态分类选项 */
export function categoryOptions(): Array<{ value: StatusCategory; label: string }> {
  return (Object.keys(CATEGORY_KEYS) as StatusCategory[]).map((value) => ({
    value,
    label: tt(CATEGORY_KEYS[value]),
  }));
}

/** 关联类型选项 */
export function linkTypeOptions(): Array<{ value: string; label: string }> {
  return Object.keys(LINK_TYPE_KEYS).map((value) => ({ value, label: tt(LINK_TYPE_KEYS[value]) }));
}

/** 工作项类型文案 */
export function typeLabel(type?: string): string {
  const key = TYPE_KEYS[type as WorkItemType];
  return key ? tt(key) : (type ?? '-');
}

/** 优先级文案 */
export function priorityLabel(priority?: string): string {
  const key = PRIORITY_KEYS[priority as Priority];
  return key ? tt(key) : (priority ?? '-');
}

/** 优先级标签颜色 */
export function priorityColor(priority?: string): string {
  switch (priority) {
    case 'HIGHEST':
      return 'red';
    case 'HIGH':
      return 'orange';
    case 'MEDIUM':
      return 'blue';
    case 'LOW':
      return 'green';
    default:
      return 'default';
  }
}

/** 状态标签颜色 */
export function statusColor(category?: string): string {
  switch (category) {
    case 'DONE':
      return 'green';
    case 'IN_PROGRESS':
      return 'processing';
    default:
      return 'default';
  }
}

/** 项目状态文案 */
export function projectStatusLabel(status?: string): string {
  return tt(status === 'ARCHIVED' ? 'enum.projectStatus.archived' : 'enum.projectStatus.active');
}

/** 迭代状态文案 */
export function sprintStatusLabel(status?: string): string {
  switch (status) {
    case 'ACTIVE':
      return tt('enum.sprintStatus.active');
    case 'CLOSED':
      return tt('enum.sprintStatus.closed');
    default:
      return tt('enum.sprintStatus.future');
  }
}

/** 迭代状态标签颜色 */
export function sprintStatusColor(status?: string): string {
  switch (status) {
    case 'ACTIVE':
      return 'processing';
    case 'CLOSED':
      return 'green';
    default:
      return 'default';
  }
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
