// 词典聚合：每个模块都必须展开进 zh / en，漏一个运行期就静默回落中文。

import { boardMessages } from './board';
import { collectMessages } from './collect';
import { commonMessages } from './common';
import { dashboardMessages } from './dashboard';
import { dispatchMessages } from './dispatch';
import { equipmentMessages } from './equipment';
import { executionMessages } from './execution';
import { masterDataMessages } from './masterData';
import { qualityMessages } from './quality';
import { schedulingMessages } from './scheduling';
import { shellMessages } from './shell';
import { statusMessages } from './status';
import { traceMessages } from './trace';
import { workOrderMessages } from './workOrder';
import { workforceMessages } from './workforce';

export const dictionary = {
  'zh-CN': {
    ...shellMessages.zh,
    ...commonMessages.zh,
    ...collectMessages.zh,
    ...dashboardMessages.zh,
    ...boardMessages.zh,
    ...dispatchMessages.zh,
    ...equipmentMessages.zh,
    ...schedulingMessages.zh,
    ...executionMessages.zh,
    ...masterDataMessages.zh,
    ...qualityMessages.zh,
    ...statusMessages.zh,
    ...traceMessages.zh,
    ...workOrderMessages.zh,
    ...workforceMessages.zh,
  },
  'en-US': {
    ...shellMessages.en,
    ...commonMessages.en,
    ...collectMessages.en,
    ...dashboardMessages.en,
    ...boardMessages.en,
    ...dispatchMessages.en,
    ...equipmentMessages.en,
    ...schedulingMessages.en,
    ...executionMessages.en,
    ...masterDataMessages.en,
    ...qualityMessages.en,
    ...statusMessages.en,
    ...traceMessages.en,
    ...workOrderMessages.en,
    ...workforceMessages.en,
  },
};

/** 词条键联合类型：页面里的 labelKey 用它，写错键编译期就报 */
export type MessageKey = keyof (typeof dictionary)['zh-CN'];
