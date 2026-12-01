// 门户内嵌的 AI 助手页：助手选择、会话提示、对话气泡与输入条。

import { defineMessages } from '@bluewhale/whale-common-i18n';

/** 内嵌助手页文案 */
export const assistantMessages = defineMessages(
  {
    'assistant.pick': '选择助手',
    'assistant.session.created': '会话已建立',
    'assistant.session.auto': '发送首条消息时自动建会话',
    'assistant.empty': '向 AI 助手提问，答案会流式返回',
    'assistant.role.me': '我',
    'assistant.role.assistant': '助手',
    'assistant.input.placeholder': '输入问题（Enter 发送）',
    'assistant.msg.listFailed': '助手清单加载失败（whale-assistant 未就绪或无权限）',
    'assistant.msg.noAssistant': '暂无已发布助手',
    'assistant.msg.askFailed': '问答失败',
    'assistant.msg.askFailedRetry': '问答失败，请稍后重试',
    'assistant.msg.streamHttp': '流式问答失败：HTTP {status}',
  },
  {
    'assistant.pick': 'Select assistant',
    'assistant.session.created': 'Session ready',
    'assistant.session.auto': 'A session is created with your first message',
    'assistant.empty': 'Ask the AI assistant — answers stream back',
    'assistant.role.me': 'Me',
    'assistant.role.assistant': 'Assistant',
    'assistant.input.placeholder': 'Type a question (Enter to send)',
    'assistant.msg.listFailed':
      'Failed to load assistants (whale-assistant unavailable or no permission)',
    'assistant.msg.noAssistant': 'No published assistants',
    'assistant.msg.askFailed': 'Request failed',
    'assistant.msg.askFailedRetry': 'Request failed, please retry later',
    'assistant.msg.streamHttp': 'Streaming request failed: HTTP {status}',
  },
);
