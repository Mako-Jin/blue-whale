// 外壳文案：标签页标题、场景标题、加载态、语言自称。
// 「中文」是语言自称（endonym），任何语言下都写「中文」，与共享包 EN_ENDONYMS 同口径。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const shellMessages = defineMessages(
  {
    'shell.appTitle': '蓝鲸 · 三维展示场景',
    'shell.titleMain': '蓝鲸 · 河谷渡口',
    'shell.titleSub': 'S33 西岸田园 · 南田篱垛草人 / 月海定形',
    'shell.loading': '资产加载中',
    'language.zh-CN': '中文',
  },
  {
    'shell.appTitle': 'Whale Showcase',
    'shell.titleMain': 'BlueWhale · River Ford',
    'shell.titleSub': 'S33 West-bank fields · hedge & scarecrow / moon-sea preset',
    'shell.loading': 'Loading assets',
    'language.zh-CN': '中文',
  },
);
