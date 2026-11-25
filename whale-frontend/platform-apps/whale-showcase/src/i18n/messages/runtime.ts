// 运行时文案：资产加载兜底等非组件层提示（console / catch），必须走 tt() 现读语言。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const runtimeMessages = defineMessages(
  {
    'runtime.assetLoadFailed': '资产加载失败，退回占位件',
  },
  {
    'runtime.assetLoadFailed': 'Asset failed to load, falling back to placeholder',
  },
);
