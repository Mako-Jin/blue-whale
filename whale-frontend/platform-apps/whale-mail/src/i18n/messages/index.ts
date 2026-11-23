// 文案字典聚合：按界面区域拆分，中文为键集合基线，英文必须覆盖全部键。
//
// 新增模块时两件事都不能漏：先在下面 import，再把 `.zh` / `.en` 展开进合并对象——
// 只 import 不展开的话运行期会静默回落中文，界面上是英文里夹几个中文词。

import type { Dictionary } from '@bluewhale/whale-common-i18n';

import { accountMessages } from './account';
import { commonMessages } from './common';
import { composeMessages } from './compose';
import { layoutMessages } from './layout';
import { mailMessages } from './mail';
import { readerMessages } from './reader';
import { ruleMessages } from './rule';

/** 中文文案（各模块合并后的键集合基线） */
const zhCN = {
  ...commonMessages.zh,
  ...layoutMessages.zh,
  ...mailMessages.zh,
  ...composeMessages.zh,
  ...readerMessages.zh,
  ...ruleMessages.zh,
  ...accountMessages.zh,
};

/** 英文文案：键集合由中文基线约束，缺失即编译报错 */
const enUS = {
  ...commonMessages.en,
  ...layoutMessages.en,
  ...mailMessages.en,
  ...composeMessages.en,
  ...readerMessages.en,
  ...ruleMessages.en,
  ...accountMessages.en,
};

/** 邮箱应用词典 */
export const dictionary = {
  'zh-CN': zhCN,
  'en-US': enUS,
} satisfies Dictionary<typeof zhCN>;

/** 文案键 */
export type MessageKey = keyof typeof zhCN;
