// 文案字典聚合：中文为键集合基线，英文必须覆盖全部键。
// 新增模块时 import 与 .zh/.en 展开都不能漏，否则运行期静默回落中文。

import type { Dictionary } from '@bluewhale/whale-common-i18n';

import { commonMessages } from './common';
import { definitionMessages } from './definition';
import { designerMessages } from './designer';
import { enumMessages } from './enum';
import { instanceMessages } from './instance';
import { loginMessages } from './login';
import { panelsMessages } from './panels';
import { runtimeMessages } from './runtime';
import { shellMessages } from './shell';
import { startMessages } from './start';
import { taskMessages } from './task';

const zhCN = {
  ...commonMessages.zh,
  ...shellMessages.zh,
  ...enumMessages.zh,
  ...runtimeMessages.zh,
  ...loginMessages.zh,
  ...definitionMessages.zh,
  ...designerMessages.zh,
  ...panelsMessages.zh,
  ...instanceMessages.zh,
  ...startMessages.zh,
  ...taskMessages.zh,
};

const enUS = {
  ...commonMessages.en,
  ...shellMessages.en,
  ...enumMessages.en,
  ...runtimeMessages.en,
  ...loginMessages.en,
  ...definitionMessages.en,
  ...designerMessages.en,
  ...panelsMessages.en,
  ...instanceMessages.en,
  ...startMessages.en,
  ...taskMessages.en,
};

/** 工作流设计器词典 */
export const dictionary = {
  'zh-CN': zhCN,
  'en-US': enUS,
} satisfies Dictionary<typeof zhCN>;

/** 文案键 */
export type MessageKey = keyof typeof zhCN;
