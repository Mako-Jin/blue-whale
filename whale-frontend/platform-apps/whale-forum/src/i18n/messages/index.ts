// 文案字典聚合：中文为键集合基线，英文必须覆盖全部键。
// 新增模块时 import 与 .zh/.en 展开都不能漏，否则运行期静默回落中文。

import type { Dictionary } from '@bluewhale/whale-common-i18n';

import { adminMessages } from './admin';
import { commonMessages } from './common';
import { discoveryMessages } from './discovery';
import { enumMessages } from './enum';
import { hotMessages } from './hot';
import { profileMessages } from './profile';
import { runtimeMessages } from './runtime';
import { shellMessages } from './shell';
import { threadMessages } from './thread';

const zhCN = {
  ...commonMessages.zh,
  ...shellMessages.zh,
  ...enumMessages.zh,
  ...runtimeMessages.zh,
  ...threadMessages.zh,
  ...discoveryMessages.zh,
  ...hotMessages.zh,
  ...profileMessages.zh,
  ...adminMessages.zh,
};

const enUS = {
  ...commonMessages.en,
  ...shellMessages.en,
  ...enumMessages.en,
  ...runtimeMessages.en,
  ...threadMessages.en,
  ...discoveryMessages.en,
  ...hotMessages.en,
  ...profileMessages.en,
  ...adminMessages.en,
};

/** 论坛应用词典 */
export const dictionary = {
  'zh-CN': zhCN,
  'en-US': enUS,
} satisfies Dictionary<typeof zhCN>;

/** 文案键 */
export type MessageKey = keyof typeof zhCN;
