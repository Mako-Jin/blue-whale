// AI 文档助手抽屉：快捷问题、提问框、引用与空态。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const aiMessages = defineMessages(
  {
    'ai.title': 'AI 文档助手',
    'ai.scopeHint':
      '基于已发布的公开文档知识库回答，结果可能引用其他文档；不会读取草稿或私有空间内容。',
    'ai.placeholder': '向 AI 提问《{title}》相关内容',
    'ai.questionPrefix': '关于文档《{title}》：{text}',
    'ai.quickSummary': '总结这篇文档',
    'ai.quickKeyPoints': '列出关键要点',
    'ai.quickRelation': '这篇文档和相关文档有什么联系？',
    'ai.ask': '提问',
    'ai.stop': '停止',
    'ai.thinking': '正在检索文档知识库并生成回答…',
    'ai.citations': '引用',
    'ai.empty': '输入问题或点击快捷问题开始',
  },
  {
    'ai.title': 'AI document assistant',
    'ai.scopeHint':
      'Answers come from the published public document knowledge base and may cite other documents; drafts and private spaces are never read.',
    'ai.placeholder': 'Ask AI about "{title}"',
    'ai.questionPrefix': 'About document "{title}": {text}',
    'ai.quickSummary': 'Summarize this document',
    'ai.quickKeyPoints': 'List the key points',
    'ai.quickRelation': 'How does this document relate to related ones?',
    'ai.ask': 'Ask',
    'ai.stop': 'Stop',
    'ai.thinking': 'Searching the document knowledge base and drafting an answer…',
    'ai.citations': 'Citations',
    'ai.empty': 'Type a question or pick a quick prompt to start',
  },
);
