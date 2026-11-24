// 文案字典聚合：中文为键集合基线，英文必须覆盖全部键。
// 新增模块时 import 与 .zh/.en 展开都不能漏，否则运行期静默回落中文。

import type { Dictionary } from '@bluewhale/whale-common-i18n';

import { commonMessages } from './common';
import { dataMessages } from './data';
import { designerMessages } from './designer';
import { enumMessages } from './enum';
import { formMessages } from './form';
import { renderMessages } from './render';
import { shellMessages } from './shell';
import { tableMessages } from './table';

const zhCN = {
  ...commonMessages.zh,
  ...shellMessages.zh,
  ...enumMessages.zh,
  ...tableMessages.zh,
  ...formMessages.zh,
  ...designerMessages.zh,
  ...renderMessages.zh,
  ...dataMessages.zh,
};

const enUS = {
  ...commonMessages.en,
  ...shellMessages.en,
  ...enumMessages.en,
  ...tableMessages.en,
  ...formMessages.en,
  ...designerMessages.en,
  ...renderMessages.en,
  ...dataMessages.en,
};

/** 表单设计器应用词典 */
export const dictionary = {
  'zh-CN': zhCN,
  'en-US': enUS,
} satisfies Dictionary<typeof zhCN>;

/** 文案键 */
export type MessageKey = keyof typeof zhCN;
