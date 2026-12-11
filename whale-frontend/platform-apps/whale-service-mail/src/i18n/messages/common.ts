// 跨模块复用的通用文案：按钮、状态、分隔符。
//
// 放在一处而不是各模块各写一遍，是因为同一个「取消」按钮散落四处后，
// 改英文口径只改到两处的情况几乎必然发生。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const commonMessages = defineMessages(
  {
    'common.cancel': '取消',
    'common.save': '保存',
    'common.delete': '删除',
    'common.edit': '编辑',
    'common.optional': '可选',
    'common.listSep': '、',
  },
  {
    'common.cancel': 'Cancel',
    'common.save': 'Save',
    'common.delete': 'Delete',
    'common.edit': 'Edit',
    'common.optional': 'Optional',
    'common.listSep': ', ',
  },
);
