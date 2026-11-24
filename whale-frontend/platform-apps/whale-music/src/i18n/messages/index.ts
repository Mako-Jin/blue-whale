// 文案字典聚合：中文为键集合基线，英文必须覆盖全部键。
// 新增模块时 import 与 .zh/.en 展开都不能漏，否则运行期静默回落中文。

import type { Dictionary } from '@bluewhale/whale-common-i18n';

import { commonMessages } from './common';
import { discoverMessages } from './discover';
import { enumMessages } from './enum';
import { libraryMessages } from './library';
import { mineMessages } from './mine';
import { myMusicMessages } from './myMusic';
import { playlistMessages } from './playlist';
import { runtimeMessages } from './runtime';
import { searchMessages } from './search';
import { shellMessages } from './shell';
import { songMessages } from './song';
import { uploadMessages } from './upload';

const zhCN = {
  ...commonMessages.zh,
  ...shellMessages.zh,
  ...enumMessages.zh,
  ...discoverMessages.zh,
  ...libraryMessages.zh,
  ...playlistMessages.zh,
  ...searchMessages.zh,
  ...songMessages.zh,
  ...uploadMessages.zh,
  ...mineMessages.zh,
  ...myMusicMessages.zh,
  ...runtimeMessages.zh,
};

const enUS = {
  ...commonMessages.en,
  ...shellMessages.en,
  ...enumMessages.en,
  ...discoverMessages.en,
  ...libraryMessages.en,
  ...playlistMessages.en,
  ...searchMessages.en,
  ...songMessages.en,
  ...uploadMessages.en,
  ...mineMessages.en,
  ...myMusicMessages.en,
  ...runtimeMessages.en,
};

/** 音乐中心应用词典 */
export const dictionary = {
  'zh-CN': zhCN,
  'en-US': enUS,
} satisfies Dictionary<typeof zhCN>;

/** 文案键 */
export type MessageKey = keyof typeof zhCN;
