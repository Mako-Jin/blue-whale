// 词典聚合：每个模块都必须展开进 zh / en，漏一个运行期就静默回落中文。

import { bomMessages } from './bom';
import { changeMessages } from './change';
import { collabMessages } from './collab';
import { commonMessages } from './common';
import { documentMessages } from './document';
import { integrationMessages } from './integration';
import { partMessages } from './part';
import { processMessages } from './process';
import { productMessages } from './product';
import { shellMessages } from './shell';

export const dictionary = {
  'zh-CN': {
    ...shellMessages.zh,
    ...commonMessages.zh,
    ...bomMessages.zh,
    ...changeMessages.zh,
    ...collabMessages.zh,
    ...documentMessages.zh,
    ...integrationMessages.zh,
    ...productMessages.zh,
    ...partMessages.zh,
    ...processMessages.zh,
  },
  'en-US': {
    ...shellMessages.en,
    ...commonMessages.en,
    ...bomMessages.en,
    ...changeMessages.en,
    ...collabMessages.en,
    ...documentMessages.en,
    ...integrationMessages.en,
    ...productMessages.en,
    ...partMessages.en,
    ...processMessages.en,
  },
};

/** 词条键联合类型：页面里的 labelKey 用它，写错键编译期就报 */
export type MessageKey = keyof (typeof dictionary)['zh-CN'];
