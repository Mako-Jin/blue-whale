// 文案字典聚合：中文为键集合基线，英文必须覆盖全部键。
// 新增模块时 import 与 .zh/.en 展开都不能漏，否则运行期静默回落中文。

import type { Dictionary } from '@bluewhale/whale-common-i18n';

import { aclMessages } from './acl';
import { aiMessages } from './ai';
import { attachmentMessages } from './attachment';
import { commentMessages } from './comment';
import { commonMessages } from './common';
import { editorMessages } from './editor';
import { enumMessages } from './enum';
import { homeMessages } from './home';
import { infoMessages } from './info';
import { memberMessages } from './member';
import { recycleMessages } from './recycle';
import { runtimeMessages } from './runtime';
import { searchMessages, favoriteMessages } from './search';
import { shareMessages } from './share';
import { sharedMessages } from './shared';
import { shellMessages } from './shell';
import { spaceMessages } from './space';
import { templateMessages } from './template';
import { versionMessages } from './version';
import { workspaceMessages } from './workspace';

const zhCN = {
  ...commonMessages.zh,
  ...shellMessages.zh,
  ...enumMessages.zh,
  ...runtimeMessages.zh,
  ...spaceMessages.zh,
  ...workspaceMessages.zh,
  ...homeMessages.zh,
  ...searchMessages.zh,
  ...favoriteMessages.zh,
  ...templateMessages.zh,
  ...editorMessages.zh,
  ...infoMessages.zh,
  ...commentMessages.zh,
  ...versionMessages.zh,
  ...attachmentMessages.zh,
  ...memberMessages.zh,
  ...recycleMessages.zh,
  ...shareMessages.zh,
  ...sharedMessages.zh,
  ...aclMessages.zh,
  ...aiMessages.zh,
};

const enUS = {
  ...commonMessages.en,
  ...shellMessages.en,
  ...enumMessages.en,
  ...runtimeMessages.en,
  ...spaceMessages.en,
  ...workspaceMessages.en,
  ...homeMessages.en,
  ...searchMessages.en,
  ...favoriteMessages.en,
  ...templateMessages.en,
  ...editorMessages.en,
  ...infoMessages.en,
  ...commentMessages.en,
  ...versionMessages.en,
  ...attachmentMessages.en,
  ...memberMessages.en,
  ...recycleMessages.en,
  ...shareMessages.en,
  ...sharedMessages.en,
  ...aclMessages.en,
  ...aiMessages.en,
};

/** 文档应用词典 */
export const dictionary = {
  'zh-CN': zhCN,
  'en-US': enUS,
} satisfies Dictionary<typeof zhCN>;

/** 文案键 */
export type MessageKey = keyof typeof zhCN;
