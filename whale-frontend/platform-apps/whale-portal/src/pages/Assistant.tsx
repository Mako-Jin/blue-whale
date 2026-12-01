// AI 助手内嵌对话页（门户演示入口）
// 选择已发布助手 → embed 来源建会话 → SSE 流式问答（delta 增量渲染，done 收尾）。
// 会话保存在组件状态内；切换助手自动开新会话。

import { useCallback, useEffect, useRef, useState } from 'react';
import { App, Button, Empty, Input, Select, Space, Tag, Typography } from 'antd';
import {
  createEmbedSession,
  listPublishedAssistants,
  postStream,
  type AssistantDef,
} from '../api/assistant';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';

interface ChatItem {
  role: 'user' | 'assistant';
  content: string;
}

export default function Assistant() {
  const { message } = App.useApp();
  const { t } = useI18n();
  const [assistants, setAssistants] = useState<AssistantDef[]>([]);
  const [assistantId, setAssistantId] = useState<string | undefined>(undefined);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [items, setItems] = useState<ChatItem[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listPublishedAssistants()
      .then((list) => {
        setAssistants(list);
        if (list.length > 0) {
          setAssistantId((current) => current ?? list[0].id);
        }
      })
      .catch(() => message.error(tt('assistant.msg.listFailed')));
  }, [message]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [items]);

  /** 切换助手：重置会话与消息 */
  const handleAssistantChange = (value: string) => {
    setAssistantId(value);
    setSessionId(null);
    setItems([]);
  };

  const send = useCallback(async () => {
    const question = input.trim();
    if (!question || streaming) {
      return;
    }
    if (!assistantId) {
      message.warning(tt('assistant.msg.noAssistant'));
      return;
    }
    setInput('');
    setItems((prev) => [...prev, { role: 'user', content: question }]);
    setStreaming(true);
    try {
      let currentSessionId = sessionId;
      if (!currentSessionId) {
        const session = await createEmbedSession(assistantId);
        currentSessionId = session.id;
        setSessionId(session.id);
      }
      setItems((prev) => [...prev, { role: 'assistant', content: '' }]);
      let closed = false;
      await postStream(
        `/assistant/v1/sessions/${currentSessionId}/stream`,
        { question },
        (event, data) => {
          if (event === 'delta') {
            try {
              const text = (JSON.parse(data) as { text?: string }).text ?? '';
              setItems((prev) => {
                const next = [...prev];
                const last = next[next.length - 1];
                if (last?.role === 'assistant') {
                  next[next.length - 1] = { ...last, content: last.content + text };
                }
                return next;
              });
            } catch {
              // 忽略无法解析的 delta 帧
            }
          } else if (event === 'error') {
            closed = true;
            try {
              const text =
                (JSON.parse(data) as { message?: string }).message ?? tt('assistant.msg.askFailed');
              message.error(text);
            } catch {
              message.error(tt('assistant.msg.askFailed'));
            }
          }
        },
      );
      if (!closed) {
        // done 帧（引用、token 等元信息在门户演示中暂不展示）
      }
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('assistant.msg.askFailedRetry'));
    } finally {
      setStreaming(false);
    }
  }, [assistantId, input, message, sessionId, streaming]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 140px)' }}>
      <Space style={{ marginBottom: 12 }} wrap>
        <Select
          style={{ width: 240 }}
          placeholder={t('assistant.pick')}
          value={assistantId}
          onChange={handleAssistantChange}
          options={assistants.map((item) => ({ value: item.id, label: item.name ?? item.code }))}
          notFoundContent={
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={t('assistant.msg.noAssistant')}
            />
          }
        />
        {sessionId ? (
          <Tag color="green">{t('assistant.session.created')}</Tag>
        ) : (
          <Tag>{t('assistant.session.auto')}</Tag>
        )}
      </Space>

      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '8px 4px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        {items.length === 0 && (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('assistant.empty')} />
        )}
        {items.map((item, index) => (
          <div
            key={index}
            style={{
              alignSelf: item.role === 'user' ? 'flex-end' : 'flex-start',
              maxWidth: '78%',
              background: item.role === 'user' ? '#e6f4ff' : '#f5f5f5',
              borderRadius: 8,
              padding: '8px 12px',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            <Typography.Text style={{ fontSize: 13, color: '#999' }}>
              {item.role === 'user' ? t('assistant.role.me') : t('assistant.role.assistant')}
            </Typography.Text>
            <div>{item.content || (streaming ? '…' : '')}</div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <Space.Compact style={{ width: '100%', marginTop: 12 }}>
        <Input
          placeholder={t('assistant.input.placeholder')}
          value={input}
          disabled={streaming || !assistantId}
          onChange={(event) => setInput(event.target.value)}
          onPressEnter={() => void send()}
          maxLength={2000}
        />
        <Button
          type="primary"
          loading={streaming}
          disabled={!assistantId}
          onClick={() => void send()}
        >
          {t('common.send')}
        </Button>
      </Space.Compact>
    </div>
  );
}
