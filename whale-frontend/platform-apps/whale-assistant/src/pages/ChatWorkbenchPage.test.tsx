// 会话工作台的语言回归：英文态整页不得残留中文。
//
// 为什么锁在这一页：它是本应用唯一的界面，中文文案又几乎全在 `useCallback` 与
// 事件回调里（toast、流式失败兜底、空态提示）。这类文案的典型漏法是「主界面翻了、
// 失败提示没翻」——正常路径全部英文，一报错就冒出一句中文，靠手点很难覆盖。

import { App as AntdApp } from 'antd';
import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AntdLocaleProvider, I18nProvider } from '../i18n';
import ChatWorkbenchPage from './ChatWorkbenchPage';

// 助手名与会话标题都是业务数据（由后端给），这里用拉丁字符：若写中文，下面的
// 「零中文」断言会挂在数据上而不是文案上，真出现写死中文时反而看不出差在哪。
vi.mock('../api/assistant', () => ({
  listPublishedDefinitions: () =>
    Promise.resolve([{ id: '1', code: 'kb', name: 'Knowledge Helper', status: 'published' }]),
  pageSessions: () =>
    Promise.resolve({
      records: [
        {
          id: 's1',
          assistantId: '1',
          assistantName: 'Knowledge Helper',
          title: 'Session one',
          source: 'platform',
        },
      ],
      total: 1,
    }),
  listMessages: () => Promise.resolve([]),
  createSession: vi.fn(),
  deleteSession: vi.fn(),
  streamChat: vi.fn(),
}));

const CJK = /[\u4e00-\u9fff]/;

/**
 * 收集整棵 DOM 里的中文片段（文本 + 属性值）。
 *
 * <p>只查 `textContent` 会漏掉 placeholder / aria-label / title —— 而属性恰恰是最容易
 * 被漏掉的那一类：实测把输入框 placeholder 改回中文，「零中文」断言依旧全绿，
 * 因为属性根本不进 textContent。所以每行属性值也单独扫。</p>
 *
 * @param root 渲染容器
 * @returns 命中片段（去重）
 */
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

/**
 * 按目标语言渲染工作台。
 *
 * @param language 目标语言（Provider 挂载时现读 localStorage）
 */
function renderPage(language: 'zh-CN' | 'en-US') {
  window.localStorage.setItem('whale-admin-lang', language);
  return render(
    <I18nProvider>
      <AntdLocaleProvider>
        <AntdApp>
          <ChatWorkbenchPage />
        </AntdApp>
      </AntdLocaleProvider>
    </I18nProvider>,
  );
}

describe('ChatWorkbenchPage 语言', () => {
  it('英文态整页零中文（侧栏、空态、输入条）', async () => {
    const { container } = renderPage('en-US');
    // 等会话列表渲染出来再断言：只断言空容器等于什么都没测
    await screen.findByText('Session one');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Send' })).toBeTruthy());
    expect(container.textContent).toContain('AI Assistant');
    const hits = cjkHits(container);
    expect(hits, `英文态仍有中文：${hits.join(' / ')}`).toEqual([]);
  });

  it('中文态仍是中文（防止「一律英文」式假通过）', async () => {
    const { container } = renderPage('zh-CN');
    await screen.findByText('Session one');
    expect(container.textContent).toContain('AI 助手');
    // antd 会给「两个汉字」的按钮自动插一个空格（渲染成「发 送」），
    // 精确匹配 '发送' 会失败——这不是文案错，是 antd 的排版行为。
    expect(screen.getByRole('button', { name: /发\s*送/ })).toBeTruthy();
    expect(CJK.test(container.textContent ?? '')).toBe(true);
  });
});
