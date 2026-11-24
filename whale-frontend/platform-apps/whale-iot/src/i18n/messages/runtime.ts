// API 请求层抛错文案：这些错误在组件外产生，用 tt() 现读语言。

import { defineMessages } from '@bluewhale/whale-common-i18n';

/** 运行时/API 文案 */
export const runtimeMessages = defineMessages(
  {
    'runtime.subscribeFailed': '实时订阅失败：HTTP {status}',
  },
  {
    'runtime.subscribeFailed': 'Live subscription failed: HTTP {status}',
  },
);
