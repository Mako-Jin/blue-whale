// 文案字典聚合：中文为键集合基线，英文必须覆盖全部键。
// 新增模块时 import 与 .zh/.en 展开都不能漏，否则运行期静默回落中文。

import type { Dictionary } from '@bluewhale/whale-common-i18n';

import { commentsMessages } from './comments';
import { commonMessages } from './common';
import { detailMessages } from './detail';
import { enumMessages } from './enum';
import { homeMessages } from './home';
import { mineMessages } from './mine';
import { playerMessages } from './player';
import { runtimeMessages } from './runtime';
import { shellMessages } from './shell';
import { shortsMessages } from './shorts';
import { uploadMessages } from './upload';
import { videosMessages } from './videos';

const zhCN = {
  ...commonMessages.zh,
  ...shellMessages.zh,
  ...enumMessages.zh,
  ...runtimeMessages.zh,
  ...homeMessages.zh,
  ...shortsMessages.zh,
  ...videosMessages.zh,
  ...detailMessages.zh,
  ...uploadMessages.zh,
  ...mineMessages.zh,
  ...commentsMessages.zh,
  ...playerMessages.zh,
};

const enUS = {
  ...commonMessages.en,
  ...shellMessages.en,
  ...enumMessages.en,
  ...runtimeMessages.en,
  ...homeMessages.en,
  ...shortsMessages.en,
  ...videosMessages.en,
  ...detailMessages.en,
  ...uploadMessages.en,
  ...mineMessages.en,
  ...commentsMessages.en,
  ...playerMessages.en,
};

/** 视频应用词典 */
export const dictionary = {
  'zh-CN': zhCN,
  'en-US': enUS,
} satisfies Dictionary<typeof zhCN>;

/** 文案键 */
export type MessageKey = keyof typeof zhCN;
