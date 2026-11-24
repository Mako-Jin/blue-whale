// 文案字典聚合：中文为键集合基线，英文必须覆盖全部键。
//
// 新增模块时两件事都不能漏：先 import，再把 `.zh` / `.en` 展开进合并对象——只 import
// 不展开的话运行期静默回落中文，界面上是英文里夹几个中文词。

import type { Dictionary } from '@bluewhale/whale-common-i18n';

import { commonMessages } from './common';
import { confirmationMessages } from './confirmation';
import { conversationMessages } from './conversation';
import { membersMessages } from './members';
import { messageMessages } from './message';
import { runtimeMessages } from './runtime';
import { shellMessages } from './shell';
import { traceMessages } from './trace';

/** 中文文案（各模块合并后的键集合基线） */
const zhCN = {
  ...commonMessages.zh,
  ...shellMessages.zh,
  ...conversationMessages.zh,
  ...messageMessages.zh,
  ...confirmationMessages.zh,
  ...traceMessages.zh,
  ...membersMessages.zh,
  ...runtimeMessages.zh,
};

/** 英文文案：键集合由中文基线约束，缺失即编译报错 */
const enUS = {
  ...commonMessages.en,
  ...shellMessages.en,
  ...conversationMessages.en,
  ...messageMessages.en,
  ...confirmationMessages.en,
  ...traceMessages.en,
  ...membersMessages.en,
  ...runtimeMessages.en,
};

/** 消息中心应用词典 */
export const dictionary = {
  'zh-CN': zhCN,
  'en-US': enUS,
} satisfies Dictionary<typeof zhCN>;

/** 文案键 */
export type MessageKey = keyof typeof zhCN;
