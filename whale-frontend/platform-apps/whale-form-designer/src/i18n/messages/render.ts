// 填报页：加载失败、必填提示与提交结果。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const renderMessages = defineMessages(
  {
    'render.invalidId': '无效的表单 ID',
    'render.loadFailed': '表单定义加载失败',
    'render.missingRequired': '请输入{name}',
    'render.submit': '提交',
    'render.submitSuccess': '提交成功',
    'render.submitFailed': '提交失败',
    'render.notFound': '表单不存在或加载失败',
  },
  {
    'render.invalidId': 'Invalid form ID',
    'render.loadFailed': 'Failed to load form definition',
    'render.missingRequired': 'Please enter {name}',
    'render.submit': 'Submit',
    'render.submitSuccess': 'Submitted',
    'render.submitFailed': 'Submission failed',
    'render.notFound': 'Form not found or failed to load',
  },
);
