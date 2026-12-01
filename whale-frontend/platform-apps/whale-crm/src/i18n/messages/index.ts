// 词典聚合：每个模块都必须展开进 zh / en，漏一个运行期就静默回落中文。

import { actionPlanMessages } from './actionPlan';
import { analyticsMessages } from './analytics';
import { arMessages } from './ar';
import { collectionMessages } from './collection';
import { commonMessages } from './common';
import { contractMessages } from './contract';
import { customerMessages } from './customer';
import { customerDetailMessages } from './customerDetail';
import { customerToolsMessages } from './customerTools';
import { dictMessages } from './dict';
import { forecastMessages } from './forecast';
import { invoiceMessages } from './invoice';
import { kbMessages } from './kb';
import { leadMessages } from './lead';
import { marketingMessages } from './marketing';
import { opportunityMessages } from './opportunity';
import { orderMessages } from './order';
import { poolMessages } from './pool';
import { quoteMessages } from './quote';
import { returnMessages } from './return';
import { satisfactionMessages } from './satisfaction';
import { serviceSlaMessages } from './serviceSla';
import { shellMessages } from './shell';
import { ticketMessages } from './ticket';

export const dictionary = {
  'zh-CN': {
    ...shellMessages.zh,
    ...commonMessages.zh,
    ...dictMessages.zh,
    ...customerMessages.zh,
    ...customerDetailMessages.zh,
    ...customerToolsMessages.zh,
    ...poolMessages.zh,
    ...leadMessages.zh,
    ...opportunityMessages.zh,
    ...quoteMessages.zh,
    ...forecastMessages.zh,
    ...contractMessages.zh,
    ...collectionMessages.zh,
    ...orderMessages.zh,
    ...invoiceMessages.zh,
    ...arMessages.zh,
    ...ticketMessages.zh,
    ...serviceSlaMessages.zh,
    ...kbMessages.zh,
    ...satisfactionMessages.zh,
    ...returnMessages.zh,
    ...marketingMessages.zh,
    ...analyticsMessages.zh,
    ...actionPlanMessages.zh,
  },
  'en-US': {
    ...shellMessages.en,
    ...commonMessages.en,
    ...dictMessages.en,
    ...customerMessages.en,
    ...customerDetailMessages.en,
    ...customerToolsMessages.en,
    ...poolMessages.en,
    ...leadMessages.en,
    ...opportunityMessages.en,
    ...quoteMessages.en,
    ...forecastMessages.en,
    ...contractMessages.en,
    ...collectionMessages.en,
    ...orderMessages.en,
    ...invoiceMessages.en,
    ...arMessages.en,
    ...ticketMessages.en,
    ...serviceSlaMessages.en,
    ...kbMessages.en,
    ...satisfactionMessages.en,
    ...returnMessages.en,
    ...marketingMessages.en,
    ...analyticsMessages.en,
    ...actionPlanMessages.en,
  },
};

/** 词条键联合类型：页面里的 labelKey 用它，写错键编译期就报 */
export type MessageKey = keyof (typeof dictionary)['zh-CN'];
