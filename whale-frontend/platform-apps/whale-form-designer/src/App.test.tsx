// 表单设计器的语言回归：8 条路由 + 语言切换后重新渲染，断言英文态零中文。
//
// 取数全打桩、夹具值一律用英文：后端原样返回的数据（表名、字段名）不能被误判成
// 界面写死中文，否则断言会在「数据是中文」时假红、在「文案漏翻」时假绿。
// 判定同时扫 textContent 与 placeholder/title/aria-label 等属性——只扫文本会漏掉
// 输入框占位符这类「看得见却不在 textContent 里」的文案。

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App as AntdApp } from 'antd';
import { MemoryRouter } from 'react-router-dom';
import { UI_LANG_STORAGE_KEY, saveUiLang } from '@bluewhale/whale-auth';
import { describe, expect, it, vi } from 'vitest';

import App from './App';
import { AntdLocaleProvider, I18nProvider } from './i18n';

const CJK = /[\u4e00-\u9fff]/;

// 登录态由本变量控制：/login 只在未登录时可达（守卫会把已登录用户送回首页）。
// 用 vi.hoisted 让 mock 工厂在被提升到 import 之前就能读到它（普通 const 会 TDZ）。
const { authState } = vi.hoisted(() => ({ authState: { token: 'test-token' as string | null } }));

// ---- 取数打桩 ----
vi.mock('./api/form', () => {
  const column = {
    id: '11',
    columnCode: 'visitor_name',
    columnName: 'Visitor name',
    dataType: 'text',
    required: 1,
    length: 64,
    sortNo: 0,
    status: 1,
  };

  const table = {
    id: '1',
    tableCode: 'visitor_info',
    tableName: 'Visitor info',
    version: 1,
    status: 1,
    createTime: '2026-01-01 10:00:00',
    columns: [column],
  };

  const fields = [
    {
      id: '21',
      columnMetaId: '11',
      columnCode: 'visitor_name',
      fieldLabel: 'Visitor name',
      widgetType: 'text',
      dataType: 'text',
      required: 1,
      maxLength: 64,
      showInList: 1,
      showInForm: 1,
      editable: 1,
      colSpan: 24,
      sortNo: 0,
      status: 1,
      placeholder: 'Enter visitor name',
    },
    {
      id: '22',
      columnMetaId: null,
      fieldLabel: 'Attachments',
      widgetType: 'attachment',
      dataType: 'attachment',
      showInList: 1,
      showInForm: 1,
      editable: 1,
      colSpan: 12,
      sortNo: 1,
      status: 1,
      multiple: true,
      maxCount: 3,
    },
    {
      id: '23',
      columnMetaId: null,
      fieldLabel: 'Items',
      widgetType: 'subtable',
      dataType: 'subtable',
      showInList: 1,
      showInForm: 1,
      editable: 1,
      colSpan: 12,
      sortNo: 2,
      status: 1,
      children: [],
      minRows: 0,
      maxRows: 5,
    },
  ];

  const definition = {
    id: '1',
    code: 'guest_form',
    name: 'Guest registration',
    tableDefinitionId: '1',
    version: 1,
    status: 1,
    createTime: '2026-01-01 10:00:00',
    fields,
  };

  const dataItem = {
    id: '1',
    definitionId: '1',
    definitionCode: 'guest_form',
    definitionVersion: 1,
    bizKey: 'BK-1',
    dataJson: '{"visitor_name":"Ada"}',
    fields: { visitor_name: 'Ada' },
    submitter: 'admin',
    status: 1,
    createTime: '2026-01-02 10:00:00',
  };

  const page = async (records: unknown[]) => ({ records, total: records.length });
  const ok = async () => undefined;

  return {
    tableDefinitionApi: {
      page: () => page([table]),
      detail: async () => table,
      create: ok,
      update: ok,
      remove: ok,
      publish: ok,
    },
    formApi: {
      page: () => page([definition]),
      detail: async () => definition,
      create: async () => definition,
      update: ok,
      remove: ok,
      publish: ok,
      tables: () => page([table]),
    },
    formDataApi: {
      page: () => page([dataItem]),
      detail: async () => dataItem,
      create: ok,
      remove: ok,
      export: async () => ({ blob: new Blob(['a']), filename: 'guest_form.csv' }),
    },
  };
});

vi.mock('./api/token', () => {
  const user = {
    userId: '1',
    username: 'admin',
    nickname: 'Admin',
    roles: ['ADMIN'],
  };
  return {
    getToken: () => authState.token,
    getCurrentUser: () => user,
    useCurrentUser: () => user,
    subscribeCurrentUser: () => () => undefined,
    saveCurrentUser: () => undefined,
    saveLogin: () => undefined,
    clearAuth: () => undefined,
    bootstrapAuth: async () => true,
  };
});

vi.mock('./api/auth', () => ({
  login: async () => ({
    accessToken: 'test-token',
    userId: '1',
    username: 'admin',
    nickname: 'Admin',
    roles: ['ADMIN'],
  }),
  logout: async () => undefined,
  fetchMe: async () => ({}),
  refresh: async () => undefined,
}));

/** 渲染整棵路由树（带 i18n 与 antd 语言上下文） */
function renderAt(path: string) {
  return render(
    <I18nProvider>
      <AntdLocaleProvider>
        <AntdApp>
          <MemoryRouter initialEntries={[path]}>
            <App />
          </MemoryRouter>
        </AntdApp>
      </AntdLocaleProvider>
    </I18nProvider>,
  );
}

/** 断言界面上没有任何中文：文本节点 + 可读属性一起扫 */
function expectNoChinese(): void {
  const body = document.body;
  expect(body.textContent ?? '').not.toMatch(CJK);
  const attributes = ['placeholder', 'title', 'aria-label', 'alt'];
  body.querySelectorAll('*').forEach((element) => {
    attributes.forEach((name) => {
      const value = element.getAttribute(name);
      if (value) {
        expect(value, `${name} 属性含中文`).not.toMatch(CJK);
      }
    });
  });
}

/** 切到英文态后再渲染任何路由都应零中文 */
function useLanguage(language: 'zh-CN' | 'en-US'): void {
  window.localStorage.setItem(UI_LANG_STORAGE_KEY, language);
}

describe('whale-form-designer 语言回归', () => {
  it('中文态显示中文文案（确认 Provider 生效）', async () => {
    authState.token = 'test-token';
    useLanguage('zh-CN');
    renderAt('/tables');
    expect(await screen.findByText('表定义列表')).toBeTruthy();
    expect(screen.getByText('新建表定义')).toBeTruthy();
  });

  const routes: Array<{ path: string; anchor: string }> = [
    { path: '/login', anchor: 'Sign in' },
    { path: '/tables', anchor: 'Table definitions' },
    { path: '/forms', anchor: 'Form views' },
    { path: '/design', anchor: 'Form canvas' },
    { path: '/design/1', anchor: 'Form canvas' },
    { path: '/render/1', anchor: 'Submit' },
    { path: '/data', anchor: 'Form code' },
    { path: '/data?definitionCode=guest_form', anchor: 'Filter field' },
  ];

  it.each(routes)('英文态零中文：$path', async ({ path, anchor }) => {
    // 登录页需要未登录态，其余路由需要登录态
    authState.token = path === '/login' ? null : 'test-token';
    useLanguage('en-US');
    renderAt(path);
    expect((await screen.findAllByText(anchor)).length).toBeGreaterThan(0);
    expectNoChinese();
  });

  it('英文态零中文：选中画布字段后的属性面板', async () => {
    authState.token = 'test-token';
    useLanguage('en-US');
    renderAt('/design/1');
    await screen.findByText('Form canvas');
    const cards = await screen.findAllByText('Visitor name');
    fireEvent.click(cards[0]);
    expect(await screen.findByText('Field label')).toBeTruthy();
    expect(screen.getByText('Widget type')).toBeTruthy();
    expectNoChinese();
  });

  it('英文态零中文：数据详情抽屉', async () => {
    authState.token = 'test-token';
    useLanguage('en-US');
    renderAt('/data');
    const details = await screen.findAllByText('Details');
    fireEvent.click(details[0]);
    expect(await screen.findByText('Data detail #1')).toBeTruthy();
    expectNoChinese();
  });

  it('切换语言后重新渲染（模块级常量不得冻住文案）', async () => {
    authState.token = 'test-token';
    useLanguage('zh-CN');
    renderAt('/tables');
    expect(await screen.findByText('表定义列表')).toBeTruthy();

    // 模拟基座/其它应用切换语言：写偏好 + 广播（共享包的订阅会跟上）
    act(() => {
      saveUiLang('en-US');
    });

    await waitFor(() => expect(screen.getByText('Table definitions')).toBeTruthy());
    expectNoChinese();
  });
});
