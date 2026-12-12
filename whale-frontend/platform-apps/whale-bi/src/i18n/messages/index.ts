// 词典聚合：每个模块都必须展开进 zh / en，漏一个运行期就静默回落中文。

import { chartMessages } from './chart';
import { commonMessages } from './common';
import { dashboardMessages } from './dashboard';
import { datasetMessages } from './dataset';
import { datasourceMessages } from './datasource';
import { editorMessages } from './editor';
import { embedMessages } from './embed';
import { exportMessages } from './export';
import { extractMessages } from './extract';
import { folderMessages } from './folder';
import { openappMessages } from './openapp';
import { preaggMessages } from './preagg';
import { querylogMessages } from './querylog';
import { shareMessages } from './share';
import { shellMessages } from './shell';
import { subscriptionMessages } from './subscription';
import { themeMessages } from './theme';
import { viewerMessages } from './viewer';

export const dictionary = {
  'zh-CN': {
    ...shellMessages.zh,
    ...commonMessages.zh,
    ...datasourceMessages.zh,
    ...datasetMessages.zh,
    ...chartMessages.zh,
    ...dashboardMessages.zh,
    ...editorMessages.zh,
    ...viewerMessages.zh,
    ...shareMessages.zh,
    ...openappMessages.zh,
    ...themeMessages.zh,
    ...folderMessages.zh,
    ...querylogMessages.zh,
    ...extractMessages.zh,
    ...preaggMessages.zh,
    ...subscriptionMessages.zh,
    ...exportMessages.zh,
    ...embedMessages.zh,
  },
  'en-US': {
    ...shellMessages.en,
    ...commonMessages.en,
    ...datasourceMessages.en,
    ...datasetMessages.en,
    ...chartMessages.en,
    ...dashboardMessages.en,
    ...editorMessages.en,
    ...viewerMessages.en,
    ...shareMessages.en,
    ...openappMessages.en,
    ...themeMessages.en,
    ...folderMessages.en,
    ...querylogMessages.en,
    ...extractMessages.en,
    ...preaggMessages.en,
    ...subscriptionMessages.en,
    ...exportMessages.en,
    ...embedMessages.en,
  },
};

/** 词条键联合类型：页面里的 labelKey 用它，写错键编译期就报 */
export type MessageKey = keyof (typeof dictionary)['zh-CN'];

/** 翻译函数签名：给「接 t 当参数的纯函数」用（表单元数据、列标题构造器） */
export type Translate = (key: MessageKey, vars?: Record<string, string | number>) => string;
