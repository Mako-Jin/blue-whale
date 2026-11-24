// 非组件模块的错误文案：HTTP 客户端兜底、AI SSE 错误帧。
// 这些文案只会在弹窗/控制台出现，不进 React 树，因此统一走 tt() 现读语言。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const runtimeMessages = defineMessages(
  {
    'runtime.requestFailed': '请求失败',
    'runtime.requestFailedHttp': '请求失败（HTTP {status}）',
    'runtime.aiFailed': 'AI 回答失败',
  },
  {
    'runtime.requestFailed': 'Request failed',
    'runtime.requestFailedHttp': 'Request failed (HTTP {status})',
    'runtime.aiFailed': 'AI answer failed',
  },
);
