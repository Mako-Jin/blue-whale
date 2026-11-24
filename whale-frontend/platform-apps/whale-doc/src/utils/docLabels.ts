// 枚举展示标签：只保留「值 → 词条键」映射，文案在渲染/取值时现翻。
//
// 这些映射原先散在 SpaceList / Workspace / editorShared / OverviewTabs / PageTree /
// FavoritesPage / VersionTab 里，写成带中文 label 的模块级常量——那样文案会冻在
// 首屏语言上，切换语言后不跟随。颜色是语言无关的，仍可留在常量里。

import type {
  DocAclRole,
  DocMemberRole,
  DocPageStatus,
  DocVersionKind,
  DocVisibility,
} from '../api/types';
import type { MessageKey } from '../i18n/messages';
import { tt } from '../i18n/t';

/** 空间可见性 */
const VISIBILITY_KEYS = {
  PUBLIC: 'enum.visibilityPublic',
  MEMBER: 'enum.visibilityMember',
} satisfies Record<DocVisibility, MessageKey>;

/** 成员角色 */
const ROLE_KEYS = {
  OWNER: 'enum.roleOwner',
  ADMIN: 'enum.roleAdmin',
  EDITOR: 'enum.roleEditor',
  READER: 'enum.roleReader',
} satisfies Record<DocMemberRole, MessageKey>;

/** 页面状态 */
const STATUS_KEYS = {
  DRAFT: 'enum.statusDraft',
  PUBLISHED: 'enum.statusPublished',
  ARCHIVED: 'enum.statusArchived',
  PENDING_APPROVAL: 'enum.statusPendingApproval',
} satisfies Record<DocPageStatus, MessageKey>;

/** ACL 角色 */
const ACL_KEYS = {
  READ: 'enum.aclRead',
  EDIT: 'enum.aclEdit',
} satisfies Record<DocAclRole, MessageKey>;

/** 版本类型 */
const VERSION_KIND_KEYS = {
  MANUAL: 'enum.versionManual',
  PUBLISH: 'enum.versionPublish',
  AUTO: 'enum.versionAuto',
  RESTORE: 'enum.versionRestore',
} satisfies Record<DocVersionKind, MessageKey>;

/** 页面动态动作（后端可能返回未知动作，取不到时回落原值） */
const ACTION_KEYS: Record<string, MessageKey> = {
  CREATE: 'enum.actionCreate',
  SAVE: 'enum.actionSave',
  TITLE: 'enum.actionTitle',
  PUBLISH: 'enum.actionPublish',
  ARCHIVE: 'enum.actionArchive',
  RESTORE: 'enum.actionRestore',
  MOVE: 'enum.actionMove',
  TRASH: 'enum.actionTrash',
  UNTRASH: 'enum.actionUntrash',
  COMMENT: 'enum.actionComment',
  TAG: 'enum.actionTag',
  ACL: 'enum.actionAcl',
  IMPORT: 'enum.actionImport',
  COLLAB: 'enum.actionCollab',
};

/** 状态颜色（语言无关） */
export const STATUS_COLOR: Record<DocPageStatus, string> = {
  DRAFT: 'gold',
  PUBLISHED: 'green',
  ARCHIVED: 'default',
  PENDING_APPROVAL: 'blue',
};

/** 翻译一条枚举词条，取不到映射时回落原值 */
function label(key: MessageKey | undefined, fallback: string): string {
  return key ? tt(key) : fallback;
}

/** 可见性文案 */
export function visibilityLabel(value: DocVisibility | string): string {
  return label(VISIBILITY_KEYS[value as DocVisibility], value);
}

/** 成员角色文案 */
export function roleLabel(value: DocMemberRole | string): string {
  return label(ROLE_KEYS[value as DocMemberRole], value);
}

/** 页面状态文案 */
export function statusLabel(value: DocPageStatus): string {
  return label(STATUS_KEYS[value], value);
}

/** ACL 角色文案 */
export function aclRoleLabel(value: DocAclRole): string {
  return label(ACL_KEYS[value], value);
}

/** 版本类型文案 */
export function versionKindLabel(value: DocVersionKind): string {
  return label(VERSION_KIND_KEYS[value], value);
}

/** 页面动态动作文案 */
export function activityActionLabel(value: string): string {
  return label(ACTION_KEYS[value], value);
}
