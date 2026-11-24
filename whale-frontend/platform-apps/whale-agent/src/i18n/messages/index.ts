// 文案字典聚合：中文为键集合基线，英文必须覆盖全部键。
//
// 新增模块时两件事都不能漏：先在下面 import，再把 `.zh` / `.en` 展开进合并对象——
// 只 import 不展开的话运行期会静默回落中文，界面上是英文里夹几个中文词。

import type { Dictionary } from '@bluewhale/whale-common-i18n';

import { commonMessages } from './common';
import { evidenceMessages } from './evidence';
import { shellMessages } from './shell';
import { statusMessages } from './status';
import { workbenchMessages } from './workbench';

/** 中文文案（各模块合并后的键集合基线） */
const zhCN = {
  ...commonMessages.zh,
  ...shellMessages.zh,
  ...workbenchMessages.zh,
  ...evidenceMessages.zh,
  ...statusMessages.zh,
};

/** 英文文案：键集合由中文基线约束，缺失即编译报错 */
const enUS = {
  ...commonMessages.en,
  ...shellMessages.en,
  ...workbenchMessages.en,
  ...evidenceMessages.en,
  ...statusMessages.en,
};

/** 知识助手应用词典 */
export const dictionary = {
  'zh-CN': zhCN,
  'en-US': enUS,
} satisfies Dictionary<typeof zhCN>;

/** 文案键 */
export type MessageKey = keyof typeof zhCN;
