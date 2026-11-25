// 文案字典聚合：中文为键集合基线，英文必须覆盖全部键。
// 新增模块时 import 与 .zh/.en 展开都不能漏，否则运行期静默回落中文。

import type { Dictionary } from '@bluewhale/whale-common-i18n';

import { hudMessages } from './hud';
import { runtimeMessages } from './runtime';
import { shellMessages } from './shell';

const zhCN = {
  ...shellMessages.zh,
  ...hudMessages.zh,
  ...runtimeMessages.zh,
};

const enUS = {
  ...shellMessages.en,
  ...hudMessages.en,
  ...runtimeMessages.en,
};

/** 三维展示场景词典 */
export const dictionary = {
  'zh-CN': zhCN,
  'en-US': enUS,
} satisfies Dictionary<typeof zhCN>;

/** 文案键 */
export type MessageKey = keyof typeof zhCN;
