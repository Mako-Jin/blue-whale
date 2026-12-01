// 词典聚合：每个模块都必须展开进 zh / en，漏一个运行期就静默回落中文。

import { analyticsMessages } from './analytics';
import { certMessages } from './cert';
import { commonMessages } from './common';
import { courseMessages } from './course';
import { creditMessages } from './credit';
import { enumMessages } from './enum';
import { examMessages } from './exam';
import { gradeMessages } from './grade';
import { integrationMessages } from './integration';
import { myLearningMessages } from './myLearning';
import { paperMessages } from './paper';
import { questionMessages } from './question';
import { shellMessages } from './shell';
import { trainingMessages } from './training';

export const dictionary = {
  'zh-CN': {
    ...shellMessages.zh,
    ...commonMessages.zh,
    ...enumMessages.zh,
    ...courseMessages.zh,
    ...questionMessages.zh,
    ...paperMessages.zh,
    ...examMessages.zh,
    ...gradeMessages.zh,
    ...certMessages.zh,
    ...creditMessages.zh,
    ...trainingMessages.zh,
    ...analyticsMessages.zh,
    ...integrationMessages.zh,
    ...myLearningMessages.zh,
  },
  'en-US': {
    ...shellMessages.en,
    ...commonMessages.en,
    ...enumMessages.en,
    ...courseMessages.en,
    ...questionMessages.en,
    ...paperMessages.en,
    ...examMessages.en,
    ...gradeMessages.en,
    ...certMessages.en,
    ...creditMessages.en,
    ...trainingMessages.en,
    ...analyticsMessages.en,
    ...integrationMessages.en,
    ...myLearningMessages.en,
  },
};

/** 词条键联合类型：页面里的 labelKey 用它，写错键编译期就报 */
export type MessageKey = keyof (typeof dictionary)['zh-CN'];
