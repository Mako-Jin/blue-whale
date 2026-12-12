// 鲸眼 BI 词条：目录（17 条）。
// 键以模块名为命名空间；带 {占位符} 的是模板词条，参数由调用方在渲染期传入。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const folderMessages = defineMessages(
  {
    'folder.title': '目录树',
    'folder.intro':
      '目录用于组织大屏，最多 5 层；移动时禁止形成环，删除前需先清空子目录与大屏引用。',
    'folder.create': '新建目录',
    'folder.edit': '编辑目录',
    'folder.root': '根目录',
    'folder.parent': '父目录',
    'folder.columnName': '目录名称',
    'folder.columnCode': '目录编码',
    'folder.sort': '排序号',
    'folder.saved': '目录已保存',
    'folder.deleted': '目录已删除',
    'folder.loadFailed': '目录加载失败',
    'folder.formCode': '目录编码',
    'folder.formName': '目录名称',
    'folder.formParent': '父目录',
    'folder.formSort': '排序号',
    'folder.deleteConfirm': '确认删除目录「{name}」？存在子目录或大屏引用时会被拒绝。',
  },
  {
    'folder.title': 'Folder tree',
    'folder.intro':
      'Folders organize dashboards, up to 5 levels; moves must not form a cycle, and children and dashboard references must be cleared before deleting.',
    'folder.create': 'New folder',
    'folder.edit': 'Edit folder',
    'folder.root': 'Root',
    'folder.parent': 'Parent folder',
    'folder.columnName': 'Folder name',
    'folder.columnCode': 'Folder code',
    'folder.sort': 'Sort order',
    'folder.saved': 'Folder saved',
    'folder.deleted': 'Folder deleted',
    'folder.loadFailed': 'Failed to load folders',
    'folder.formCode': 'Folder code',
    'folder.formName': 'Folder name',
    'folder.formParent': 'Parent folder',
    'folder.formSort': 'Sort order',
    'folder.deleteConfirm':
      'Delete folder "{name}"? Deletion is refused while sub-folders or dashboards reference it.',
  },
);
