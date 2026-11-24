// 机器人工具轨迹：折叠面板、耗时、工具步骤、引用与失败提示。

import { defineMessages } from '@bluewhale/whale-common-i18n';

/** 工具轨迹文案 */
export const traceMessages = defineMessages(
  {
    'trace.title': '工具轨迹',
    'trace.copy.success': '路径已复制',
    'trace.copy.error': '复制路径失败',
    'trace.copy.unsupported': '当前浏览器不支持自动复制',
    'trace.load.failed': '轨迹加载失败',
    'trace.duration': '耗时 {ms} ms',
    'trace.tools': '工具调用（{count}）',
    'trace.step': '第 {step} 步',
    'trace.tools.none': '本次未调用工具',
    'trace.citations': '引用（{count}）',
    'trace.citations.none': '无引用',
    'trace.noRunId': '缺少运行记录ID',
  },
  {
    'trace.title': 'Tool trace',
    'trace.copy.success': 'Path copied',
    'trace.copy.error': 'Failed to copy path',
    'trace.copy.unsupported': 'This browser does not support automatic copy',
    'trace.load.failed': 'Failed to load trace',
    'trace.duration': 'Duration {ms} ms',
    'trace.tools': 'Tool calls ({count})',
    'trace.step': 'Step {step}',
    'trace.tools.none': 'No tools called in this run',
    'trace.citations': 'Citations ({count})',
    'trace.citations.none': 'No citations',
    'trace.noRunId': 'Missing run record ID',
  },
);
