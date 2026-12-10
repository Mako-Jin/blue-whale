// 消息中心的语言回归：英文态整页不得残留中文。
//
// 覆盖点刻意选整页而不是单个按钮：静态配置（连接状态/会话类型/角色标签）、
// 运行时数据兜底（发送者名、会话摘要、附件占位）和 antd 弹窗（输入框 placeholder、
// Modal 标题）分别在三条路径上，少一条都可能出现「英文界面里夹一句中文」。
//
// 取数与 WebSocket 全部打桩：本测试只关心文案，不关心真实连接。

import { App as AntdApp } from 'antd';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AntdLocaleProvider, I18nProvider } from './i18n';
import App from './App';

// 模块级常量只保留一个语言无关的夹具：中文文案本身是被测对象，不能提前写进 mock
vi.mock('./hooks/useImData', () => ({
  useImData: () => ({
    currentUserId: '1001',
    conversations: [
      {
        id: 'c1',
        type: 'GROUP',
        title: 'Architecture',
        ownerId: '1001',
        lastSeq: 3,
        unread: 2,
        lastActiveAt: '2026-11-24T10:00:00Z',
      },
    ],
    activeId: 'c1',
    activeConversation: {
      id: 'c1',
      type: 'GROUP',
      title: 'Architecture',
      ownerId: '1001',
      lastSeq: 3,
      unread: 2,
      lastActiveAt: '2026-11-24T10:00:00Z',
    },
    messages: [
      {
        id: 'm1',
        conversationId: 'c1',
        seq: 1,
        senderId: '1002',
        senderType: 'USER',
        contentType: 'TEXT',
        content: 'hello',
        clientMsgId: 'client-1',
        status: 1,
        createTime: '2026-11-24T10:00:00Z',
      },
      {
        id: 'm2',
        conversationId: 'c1',
        seq: 2,
        senderId: '1002',
        senderType: 'BOT',
        contentType: 'MARKDOWN',
        content: '**answer**',
        clientMsgId: 'client-2',
        status: 1,
        createTime: '2026-11-24T10:01:00Z',
      },
      {
        id: 'm3',
        conversationId: 'c1',
        seq: 3,
        senderId: '1002',
        senderType: 'SYSTEM',
        contentType: 'CARD',
        content: JSON.stringify({
          type: 'platform_op',
          confirmationId: 'confirm-1',
          operation: 'Restart service',
          summary: 'params',
          permission: 'sys:im:chat',
          expiresAt: '2099-01-01T00:00:00Z',
          runId: 'run-1',
        }),
        clientMsgId: 'client-3',
        status: 1,
        createTime: '2026-11-24T10:02:00Z',
      },
    ],
    hasMore: true,
    loadingMessages: false,
    members: [
      {
        userId: '1001',
        memberType: 'USER',
        role: 'OWNER',
        lastReadSeq: 3,
        joinTime: '2026-11-24T09:00:00Z',
      },
      {
        userId: '1002',
        memberType: 'BOT',
        role: 'MEMBER',
        lastReadSeq: 3,
        joinTime: '2026-11-24T09:01:00Z',
      },
    ],
    streaming: [{ runId: 'run-9', conversationId: 'c1', text: '', degraded: true, done: false }],
    runByMessageId: { m2: 'run-2' },
    sending: false,
    loadConversations: vi.fn(),
    openConversation: vi.fn(),
    loadMore: vi.fn(),
    sendMessage: vi.fn(),
    recallMessage: vi.fn(),
    reloadMembers: vi.fn(),
    addMembers: vi.fn(),
    removeMember: vi.fn(),
    quitConversation: vi.fn(),
    createConversation: vi.fn(),
    openBotConversation: vi.fn(),
    handleFrame: vi.fn(),
    resolveRunId: vi.fn(),
    refreshAfterReconnect: vi.fn(),
  }),
}));

vi.mock('./hooks/useImSocket', () => ({ useImSocket: () => 'open' }));

const CJK = /[\u4e00-\u9fff]/;

/** 扫文本 + 每个元素的属性值：placeholder / aria-label / title 不进 textContent */
function cjkHits(root: HTMLElement): string[] {
  const found = new Set<string>();
  const collect = (value: string) => {
    for (const token of value.match(/[^\s]*[\u4e00-\u9fff][^\s]*/g) ?? []) {
      found.add(token);
    }
  };
  collect(root.textContent ?? '');
  root.querySelectorAll('*').forEach((node) => {
    Array.from(node.attributes).forEach((attr) => collect(attr.value));
  });
  return [...found];
}

function renderApp(language: 'zh-CN' | 'en-US') {
  window.localStorage.setItem('whale-admin-lang', language);
  return render(
    <I18nProvider>
      <AntdLocaleProvider>
        <AntdApp>
          <App />
        </AntdApp>
      </AntdLocaleProvider>
    </I18nProvider>,
  );
}

describe('消息中心语言', () => {
  it('英文态整页零中文（含 Modal 与属性值）', async () => {
    const { container } = renderApp('en-US');
    await screen.findByText('Message Center');
    // 静态配置与运行时兜底都得在页面上，否则「空容器零中文」没有意义
    expect(container.textContent).toContain('Live connection');
    expect(container.textContent).toContain('Group chat');
    expect(container.textContent).toContain('Members (2)');
    expect(container.textContent).toContain('Tool trace');
    expect(container.textContent).toContain('Pending');
    expect(container.textContent).toContain('Streaming');
    expect(container.textContent).toContain('Degraded');
    expect(container.querySelector('textarea')?.getAttribute('placeholder')).toContain(
      'Type a message',
    );
    expect(cjkHits(container), `英文态仍有中文：${cjkHits(container).join(' / ')}`).toEqual([]);

    // Modal 挂在 body 的 portal 上，不在 container 里；新建会话弹窗单独扫一遍
    fireEvent.click(screen.getByLabelText('New conversation'));
    await screen.findByText('Conversation type');
    const modalHits = cjkHits(document.body);
    expect(modalHits, `弹窗仍有中文：${modalHits.join(' / ')}`).toEqual([]);
  });

  it('中文态仍是中文（防止「一律英文」式假通过）', async () => {
    const { container } = renderApp('zh-CN');
    await screen.findByText('消息中心');
    expect(container.textContent).toContain('群聊');
    expect(container.textContent).toContain('工具轨迹');
    expect(CJK.test(container.textContent ?? '')).toBe(true);
  });
});
