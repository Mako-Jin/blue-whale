// 空间回收站：子树列表、恢复、彻底删除与清空。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const recycleMessages = defineMessages(
  {
    'recycle.title': '回收站',
    'recycle.hint':
      '回收站只展示删除时的子树根节点；恢复或彻底删除会作用于整棵子树，默认保留 30 天后自动清理。',
    'recycle.empty': '回收站为空',
    'recycle.childCount': '含 {count} 个子页面',
    'recycle.origin': '原位置：{parent}',
    'recycle.parentDeleted': '父页面已删除',
    'recycle.deletedAt': '删除时间：{time}',
    'recycle.purge': '彻底删除',
    'recycle.purgeConfirm': '彻底删除该子树？',
    'recycle.purgeConfirmContent': '页面、版本、评论与附件记录将被物理删除，不可恢复。',
    'recycle.clear': '清空回收站',
    'recycle.clearConfirm': '清空回收站？',
    'recycle.clearConfirmContent':
      '将彻底删除空间内所有回收站页面及其版本、评论与附件记录，且不可恢复。',
    'recycle.clearConfirmOk': '彻底清空',
    'recycle.restored': '「{title}」已恢复',
    'recycle.purged': '「{title}」已彻底删除',
    'recycle.cleared': '回收站已清空',
  },
  {
    'recycle.title': 'Recycle bin',
    'recycle.hint':
      'Only the deleted subtree roots are listed; restoring or purging affects the whole subtree. Items are cleaned up after 30 days by default.',
    'recycle.empty': 'The recycle bin is empty',
    'recycle.childCount': '{count} child pages',
    'recycle.origin': 'Original location: {parent}',
    'recycle.parentDeleted': 'Parent page deleted',
    'recycle.deletedAt': 'Deleted: {time}',
    'recycle.purge': 'Delete permanently',
    'recycle.purgeConfirm': 'Delete this subtree permanently?',
    'recycle.purgeConfirmContent':
      'The pages, versions, comments and attachment records are physically deleted and cannot be recovered.',
    'recycle.clear': 'Empty recycle bin',
    'recycle.clearConfirm': 'Empty the recycle bin?',
    'recycle.clearConfirmContent':
      'Every page in this space recycle bin is permanently deleted together with its versions, comments and attachment records.',
    'recycle.clearConfirmOk': 'Delete all',
    'recycle.restored': '"{title}" restored',
    'recycle.purged': '"{title}" deleted permanently',
    'recycle.cleared': 'Recycle bin emptied',
  },
);
