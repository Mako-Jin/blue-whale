// 工作流设计器语言回归：英文态逐页断言零中文，并验证切语言后文案即时跟随。
//
// 取数全打桩、夹具值一律英文：后端原样返回的流程名/标题若写成中文，
// 会被误判成界面写死中文。断言同时扫 textContent 与 placeholder/title/
// aria-label/alt——只扫文本会漏掉不在 textContent 里的可见文案。

import type { ReactNode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { App as AntdApp } from 'antd';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { UI_LANG_STORAGE_KEY } from '@bluewhale/whale-auth';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import AppLayout from './layouts/AppLayout';
import LoginPage from './pages/Login';
import DefinitionList from './pages/definition/DefinitionList';
import WorkflowDesigner from './pages/designer/WorkflowDesigner';
import InstanceList from './pages/instance/InstanceList';
import ProcessStart from './pages/start/ProcessStart';
import TaskCenter from './pages/task/TaskCenter';
import { AntdLocaleProvider as LocaleProvider, I18nProvider as Provider, useI18n } from './i18n';
import * as workflowApi from './api/workflow';
import * as formApi from './api/form';

const CJK = new RegExp('[\\u4e00-\\u9fff]');

// import 阶段执行的 mock 工厂不能引用顶层 const，开关用 vi.hoisted 声明
const auth = vi.hoisted(() => ({
  token: 'test-token' as string | null,
}));

vi.mock('./api/token', () => ({
  getToken: () => auth.token,
  getCurrentUser: () => ({
    userId: '1',
    username: 'qa',
    nickname: 'QA User',
    roles: ['admin'],
  }),
  useCurrentUser: () => ({
    userId: '1',
    username: 'qa',
    nickname: 'QA User',
    roles: ['admin'],
  }),
  clearAuth: vi.fn(),
  saveLogin: vi.fn(),
  saveCurrentUser: vi.fn(),
  bootstrapAuth: vi.fn().mockResolvedValue(true),
}));

vi.mock('./api/auth', () => ({
  login: vi.fn().mockResolvedValue({}),
  logout: vi.fn().mockResolvedValue(undefined),
  fetchMe: vi.fn().mockResolvedValue({}),
}));

vi.mock('./api/workflow', () => ({
  workflowApi: {
    definitionPage: vi.fn(),
    definitionDetail: vi.fn(),
    definitionCreate: vi.fn(),
    definitionUpdate: vi.fn(),
    definitionRemove: vi.fn(),
    definitionValidate: vi.fn(),
    definitionSimulate: vi.fn(),
    definitionBpmnImport: vi.fn(),
    definitionBpmnExport: vi.fn(),
    definitionVersions: vi.fn(),
    definitionPublish: vi.fn(),
    definitionMigrate: vi.fn(),
    instancePage: vi.fn(),
    instanceDetail: vi.fn(),
    instanceStart: vi.fn(),
    instanceCancel: vi.fn(),
    taskPage: vi.fn(),
    taskApprove: vi.fn(),
    taskReject: vi.fn(),
    taskTransfer: vi.fn(),
    taskDelegate: vi.fn(),
    taskResolve: vi.fn(),
    taskRollback: vi.fn(),
    taskAddSign: vi.fn(),
  },
}));

vi.mock('./api/form', () => ({
  formApi: { page: vi.fn(), detail: vi.fn() },
  formDataApi: { detail: vi.fn(), create: vi.fn(), update: vi.fn() },
}));

vi.mock('@bluewhale/whale-ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@bluewhale/whale-ui')>();
  return {
    ...actual,
    FormRenderer: () => <div data-testid="form-renderer" />,
  };
});

const emptyPage = { records: [], total: 0, current: 1, size: 10 };

const definition = {
  id: '1001',
  code: 'leave_apply',
  name: 'Leave request',
  version: 1,
  status: 1,
  definitionJson: JSON.stringify({
    type: 'stateMachine',
    nodes: [{ key: 'start', type: 'START_EVENT', name: 'Start', x: 80, y: 60 }],
    flows: [],
  }),
};

beforeEach(() => {
  vi.clearAllMocks();
  auth.token = 'test-token';
  window.localStorage.setItem(UI_LANG_STORAGE_KEY, 'en-US');

  for (const api of Object.values(workflowApi.workflowApi)) {
    (api as ReturnType<typeof vi.fn>).mockResolvedValue(emptyPage as never);
  }
  for (const api of Object.values(formApi)) {
    for (const method of Object.values(api)) {
      (method as ReturnType<typeof vi.fn>).mockResolvedValue(emptyPage as never);
    }
  }
  vi.mocked(workflowApi.workflowApi.definitionDetail).mockResolvedValue(definition as never);
  vi.mocked(workflowApi.workflowApi.instanceDetail).mockResolvedValue({
    id: '2001',
    title: 'Hello instance',
    definitionCode: 'leave_apply',
    definitionId: '1001',
    definitionVersion: 1,
    status: 0,
    currentNodeKey: 'start',
    initiator: 'qa',
    businessKey: 'bk-1',
    createTime: '2026-01-01 10:00:00',
    tasks: [],
  } as never);
});

/** 语言切换按钮：文案保持英文，避免测试控件自身把零中文断言染红 */
function LangSwitch() {
  const { language, setLanguage } = useI18n();
  return (
    <button
      type="button"
      data-testid="lang-switch"
      onClick={() => setLanguage(language === 'en-US' ? 'zh-CN' : 'en-US')}
    >
      Switch language
    </button>
  );
}

/** 逐页渲染：页面挂到带初始路由的 MemoryRouter，设计器带 :id 参数 */
function renderPage(path: string, element: ReactNode, pattern = path) {
  return render(
    <Provider>
      <LocaleProvider>
        <AntdApp>
          <LangSwitch />
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route path={pattern} element={element} />
            </Routes>
          </MemoryRouter>
        </AntdApp>
      </LocaleProvider>
    </Provider>,
  );
}

/** 断言整页（含属性）零中文 */
function expectNoChinese(): void {
  expect(document.body.textContent ?? '').not.toMatch(CJK);
  const attributes = ['placeholder', 'title', 'aria-label', 'alt'];
  document.body.querySelectorAll('*').forEach((element) => {
    attributes.forEach((name) => {
      const value = element.getAttribute(name);
      if (value) {
        expect(value, `${name} 属性含中文`).not.toMatch(CJK);
      }
    });
  });
}

describe('whale-workflow-designer 语言回归', () => {
  const pages: Array<[string, string, string, ReactNode]> = [
    ['/login', '/login', 'Sign in', <LoginPage />],
    ['/definitions', '/definitions', 'Process definitions', <DefinitionList />],
    ['/design/1001', '/design/:id', 'Process designer', <WorkflowDesigner />],
    ['/start', '/start', 'Start process', <ProcessStart />],
    ['/tasks', '/tasks', 'Status', <TaskCenter />],
    ['/instances', '/instances', 'Process instances', <InstanceList />],
  ];

  it('中文态显示中文文案（确认 Provider 生效）', async () => {
    window.localStorage.setItem(UI_LANG_STORAGE_KEY, 'zh-CN');
    renderPage('/login', <LoginPage />);
    // antd 给两个汉字的按钮自动插空格，渲染为「登 录」
    expect(await screen.findByText(/登\s*录/)).toBeTruthy();
  });

  it.each(pages)('英文态零中文：%s', async (path, pattern, anchor, element) => {
    renderPage(path, element, pattern);
    expect((await screen.findAllByText(anchor)).length).toBeGreaterThan(0);
    expectNoChinese();
  });

  it('英文态主框架导航零中文', async () => {
    render(
      <Provider>
        <LocaleProvider>
          <AntdApp>
            <MemoryRouter initialEntries={['/definitions']}>
              <Routes>
                <Route element={<AppLayout />}>
                  <Route path="/definitions" element={<DefinitionList />} />
                </Route>
              </Routes>
            </MemoryRouter>
          </AntdApp>
        </LocaleProvider>
      </Provider>,
    );
    expect(await screen.findByText('My tasks')).toBeTruthy();
    expectNoChinese();
  });

  it('切换语言后界面文案即时跟随', async () => {
    renderPage('/definitions', <DefinitionList />);
    expect(await screen.findByText('Process definitions')).toBeTruthy();
    fireEvent.click(screen.getByTestId('lang-switch'));
    expect(await screen.findByText('流程定义列表')).toBeTruthy();
    fireEvent.click(screen.getByTestId('lang-switch'));
    expect(await screen.findByText('Process definitions')).toBeTruthy();
  });
});
