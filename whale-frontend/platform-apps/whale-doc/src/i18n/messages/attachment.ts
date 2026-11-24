// 附件页签：上传、下载与移除。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const attachmentMessages = defineMessages(
  {
    'attachment.upload': '上传附件',
    'attachment.hint': '附件经文件服务内网通道代理读取',
    'attachment.empty': '暂无附件',
    'attachment.tooLarge': '附件不能超过 50MB',
    'attachment.uploaded': '附件已上传',
    'attachment.removeConfirmTitle': '移除附件「{name}」？',
    'attachment.removeConfirmContent': '仅解除页面引用，文件实体保留在文件服务中。',
    'attachment.removed': '附件已移除',
  },
  {
    'attachment.upload': 'Upload attachment',
    'attachment.hint': 'Attachments are proxied through the internal file service',
    'attachment.empty': 'No attachments',
    'attachment.tooLarge': 'Attachments cannot exceed 50MB',
    'attachment.uploaded': 'Attachment uploaded',
    'attachment.removeConfirmTitle': 'Remove attachment "{name}"?',
    'attachment.removeConfirmContent':
      'This only removes the reference on the page; the file stays in the file service.',
    'attachment.removed': 'Attachment removed',
  },
);
