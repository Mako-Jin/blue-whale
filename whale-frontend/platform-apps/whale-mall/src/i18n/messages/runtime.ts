// 跨页运行期兜底：后端报错时前端自己的默认文案、上传返回值校验。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const runtimeMessages = defineMessages(
  {
    'runtime.uploadNoFileId': '上传成功但未返回文件标识',
  },
  {
    'runtime.uploadNoFileId': 'Upload succeeded but no file id was returned',
  },
);
