// 跨模块复用的按钮词与会话摘要占位符。
//
// 摘要占位符也进词典：英文界面里「[图片]」「暂无消息」漏翻是用户最容易撞见的半中半英。

import { defineMessages } from '@bluewhale/whale-common-i18n';

/** 通用文案 */
export const commonMessages = defineMessages(
  {
    'common.confirm': '确定',
    'common.cancel': '取消',
    'common.create': '创建',
    'common.add': '添加',
    'common.remove': '移除',
    'common.quit': '退出',
    'common.withdraw': '撤回',
    'common.download': '下载',
    'common.send': '发送',
    'common.copy': '复制',
    'common.membersAdded': '已添加 {count} 位成员',
    'common.preview.none': '暂无消息',
    'common.preview.recalled': '[消息已撤回]',
    'common.preview.card': '[确认请求]',
    'common.preview.image': '[图片]',
    'common.preview.file': '[文件]',
    'common.preview.audio': '[语音]',
    'common.preview.video': '[视频]',
    'common.preview.location': '[位置]',
    'common.preview.merge': '[聊天记录]',
    'common.preview.systemTip': '[系统提示]',
    'common.preview.default': '[消息]',
  },
  {
    'common.confirm': 'OK',
    'common.cancel': 'Cancel',
    'common.create': 'Create',
    'common.add': 'Add',
    'common.remove': 'Remove',
    'common.quit': 'Leave',
    'common.withdraw': 'Recall',
    'common.download': 'Download',
    'common.send': 'Send',
    'common.copy': 'Copy',
    'common.membersAdded': 'Added {count} member(s)',
    'common.preview.none': 'No messages',
    'common.preview.recalled': '[Message recalled]',
    'common.preview.card': '[Confirmation request]',
    'common.preview.image': '[Image]',
    'common.preview.file': '[File]',
    'common.preview.audio': '[Audio]',
    'common.preview.video': '[Video]',
    'common.preview.location': '[Location]',
    'common.preview.merge': '[Chat history]',
    'common.preview.systemTip': '[System tip]',
    'common.preview.default': '[Message]',
  },
);
