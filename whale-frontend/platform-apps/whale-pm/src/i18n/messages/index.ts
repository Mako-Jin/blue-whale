// 文案字典聚合：中文为键集合基线，英文必须覆盖全部键。
// 新增模块时 import 与 .zh/.en 展开都不能漏，否则运行期静默回落中文。

import type { Dictionary } from '@bluewhale/whale-common-i18n';

import { boardMessages } from './board';
import { commonMessages } from './common';
import { enumMessages } from './enum';
import { itemMessages } from './item';
import { overviewMessages } from './overview';
import { projectMessages } from './project';
import { reportMessages } from './report';
import { runtimeMessages } from './runtime';
import { settingMessages } from './setting';
import { shellMessages } from './shell';
import { sprintMessages } from './sprint';

const zhCN = {
  ...commonMessages.zh,
  ...shellMessages.zh,
  ...enumMessages.zh,
  ...projectMessages.zh,
  ...overviewMessages.zh,
  ...itemMessages.zh,
  ...boardMessages.zh,
  ...sprintMessages.zh,
  ...reportMessages.zh,
  ...settingMessages.zh,
  ...runtimeMessages.zh,
};

const enUS = {
  ...commonMessages.en,
  ...shellMessages.en,
  ...enumMessages.en,
  ...projectMessages.en,
  ...overviewMessages.en,
  ...itemMessages.en,
  ...boardMessages.en,
  ...sprintMessages.en,
  ...reportMessages.en,
  ...settingMessages.en,
  ...runtimeMessages.en,
};

/** 项目管理应用词典 */
export const dictionary = {
  'zh-CN': zhCN,
  'en-US': enUS,
} satisfies Dictionary<typeof zhCN>;

/** 文案键 */
export type MessageKey = keyof typeof zhCN;
