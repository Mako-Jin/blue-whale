// 基座布局的语言回归：菜单、面包屑、标签页、顶栏按钮在英文态必须一个中文都不剩。
//
// 为什么锁在布局上：基座是用户看到的第一屏，左侧菜单 60+ 条文案占基座中文的绝大
// 部分，而这些文案来自静态数据（router/menu.ts 的 labelKey + 词典）。静态数据最容易
// 出的事是「加了菜单项忘了登记词条」——漏的那条在英文界面显示成键名或中文，而在
// 中文界面完全正常，review 时看不见。

import { App } from 'antd';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { AntdLocaleProvider, I18nProvider } from '../i18n';
import { menuConfig, type MenuNode } from '../router/menu';
import MainLayout from './MainLayout';

// 昵称用拉丁字符：昵称是用户数据不是界面文案，若这里写中文，下面的「零中文」断言
// 会挂在数据上而不是文案上——真出现写死中文时反而看不出差在哪。
vi.mock('../api/auth', () => ({
  useCurrentUser: () => ({
    userId: '1',
    username: 'zhangsan',
    nickname: 'Zhang San',
    permissions: collectPermissionsForTest(),
  }),
  logout: vi.fn(),
}));

vi.mock('../hooks/useImUnread', () => ({ useImUnread: () => 0 }));

// 布局里挂了 LocalePreferenceSync：不打桩会去打真实网关（jsdom 里连不上，噪声掩盖断言）
vi.mock('../api/userConfig', () => ({
  listUserConfig: vi.fn(() => Promise.resolve([])),
  saveUserConfig: vi.fn(() => Promise.resolve()),
}));

/**
 * 从菜单配置里收集全部权限码。
 *
 * <p>不手抄权限清单：菜单新增一项而测试仍用旧清单时，新菜单在英文态就渲染不出来，
 * 「零中文」断言会因为「压根没渲染」而假通过。从配置派生，新菜单自动纳入覆盖。</p>
 */
function collectPermissionsForTest(): string[] {
  const collect = (nodes: MenuNode[]): string[] =>
    nodes.flatMap((node) => [
      ...(node.permission ? [node.permission] : []),
      ...(node.children ? collect(node.children) : []),
    ]);
  return collect(menuConfig);
}

const CJK = /[\u4e00-\u9fff]/;

/**
 * 收集整棵 DOM 里的中文片段（文本 + 属性值）。
 *
 * <p>只查 `textContent` 会漏掉 placeholder / aria-label / title —— 而顶栏的
 * 「折叠菜单」「切换明暗模式」「语言」恰好全是 aria-label，属性不进 textContent，
 * 漏检时英文界面对读屏用户仍是中文。所以属性值逐个扫。</p>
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
 * 渲染基座布局。
 *
 * @param language 目标语言（Provider 挂载时现读 localStorage）
 * @param path 初始路由，影响面包屑与选中项
 */
function renderLayout(language: 'zh-CN' | 'en-US', path = '/system/users') {
  window.localStorage.setItem('whale-admin-lang', language);
  return render(
    <I18nProvider>
      <AntdLocaleProvider>
        <App>
          <MemoryRouter initialEntries={[path]}>
            <MainLayout />
          </MemoryRouter>
        </App>
      </AntdLocaleProvider>
    </I18nProvider>,
  );
}

describe('MainLayout 语言', () => {
  it('英文态整页零中文（菜单、面包屑、标签页、顶栏）', async () => {
    const { container } = renderLayout('en-US');
    // 等菜单渲染出来再断言，否则空容器也「零中文」。
    // 同一文案会同时出现在菜单项、面包屑与标签页里，用 findAllByText。
    await screen.findAllByText('Users', undefined, { timeout: 5000 });
    expect(container.textContent).toContain('Workspace');
    // 命中片段进断言消息：只报 true/false 时看不出是菜单漏词条、还是某个按钮没接 t()
    const hits = cjkHits(container);
    expect(hits, `英文态仍有中文：${hits.join(' / ')}`).toEqual([]);
  });

  it('中文态仍是中文（防止「一律英文」式的假通过）', async () => {
    const { container } = renderLayout('zh-CN');
    await screen.findAllByText('用户管理', undefined, { timeout: 5000 });
    expect(container.textContent).toContain('工作台');
    expect(CJK.test(container.textContent ?? '')).toBe(true);
  });
});
