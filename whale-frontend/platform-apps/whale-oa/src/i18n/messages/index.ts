// 词典聚合：每个模块都必须展开进 zh / en，漏一个运行期就静默回落中文。

import { adminMessages } from './admin';
import { approvalMessages } from './approval';
import { attendanceMessages } from './attendance';
import { collabMessages } from './collab';
import { commonMessages } from './common';
import { dictMessages } from './dict';
import { documentMessages } from './document';
import { expenseMessages } from './expense';
import { hrMessages } from './hr';
import { leaveMessages } from './leave';
import { miscMessages } from './misc';
import { shellMessages } from './shell';

export const dictionary = {
  'zh-CN': {
    ...shellMessages.zh,
    ...commonMessages.zh,
    ...dictMessages.zh,
    ...leaveMessages.zh,
    ...approvalMessages.zh,
    ...hrMessages.zh,
    ...attendanceMessages.zh,
    ...expenseMessages.zh,
    ...adminMessages.zh,
    ...documentMessages.zh,
    ...collabMessages.zh,
    ...miscMessages.zh,
  },
  'en-US': {
    ...shellMessages.en,
    ...commonMessages.en,
    ...dictMessages.en,
    ...leaveMessages.en,
    ...approvalMessages.en,
    ...hrMessages.en,
    ...attendanceMessages.en,
    ...expenseMessages.en,
    ...adminMessages.en,
    ...documentMessages.en,
    ...collabMessages.en,
    ...miscMessages.en,
  },
};

/** 词条键联合类型：页面里的 labelKey 用它，写错键编译期就报 */
export type MessageKey = keyof (typeof dictionary)['zh-CN'];
