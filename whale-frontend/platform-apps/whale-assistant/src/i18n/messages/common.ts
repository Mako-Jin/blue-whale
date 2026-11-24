// 跨模块复用的通用文案：按钮词。
//
// 单独一处而不是各模块各写一遍：同一个「删除」散落在列表、详情、确认框后，
// 改英文口径只改到其中两处的情况几乎必然发生。

import { defineMessages } from '@bluewhale/whale-common-i18n';

/** 通用文案 */
export const commonMessages = defineMessages(
  {
    'common.send': '发送',
    'common.delete': '删除',
  },
  {
    'common.send': 'Send',
    'common.delete': 'Delete',
  },
);
