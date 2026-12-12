// 鲸眼 BI 词条：嵌入页（4 条）。
// 键以模块名为命名空间；带 {占位符} 的是模板词条，参数由调用方在渲染期传入。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const embedMessages = defineMessages(
  {
    'embed.title': '嵌入大屏',
    'embed.missingCredential': '缺少嵌入凭证：请通过票据或签名链接访问。',
    'embed.loadFailed': '嵌入大屏加载失败',
    'embed.invalidLink': '链接无效或已过期，请重新获取。',
  },
  {
    'embed.title': 'Embed dashboard',
    'embed.missingCredential': 'Missing embed credential: access via a ticket or signed link.',
    'embed.loadFailed': 'Failed to load embed dashboard',
    'embed.invalidLink': 'The link is invalid or expired, please request a new one.',
  },
);
