// 词典聚合：每个模块都必须展开进 zh / en，漏一个运行期就静默回落中文。

import { commonMessages } from './common';
import { documentMessages } from './document';
import { partMessages } from './part';
import { productMessages } from './product';
import { shellMessages } from './shell';

export const dictionary = {
  'zh-CN': {
    ...shellMessages.zh,
    ...commonMessages.zh,
    ...documentMessages.zh,
    ...productMessages.zh,
    ...partMessages.zh,
  },
  'en-US': {
    ...shellMessages.en,
    ...commonMessages.en,
    ...documentMessages.en,
    ...productMessages.en,
    ...partMessages.en,
  },
};

/** 词条键联合类型：页面里的 labelKey 用它，写错键编译期就报 */
export type MessageKey = keyof typeof dictionary['zh-CN'];
