// API 层与非组件 helper 的兜底错误：必须走 i18n/t.ts 的 tt() 现读语言。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const runtimeMessages = defineMessages(
  {
    'runtime.operationFailed': '操作失败',
    'runtime.loadFailed': '加载失败',
    'runtime.saveFailed': '保存失败',
    'runtime.deleteFailed': '删除失败',
    'runtime.uploadNoFileId': '上传成功但未返回文件标识',
    'runtime.previewFailed': '材料预览加载失败（{status}）',
    'runtime.fileFallback': '文件 #{id}',
  },
  {
    'runtime.operationFailed': 'Operation failed',
    'runtime.loadFailed': 'Failed to load',
    'runtime.saveFailed': 'Failed to save',
    'runtime.deleteFailed': 'Failed to delete',
    'runtime.uploadNoFileId': 'Upload succeeded but no file ID was returned',
    'runtime.previewFailed': 'Failed to load material preview ({status})',
    'runtime.fileFallback': 'File #{id}',
  },
);
