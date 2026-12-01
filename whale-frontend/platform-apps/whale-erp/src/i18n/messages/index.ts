// 词典聚合：每个模块都必须展开进 zh / en，漏一个运行期就静默回落中文。

import { biMessages } from './bi';
import { basicMessages } from './basic';
import { commonMessages } from './common';
import { dictMessages } from './dict';
import { financeMessages } from './finance';
import { hrMessages } from './hr';
import { masterdataMessages } from './masterdata';
import { mfgMessages } from './mfg';
import { qcMessages } from './qc';
import { scmMessages } from './scm';
import { shellMessages } from './shell';

export const dictionary = {
  'zh-CN': {
    ...shellMessages.zh,
    ...commonMessages.zh,
    ...dictMessages.zh,
    ...basicMessages.zh,
    ...masterdataMessages.zh,
    ...financeMessages.zh,
    ...scmMessages.zh,
    ...mfgMessages.zh,
    ...hrMessages.zh,
    ...qcMessages.zh,
    ...biMessages.zh,
  },
  'en-US': {
    ...shellMessages.en,
    ...commonMessages.en,
    ...dictMessages.en,
    ...basicMessages.en,
    ...masterdataMessages.en,
    ...financeMessages.en,
    ...scmMessages.en,
    ...mfgMessages.en,
    ...hrMessages.en,
    ...qcMessages.en,
    ...biMessages.en,
  },
};

/** 词条键联合类型：页面里的 labelKey 用它，写错键编译期就报 */
export type MessageKey = keyof (typeof dictionary)['zh-CN'];
