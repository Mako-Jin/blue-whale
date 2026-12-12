// IM 数据状态机单测：会话切换竞态、重连补拉多页

import { App } from 'antd';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { imApi } from '../api/im';
import type { ConversationVO, MessageVO } from '../api/im';
import { useImData } from './useImData';

vi.mock('../api/im', () => ({
  imApi: {
    listConversations: vi.fn(),
    listMessages: vi.fn(),
    listMembers: vi.fn(),
    markRead: vi.fn(),
    sendMessage: vi.fn(),
    recall: vi.fn(),
    addMembers: vi.fn(),
    removeMember: vi.fn(),
    quit: vi.fn(),
    createConversation: vi.fn(),
    openBotConversation: vi.fn(),
    getRunByMessage: vi.fn(),
  },
}));

vi.mock('../api/token', () => ({
  getCurrentUserId: () => '10',
}));

const listMessages = vi.mocked(imApi.listMessages);
const listMembers = vi.mocked(imApi.listMembers);
const listConversations = vi.mocked(imApi.listConversations);
const markRead = vi.mocked(imApi.markRead);

/** antd App 提供 message 实例（useImData 依赖 App.useApp） */
function wrapper({ children }: { children: ReactNode }) {
  return <App>{children}</App>;
}

function conversation(id: string, lastSeq: number): ConversationVO {
  return {
    id,
    type: 'SINGLE',
    lastSeq,
    unread: 0,
  } as ConversationVO;
}

function message(id: string, conversationId: string, seq: number): MessageVO {
  return {
    id,
    conversationId,
    seq,
    senderId: '99',
    senderType: 'USER',
    contentType: 'TEXT',
    content: `m-${id}`,
    status: 1,
    createTime: '2026-12-07T10:00:00',
  } as MessageVO;
}

/** 可手动 resolve 的 Promise，用来控制请求返回顺序 */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe('useImData', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listConversations.mockResolvedValue([conversation('A', 1), conversation('B', 1)]);
    listMembers.mockResolvedValue([]);
    markRead.mockResolvedValue(undefined as never);
  });

  it('切换会话后，慢返回的旧会话消息不再覆盖当前会话', async () => {
    const slowA = deferred<{ records: MessageVO[]; hasMore: boolean }>();
    listMessages.mockImplementation((id) =>
      id === 'A'
        ? (slowA.promise as never)
        : Promise.resolve({ records: [message('b1', 'B', 1)], hasMore: false } as never),
    );

    const { result } = renderHook(() => useImData(), { wrapper });

    act(() => {
      void result.current.openConversation('A');
    });
    await act(async () => {
      await result.current.openConversation('B');
    });
    await waitFor(() => expect(result.current.messages).toHaveLength(1));
    expect(result.current.messages[0].id).toBe('b1');

    /* A 的响应晚到：必须被丢弃，否则「点开 B 却看到 A 的消息」 */
    await act(async () => {
      slowA.resolve({ records: [message('a1', 'A', 1), message('a2', 'A', 2)], hasMore: false });
      await Promise.resolve();
    });

    expect(result.current.activeId).toBe('B');
    expect(result.current.messages.map((item) => item.id)).toEqual(['b1']);
  });

  it('重连补拉按 hasMore 连续翻页，不受单页 100 条限制', async () => {
    listMessages.mockImplementation(async (_id, params) => {
      if (params && 'afterSeq' in params && params.afterSeq !== undefined) {
        return (
          params.afterSeq === 0
            ? { records: [message('m1', 'A', 1), message('m2', 'A', 2)], hasMore: true }
            : { records: [message('m3', 'A', 3)], hasMore: false }
        ) as never;
      }
      return { records: [], hasMore: false } as never;
    });

    const { result } = renderHook(() => useImData(), { wrapper });

    await act(async () => {
      await result.current.openConversation('A');
    });
    await act(async () => {
      await result.current.refreshAfterReconnect();
    });

    expect(result.current.messages.map((item) => item.seq)).toEqual([1, 2, 3]);
    /* 0 → 2 两页，第二页 hasMore=false 后停止 */
    const afterSeqCalls = listMessages.mock.calls
      .map(([, params]) => params)
      .filter((params): params is { afterSeq: number } => !!params && 'afterSeq' in params)
      .map((params) => params.afterSeq);
    expect(afterSeqCalls).toEqual([0, 2]);
  });

  it('连续多条消息的已读上报合并为一次，且取最大 seq', async () => {
    listMessages.mockResolvedValue({ records: [], hasMore: false } as never);

    const { result } = renderHook(() => useImData(), { wrapper });
    await act(async () => {
      await result.current.openConversation('A');
    });
    markRead.mockClear();

    act(() => {
      for (let seq = 1; seq <= 5; seq++) {
        result.current.handleFrame({
          type: 'message.new',
          message: message(`m${seq}`, 'A', seq),
        });
      }
    });
    /* 窗口内一条都不报：刷屏 5 条只应产生 1 次请求 */
    expect(markRead).not.toHaveBeenCalled();

    await waitFor(() => expect(markRead).toHaveBeenCalledTimes(1));
    expect(markRead).toHaveBeenCalledWith('A', 5);
  });

  it('切走会话后挂起的已读仍然提交（不因切走而丢）', async () => {
    listMessages.mockResolvedValue({ records: [], hasMore: false } as never);

    const { result } = renderHook(() => useImData(), { wrapper });
    await act(async () => {
      await result.current.openConversation('A');
    });
    markRead.mockClear();

    act(() => {
      result.current.handleFrame({ type: 'message.new', message: message('m1', 'A', 1) });
    });
    await act(async () => {
      await result.current.openConversation('B');
    });

    await waitFor(() => expect(markRead).toHaveBeenCalledWith('A', 1));
  });

  it('卸载时补交窗口内未提交的已读', async () => {
    listMessages.mockResolvedValue({ records: [], hasMore: false } as never);

    const { result, unmount } = renderHook(() => useImData(), { wrapper });
    await act(async () => {
      await result.current.openConversation('A');
    });
    markRead.mockClear();

    act(() => {
      result.current.handleFrame({ type: 'message.new', message: message('m1', 'A', 2) });
    });
    unmount();

    expect(markRead).toHaveBeenCalledWith('A', 2);
  });
});
