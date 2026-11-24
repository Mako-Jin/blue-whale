// 文案字典聚合：中文为键集合基线，英文必须覆盖全部键。
//
// 新增模块时两件事都不能漏：先在下面 import，再把 `.zh` / `.en` 展开进合并对象——
// 只 import 不展开的话运行期会静默回落中文，界面上是英文里夹几个中文词。

import type { Dictionary } from '@bluewhale/whale-common-i18n';

import { assistantMessages } from './assistant';
import { commonMessages } from './common';

/** 中文文案（各模块合并后的键集合基线） */
const zhCN = {
  ...commonMessages.zh,
  ...assistantMessages.zh,
};

/** 英文文案：键集合由中文基线约束，缺失即编译报错 */
const enUS = {
  ...commonMessages.en,
  ...assistantMessages.en,
};

/** AI 助手应用词典 */
export const dictionary = {
  'zh-CN': zhCN,
  'en-US': enUS,
} satisfies Dictionary<typeof zhCN>;

/** 文案键 */
export type MessageKey = keyof typeof zhCN;
