// IM 业务 API 层（与 whale-service-im 后端 VO/DTO 字段一一对应）
//
// 主键类字段后端统一输出字符串，前端不做数字转换，避免精度丢失。

import { del, get, post } from './client';

/** 会话类型：单聊 / 群聊 / 机器人 */
export type ConversationType = 'SINGLE' | 'GROUP' | 'BOT';

/** 发送者类型 */
export type SenderType = 'USER' | 'BOT' | 'SYSTEM';

/** 消息内容类型 */
export type MessageContentType =
  | 'TEXT'
  | 'MARKDOWN'
  | 'IMAGE'
  | 'FILE'
  | 'CARD'
  | 'AUDIO'
  | 'VIDEO'
  | 'LOCATION'
  | 'MERGE'
  | 'SYSTEM_TIP';

/** 成员角色 */
export type MemberRole = 'OWNER' | 'ADMIN' | 'MEMBER';

export interface MessageVO {
  id: string;
  conversationId: string;
  seq: number;
  senderId: string;
  senderType: SenderType;
  contentType: MessageContentType;
  content: string;
  clientMsgId: string;
  replyTo?: string | null;
  status: number;
  createTime: string;
}

export interface ConversationVO {
  id: string;
  type: ConversationType;
  title: string;
  ownerId: string;
  lastSeq: number;
  unread: number;
  lastActiveAt: string;
  lastMessage?: MessageVO | null;
}

export interface MemberVO {
  userId: string;
  memberType: 'USER' | 'BOT';
  role: MemberRole;
  lastReadSeq: number;
  muteUntil?: string | null;
  joinTime: string;
}

export interface MessagePageVO {
  records: MessageVO[];
  hasMore: boolean;
}

export interface WsTicketVO {
  ticket: string;
  expiresIn: number;
}

/** 确认卡片 content（CARD 消息的 JSON） */
export interface ConfirmationCardData {
  type: 'platform_op';
  confirmationId: string;
  operation: string;
  summary: string;
  permission: string;
  expiresAt: string;
  runId?: string;
}

/** 附件消息 content（IMAGE / FILE 的 JSON；字段与后端 AttachmentPayloadValidator 对齐） */
export interface AttachmentData {
  fileId: number | string;
  fileName?: string;
  fileSize?: number;
  contentType?: string;
  width?: number;
  height?: number;
  /** 兼容早期落库的旧字段 */
  name?: string;
  /** 兼容早期落库的旧字段 */
  size?: number;
}

/** 音视频消息 content（AUDIO / VIDEO 的 JSON） */
export interface MediaData {
  fileId: number | string;
  fileName?: string;
  contentType?: string;
  fileSize?: number;
  /** 时长（秒，可带小数） */
  duration?: number;
}

/** 位置消息 content（LOCATION 的 JSON） */
export interface LocationData {
  latitude: number;
  longitude: number;
  name?: string;
  address?: string;
}

/** 合并转发消息 content（MERGE 的 JSON） */
export interface MergeData {
  title: string;
  /** 被合并消息ID，后端统一以字符串存储 */
  messageIds: string[];
}

/** 系统提示消息 content（SYSTEM_TIP，仅服务端/机器人写入） */
export interface SystemTipData {
  action: string;
  params?: Record<string, unknown>;
}

/** 工具调用轨迹（后端原样透传，字段按实际返回兜底展示） */
export interface ToolTraceItem {
  step?: number;
  name?: string;
  arguments?: string;
  success?: boolean;
  [key: string]: unknown;
}

/** 引用条目 */
export interface CitationItem {
  sourceId?: string;
  kind?: string;
  path?: string;
  title?: string;
  [key: string]: unknown;
}

export interface AgentRunDetail {
  runId: string;
  conversationId: string;
  status: string;
  requestMessageId?: string | null;
  responseMessageId?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
  durationMs?: number | null;
  tools: ToolTraceItem[];
  citations: CitationItem[];
  confirmation?: ConfirmationCardData | null;
}

/** 运行记录分页条目（GET /im/v1/agent-runs） */
export interface AgentRunItem {
  runId: string;
  conversationId: string;
  status: string;
  requestMessageId?: string | null;
  responseMessageId?: string | null;
  /** 触发消息内容摘要 */
  question?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
  durationMs?: number | null;
}

/** 运行记录分页视图 */
export interface AgentRunPageVO {
  records: AgentRunItem[];
  total: number;
  page: number;
  size: number;
  hasMore: boolean;
}

export interface CreateConversationPayload {
  type: 'SINGLE' | 'GROUP';
  title?: string;
  memberIds: number[];
}

export interface SendMessagePayload {
  clientMsgId: string;
  contentType: MessageContentType;
  content: string;
  replyTo?: number;
}

export const imApi = {
  listConversations: () => get<ConversationVO[]>('/im/v1/conversations'),
  createConversation: (payload: CreateConversationPayload) =>
    post<ConversationVO>('/im/v1/conversations', payload),
  openBotConversation: (botId?: string) =>
    post<ConversationVO>(
      botId ? `/im/v1/conversations/bot/${encodeURIComponent(botId)}` : '/im/v1/conversations/bot',
    ),
  listMessages: (id: string, query: { beforeSeq?: number; afterSeq?: number; limit?: number }) =>
    get<MessagePageVO>(`/im/v1/conversations/${id}/messages`, query),
  sendMessage: (id: string, payload: SendMessagePayload) =>
    post<MessageVO>(`/im/v1/conversations/${id}/messages`, payload),
  markRead: (id: string, seq: number) => post<void>(`/im/v1/conversations/${id}/read`, { seq }),
  recall: (id: string, messageId: string) =>
    post<void>(`/im/v1/conversations/${id}/messages/${messageId}/recall`),
  listMembers: (id: string) => get<MemberVO[]>(`/im/v1/conversations/${id}/members`),
  addMembers: (id: string, memberIds: string[]) =>
    post<MemberVO[]>(`/im/v1/conversations/${id}/members`, { memberIds: memberIds.map(Number) }),
  removeMember: (id: string, userId: string) =>
    del<void>(`/im/v1/conversations/${id}/members/${userId}`),
  quit: (id: string) => post<void>(`/im/v1/conversations/${id}/quit`),
  wsTicket: () => post<WsTicketVO>('/im/v1/ws-ticket'),
  getRun: (id: string) => get<AgentRunDetail>(`/im/v1/agent-runs/${id}`),
  /** 会话内运行记录分页（会话成员可见） */
  listAgentRuns: (query: {
    conversationId: string;
    status?: string;
    page?: number;
    size?: number;
  }) => get<AgentRunPageVO>('/im/v1/agent-runs', query),
  /** 跨会话待确认运行记录（需要 sys:im:admin） */
  pendingAgentRuns: (query: { page?: number; size?: number } = {}) =>
    get<AgentRunPageVO>('/im/v1/agent-runs/pending', query),
  /** 按机器人回复消息ID定位运行记录（历史消息轨迹入口） */
  getRunByMessage: (messageId: string) =>
    get<{ runId: string }>(`/im/v1/agent-runs/by-message/${messageId}`),
  submitFeedback: (id: string, rating: 'UP' | 'DOWN') =>
    post<void>(`/im/v1/agent-runs/${id}/feedback`, { rating }),
  confirmRun: (id: string, approved: boolean) =>
    post<Record<string, unknown>>(`/im/v1/agent-runs/${id}/confirm`, { approved }),
};
