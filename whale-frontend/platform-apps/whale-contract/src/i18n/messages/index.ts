// 文案字典聚合：中文为键集合基线，英文必须覆盖全部键。
// 新增模块时 import 与 .zh/.en 展开都不能漏，否则运行期静默回落中文。

import type { Dictionary } from '@bluewhale/whale-common-i18n';

import { commonMessages } from './common';
import { shellMessages } from './shell';
import { listMessages } from './list';
import { detailMessages } from './detail';
import { sealMessages } from './seal';
import { signMessages } from './sign';
import { evidenceMessages } from './evidence';
import { runtimeMessages } from './runtime';

const zhCN = {
  ...commonMessages.zh,
  ...shellMessages.zh,
  ...listMessages.zh,
  ...detailMessages.zh,
  ...sealMessages.zh,
  ...signMessages.zh,
  ...evidenceMessages.zh,
  ...runtimeMessages.zh,
};

const enUS = {
  ...commonMessages.en,
  ...shellMessages.en,
  ...listMessages.en,
  ...detailMessages.en,
  ...sealMessages.en,
  ...signMessages.en,
  ...evidenceMessages.en,
  ...runtimeMessages.en,
};

/** 合同应用词典 */
export const dictionary = {
  'zh-CN': zhCN,
  'en-US': enUS,
} satisfies Dictionary<typeof zhCN>;

/** 文案键 */
export type MessageKey = keyof typeof zhCN;
