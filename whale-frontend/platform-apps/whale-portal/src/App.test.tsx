// 门户外壳的语言回归：英文态整页不得残留中文。
//
// 为什么锁在门外壳：门户是「所有业务的入口」，左侧导航五项 + 顶栏品牌 + 工作台四张
// 统计卡与三张入口卡，就是用户对整个系统的第一印象。而导航与统计标题都是静态数据，
// 静态数据最容易出的错是「加了一项忘了登记词条」——中文界面完全正常，英文界面
// 冒出一条中文，review 时看不见。

import { App as AntdApp } from 'antd';
import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import App from './App';
import { AntdLocaleProvider, I18nProvider } from './i18n';

// 数据层全部打桩：本测试只关心文案，不打桩会真发请求、错误态又会盖住界面文字。
// 用户名与业务数据用拉丁字符：它们是业务数据不是文案，若写中文，「零中文」断言
// 会挂在数据上而不是文案上。
vi.mock('./api/client', () => ({
  getCurrentUser: () => ({ username: 'zhangsan', nickname: 'Zhang San' }),
  hasPermission: () => true,
}));
vi.mock('./api/inapp', () => ({
  getInAppUnreadCount: () => Promise.resolve(0),
  pageInAppMessages: () => Promise.resolve({ records: [], total: 0, size: 10, current: 1 }),
  markInAppRead: () => Promise.resolve(),
}));
vi.mock('./api/monitor', () => ({ countServices: () => Promise.resolve(3) }));
vi.mock('./api/notice', () => ({
  pageAlertRecords: () => Promise.resolve({ records: [], total: 0, size: 1, current: 1 }),
  listConversations: () => Promise.resolve([]),
}));
vi.mock('./api/assistant', () => ({
  listPublishedAssistants: () =>
    Promise.resolve([{ id: '1', code: 'kb', name: 'Knowledge Helper' }]),
  createEmbedSession: () => Promise.resolve({ id: 's1' }),
  postStream: () => Promise.resolve(),
}));
vi.mock('./api/workflow', () => ({
  pageMyTaskPage: () => Promise.resolve({ records: [], total: 2, size: 1, current: 1 }),
  countRunningInstances: () => Promise.resolve(1),
  approveTask: vi.fn(),
  rejectTask: vi.fn(),
}));

const CJK = /[\u4e00-\u9fff]/;

/**
 * 收集整棵 DOM 里的中文片段（文本 + 属性值）。
 *
 * <p>只查 `textContent` 会漏掉 placeholder / aria-label / title。属性不进 textContent，
 * 实测把 placeholder 改回中文，「零中文」断言依旧全绿，所以属性值逐个扫。</p>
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
 * 渲染门户（走真实路由，basename=/portal）。
 *
 * @param language 目标语言（Provider 挂载时现读 localStorage）
 * @param path 门户内路由（含 basename），默认首页
 */
async function renderPortal(language: 'zh-CN' | 'en-US', path = '/portal') {
  window.localStorage.setItem('whale-admin-lang', language);
  // App 内部是 BrowserRouter basename="/portal"，不改地址栏则一条路由都匹配不上
  window.history.pushState({}, '', path);
  const view = render(
    <I18nProvider>
      <AntdLocaleProvider>
        <AntdApp>
          <App />
        </AntdApp>
      </AntdLocaleProvider>
    </I18nProvider>,
  );
  return view;
}

/**
 * 左侧导航项数量（英文态为 5 项）。
 *
 * <p>用作「页面已渲染」的信号：直接等目标页里的文字，会把这个用例变成
 * 「页面写死中文才算渲染成功」，断言与本意相反。</p>
 *
 * @param root 渲染容器
 * @returns 导航菜单项个数
 */
function navCount(root: HTMLElement): number {
  return root.querySelectorAll('.ant-menu-item').length;
}

describe('门户外壳语言', () => {
  it('英文态整页零中文（导航、品牌、统计卡、入口卡）', async () => {
    const { container } = await renderPortal('en-US');
    // 等统计卡与入口卡都渲染出来再断言，否则空容器也「零中文」
    // 「我的待办」同时出现在左侧导航与统计卡标题里，用 findAllByText
    await screen.findAllByText('My Tasks', undefined, { timeout: 5000 });
    await screen.findByText('ERP · Enterprise Resource Planning', undefined, { timeout: 5000 });
    expect(container.textContent).toContain('Whale Portal');
    const hits = cjkHits(container);
    expect(hits, `英文态仍有中文：${hits.join(' / ')}`).toEqual([]);
  });

  // 门户是五个页面，只测首页等于只测了五分之一：待办表格列、消息中心分页合计、
  // 助手页气泡角色名都只在各自页面出现，逐页扫一遍才不留空白。
  it.each([
    ['我的待办', '/portal/todo'],
    ['消息中心', '/portal/inbox'],
    ['消息通知', '/portal/notice'],
    ['AI 助手', '/portal/assistant'],
  ])('英文态各页零中文：%s', async (_name, path) => {
    const { container, unmount } = await renderPortal('en-US', path);
    await waitFor(() => expect(navCount(container)).toBeGreaterThan(0), { timeout: 5000 });
    const hits = cjkHits(container);
    expect(hits, `${path} 英文态仍有中文：${hits.join(' / ')}`).toEqual([]);
    unmount();
  });

  it('中文态仍是中文（防止「一律英文」式假通过）', async () => {
    const { container } = await renderPortal('zh-CN');
    await screen.findAllByText('我的待办', undefined, { timeout: 5000 });
    expect(container.textContent).toContain('工作台');
    expect(CJK.test(container.textContent ?? '')).toBe(true);
  });
});
