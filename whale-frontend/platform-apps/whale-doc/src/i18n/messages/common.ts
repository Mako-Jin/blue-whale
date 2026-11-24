// 跨页复用：按钮、表头、字数限制与通用状态词。
// 枚举/选项这类模块级常量只存词条键，渲染时由 t()/tt() 现翻（存文案会冻在首屏语言）。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const commonMessages = defineMessages(
  {
    'common.save': '保存',
    'common.cancel': '取消',
    'common.delete': '删除',
    'common.edit': '编辑',
    'common.copy': '复制',
    'common.use': '使用',
    'common.remove': '移除',
    'common.download': '下载',
    'common.restore': '恢复',
    'common.name': '名称',
    'common.scope': '范围',
    'common.description': '说明',
    'common.updatedAt': '更新时间',
    'common.actions': '操作',
    'common.title': '标题',
    'common.status': '状态',
    'common.send': '发送',
    'common.maxChars': '最多 {count} 字',
  },
  {
    'common.save': 'Save',
    'common.cancel': 'Cancel',
    'common.delete': 'Delete',
    'common.edit': 'Edit',
    'common.copy': 'Copy',
    'common.use': 'Use',
    'common.remove': 'Remove',
    'common.download': 'Download',
    'common.restore': 'Restore',
    'common.name': 'Name',
    'common.scope': 'Scope',
    'common.description': 'Description',
    'common.updatedAt': 'Updated',
    'common.actions': 'Actions',
    'common.title': 'Title',
    'common.status': 'Status',
    'common.send': 'Send',
    'common.maxChars': 'At most {count} characters',
  },
);
