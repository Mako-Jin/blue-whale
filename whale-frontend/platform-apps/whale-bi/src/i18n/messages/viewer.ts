// 鲸眼 BI 词条：大屏查看（7 条）。
// 键以模块名为命名空间；带 {占位符} 的是模板词条，参数由调用方在渲染期传入。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const viewerMessages = defineMessages(
  {
    'viewer.back': '返回',
    'viewer.refresh': '刷新',
    'viewer.loadFailed': '大屏加载失败',
    'viewer.noData': '该组件暂未取到数据',
    'viewer.componentFailed': '组件加载失败',
    'viewer.version': 'v{version}',
    'viewer.componentFailedReason': '组件加载失败：{reason}',
  },
  {
    'viewer.back': 'Back',
    'viewer.refresh': 'Refresh',
    'viewer.loadFailed': 'Failed to load dashboard',
    'viewer.noData': 'No data for this component yet',
    'viewer.componentFailed': 'Component failed to load',
    'viewer.version': 'v{version}',
    'viewer.componentFailedReason': 'Component failed to load: {reason}',
  },
);
