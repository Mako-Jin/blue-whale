// 跨模块复用的通用文案：按钮词。
//
// 单独一处而不是各模块各写一遍：同一个「发送」散落在助手页与输入条后，
// 改英文口径只改到其中两处的情况几乎必然发生。

import { defineMessages } from '@bluewhale/whale-common-i18n';

/** 通用文案 */
export const commonMessages = defineMessages(
  {
    'common.send': '发送',
    'common.cancel': '取消',
  },
  {
    'common.send': 'Send',
    'common.cancel': 'Cancel',
  },
);
