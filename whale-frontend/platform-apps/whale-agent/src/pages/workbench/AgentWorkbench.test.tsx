// 问答工作台的语言回归：英文态整页不得残留中文。
//
// 为什么锁在工作台：它是本应用的主界面，也是唯一带「范围开关 + 输入条 + 证据面板」的
// 页面。中文文案一半在静态配置里（`SCOPE_OPTIONS` 的九个范围名、示例问题），一半在
// 事件回调里（toast、流式失败兜底）。静态配置漏登记只在英文界面露中文，回调文案
// 只在报错时露出——两条路径都得靠真渲染扫一遍才覆盖得到。

import { App as AntdApp } from 'antd';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AntdLocaleProvider, I18nProvider } from '../../i18n';
import AgentWorkbench from './AgentWorkbench';

// 只替换取数函数，SCOPE_OPTIONS 等静态导出保持原样：范围名是本测试要覆盖的对象，
// 打桩掉就等于把被测内容一起 mock 了。
vi.mock('../../api/agent', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api/agent')>();
  return {
    ...actual,
    pageConversations: () => Promise.resolve({ records: [], total: 0, size: 20, current: 1 }),
    listMessages: () => Promise.resolve([]),
    deleteConversation: vi.fn(),
    sendFeedback: vi.fn(),
    joinScope: () => 'code',
    streamChat: vi.fn(),
  };
});

const CJK = /[\u4e00-\u9fff]/;

/**
 * 收集整棵 DOM 里的中文片段（文本 + 属性值）。
 *
 * <p>只查 `textContent` 会漏掉 placeholder / aria-label / title。输入条的
 * placeholder、「查看证据」的 title 都是属性，属性不进 textContent，
 * 所以每个元素的属性值也单独扫。</p>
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
function renderWorkbench(language: 'zh-CN' | 'en-US') {
  window.localStorage.setItem('whale-admin-lang', language);
  return render(
    <I18nProvider>
      <AntdLocaleProvider>
        <AntdApp>
          <AgentWorkbench />
        </AntdApp>
      </AntdLocaleProvider>
    </I18nProvider>,
  );
}

describe('AgentWorkbench 语言', () => {
  it('英文态整页零中文（会话栏、范围开关、空态、输入条）', async () => {
    const { container } = renderWorkbench('en-US');
    // 等左栏与空态都渲染出来再断言：只断言空容器等于什么都没测
    await screen.findAllByText('New session', undefined, { timeout: 5000 });
    await screen.findAllByText('Ask the knowledge base', undefined, { timeout: 5000 });
    expect(container.textContent).toContain('Search Scope');
    // 九个范围名来自静态配置，最容易被漏登记
    expect(container.textContent).toContain('Business Files');
    const hits = cjkHits(container);
    expect(hits, `英文态仍有中文：${hits.join(' / ')}`).toEqual([]);
  });

  it('中文态仍是中文（防止「一律英文」式假通过）', async () => {
    const { container } = renderWorkbench('zh-CN');
    await screen.findAllByText('向知识库提问', undefined, { timeout: 5000 });
    expect(container.textContent).toContain('检索范围');
    expect(CJK.test(container.textContent ?? '')).toBe(true);
  });
});
