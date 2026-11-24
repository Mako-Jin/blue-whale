// 版本历史页签：快照列表、预览、手动保存与恢复。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const versionMessages = defineMessages(
  {
    'version.saveCurrent': '保存当前版本',
    'version.count': '共 {count} 个快照',
    'version.empty': '暂无版本快照',
    'version.preview': '预览',
    'version.restore': '恢复',
    'version.editor': '编辑人 {id}',
    'version.previewTitle': '版本 r{revision} 预览',
    'version.saveTitle': '保存版本快照',
    'version.summaryPlaceholder': '本次快照的变更说明（可选）',
    'version.saved': '版本快照已保存',
    'version.restoreConfirmTitle': '恢复到 r{revision}？',
    'version.restoreConfirmContent': '将以该版本正文生成新的 revision，当前正文会被覆盖。',
    'version.restored': '已恢复历史版本',
  },
  {
    'version.saveCurrent': 'Snapshot current version',
    'version.count': '{count} snapshots',
    'version.empty': 'No version snapshots',
    'version.preview': 'Preview',
    'version.restore': 'Restore',
    'version.editor': 'Edited by {id}',
    'version.previewTitle': 'Preview of r{revision}',
    'version.saveTitle': 'Save a version snapshot',
    'version.summaryPlaceholder': 'What changed in this snapshot (optional)',
    'version.saved': 'Version snapshot saved',
    'version.restoreConfirmTitle': 'Restore to r{revision}?',
    'version.restoreConfirmContent':
      'A new revision is created from that version and the current content is overwritten.',
    'version.restored': 'Historical version restored',
  },
);
