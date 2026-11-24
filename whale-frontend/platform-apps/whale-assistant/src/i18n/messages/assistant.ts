// 会话工作台的文案：侧栏、对话窗、输入条、以及各类操作提示。
//
// 提示（toast）也进词典而不是留在代码里拼中文：这些提示是用户失败时唯一看到的信息，
// 英文界面里蹦出一句中文的「创建会话失败」，比按钮没翻译更让人不知所措。

import { defineMessages } from '@bluewhale/whale-common-i18n';

/** 会话工作台文案 */
export const assistantMessages = defineMessages(
  {
    'assistant.title': 'AI 助手',
    'assistant.pick': '选择助手',
    'assistant.pick.empty': '暂无已发布助手',
    'assistant.session.new': '新会话',
    'assistant.session.empty': '暂无会话',
    'assistant.session.deleteConfirm': '删除该会话？',
    'assistant.fallbackName': '助手',
    'assistant.main.none': '选择或新建会话',
    'assistant.main.hint': '向助手提问，回答将附带 [S1] 形式的证据引用。',
    'assistant.input.placeholder': '输入问题，Enter 发送',
    'assistant.input.disabled': '请先在左侧选择或新建会话',
    'assistant.msg.noAnswer': '（无回答）',
    'assistant.msg.answerFailed': '（失败：{error}）',
    'assistant.msg.historyFailed': '历史消息加载失败：{error}',
    'assistant.msg.pickFirst': '请先选择助手',
    'assistant.msg.createFailed': '创建会话失败：{error}',
    'assistant.msg.deleteFailed': '删除会话失败：{error}',
    'assistant.msg.streamFailed': '流式问答失败：{error}',
    'assistant.msg.askFailed': '问答失败',
    'assistant.msg.streamHttp': '流式问答失败：HTTP {status}',
  },
  {
    'assistant.title': 'AI Assistant',
    'assistant.pick': 'Select assistant',
    'assistant.pick.empty': 'No published assistants',
    'assistant.session.new': 'New session',
    'assistant.session.empty': 'No sessions yet',
    'assistant.session.deleteConfirm': 'Delete this session?',
    'assistant.fallbackName': 'Assistant',
    'assistant.main.none': 'Select or create a session',
    'assistant.main.hint': 'Ask the assistant — answers include evidence citations such as [S1].',
    'assistant.input.placeholder': 'Type a question, press Enter to send',
    'assistant.input.disabled': 'Select or create a session on the left first',
    'assistant.msg.noAnswer': '(no answer)',
    'assistant.msg.answerFailed': '(failed: {error})',
    'assistant.msg.historyFailed': 'Failed to load message history: {error}',
    'assistant.msg.pickFirst': 'Select an assistant first',
    'assistant.msg.createFailed': 'Failed to create session: {error}',
    'assistant.msg.deleteFailed': 'Failed to delete session: {error}',
    'assistant.msg.streamFailed': 'Streaming request failed: {error}',
    'assistant.msg.askFailed': 'Request failed',
    'assistant.msg.streamHttp': 'Streaming request failed: HTTP {status}',
  },
);
