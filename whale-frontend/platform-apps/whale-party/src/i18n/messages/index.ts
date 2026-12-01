// 词典聚合：每个模块都必须展开进 zh / en，漏一个运行期就静默回落中文。

import { activityMessages } from './activity';
import { branchMessages } from './branch';
import { commonMessages } from './common';
import { contentMessages } from './content';
import { dashboardMessages } from './dashboard';
import { enumMessages } from './enum';
import { feeMessages } from './fee';
import { homeMessages } from './home';
import { memberMessages } from './member';
import { noticeMessages } from './notice';
import { portalMessages } from './portal';
import { proposalMessages } from './proposal';
import { reliefMessages } from './relief';
import { shellMessages } from './shell';
import { unionActivityMessages } from './unionActivity';
import { unionMemberMessages } from './unionMember';
import { welfareMessages } from './welfare';

export const dictionary = {
  'zh-CN': {
    ...shellMessages.zh,
    ...commonMessages.zh,
    ...enumMessages.zh,
    ...homeMessages.zh,
    ...branchMessages.zh,
    ...memberMessages.zh,
    ...activityMessages.zh,
    ...feeMessages.zh,
    ...dashboardMessages.zh,
    ...noticeMessages.zh,
    ...contentMessages.zh,
    ...portalMessages.zh,
    ...unionMemberMessages.zh,
    ...reliefMessages.zh,
    ...welfareMessages.zh,
    ...unionActivityMessages.zh,
    ...proposalMessages.zh,
  },
  'en-US': {
    ...shellMessages.en,
    ...commonMessages.en,
    ...enumMessages.en,
    ...homeMessages.en,
    ...branchMessages.en,
    ...memberMessages.en,
    ...activityMessages.en,
    ...feeMessages.en,
    ...dashboardMessages.en,
    ...noticeMessages.en,
    ...contentMessages.en,
    ...portalMessages.en,
    ...unionMemberMessages.en,
    ...reliefMessages.en,
    ...welfareMessages.en,
    ...unionActivityMessages.en,
    ...proposalMessages.en,
  },
};

/** 词条键联合类型：页面里的 labelKey 用它，写错键编译期就报 */
export type MessageKey = keyof (typeof dictionary)['zh-CN'];
