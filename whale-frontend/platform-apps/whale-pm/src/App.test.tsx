// 项目管理的语言回归：8 条路由 + 两个弹窗断言英文态零中文。
//
// 取数全打桩、夹具值一律用英文：后端原样展示的数据（项目名、状态名）不能被误判成
// 界面写死中文，否则断言会在「数据是中文」时假红、在「文案漏翻」时假绿。

import type { ReactElement } from 'react';
import { App as AntdApp } from 'antd';
import { fireEvent, render, screen } from '@testing-library/react';
import { PLATFORM_USER_KEY } from '@bluewhale/whale-auth';
import { describe, expect, it, vi } from 'vitest';

import App from './App';
import { AntdLocaleProvider, I18nProvider } from './i18n';

// ---- 取数打桩 ----
vi.mock('./api/pm', () => {
  const ok = async () => undefined;

  const project = {
    id: '1',
    key: 'BW',
    name: 'Blue whale',
    projectType: 'SCRUM',
    visibility: 'TEAM',
    status: 'ACTIVE',
    createTime: '2026-01-01 10:00:00',
  };

  const status = {
    id: '1',
    projectId: '1',
    code: 'TODO',
    name: 'Todo',
    category: 'TODO',
    sortNo: 1,
    isDefault: true,
  };

  const item = {
    id: '9',
    projectId: '1',
    itemNo: 1,
    key: 'BW-1',
    type: 'BUG',
    title: 'Login fails',
    description: 'Login page crashes',
    statusId: '1',
    statusCode: 'TODO',
    statusName: 'Todo',
    statusCategory: 'TODO',
    priority: 'HIGH',
    assigneeId: '2',
    reporterId: '3',
    storyPoints: 3,
    dueDate: '2026-02-01',
    version: 1,
    createTime: '2026-01-02 09:00:00',
    updateTime: '2026-01-03 09:00:00',
  };

  const sprint = {
    id: '5',
    projectId: '1',
    name: 'Sprint 1',
    goal: 'Ship login',
    startDate: '2026-01-01',
    endDate: '2026-01-14',
    status: 'ACTIVE',
  };

  return {
    projectApi: {
      page: async () => ({ records: [project], total: 1 }),
      detail: async () => project,
      create: ok,
      update: ok,
      remove: ok,
      changeStatus: ok,
    },
    memberApi: {
      list: async () => [
        { id: 'm1', projectId: '1', userId: '2', projectRole: 'MEMBER' },
      ],
      add: ok,
      updateRole: ok,
      remove: ok,
    },
    workflowApi: {
      statuses: async () => [status],
      transitions: async () => [
        { id: 't1', projectId: '1', fromStatusId: '1', toStatusId: '1', name: 'Start' },
      ],
      addStatus: ok,
      removeStatus: ok,
      addTransition: ok,
      removeTransition: ok,
    },
    itemApi: {
      page: async () => ({ records: [item], total: 1 }),
      detail: async () => item,
      create: ok,
      update: ok,
      remove: ok,
      transition: ok,
      activities: async () => [
        {
          id: 'a1',
          projectId: '1',
          workItemId: '9',
          action: 'update',
          field: 'priority',
          oldValue: 'LOW',
          newValue: 'HIGH',
          createTime: '2026-01-03 09:00:00',
        },
      ],
      comments: async () => [
        {
          id: 'c1',
          workItemId: '9',
          authorId: '3',
          content: 'Reproduced',
          createTime: '2026-01-03 10:00:00',
        },
      ],
      addComment: ok,
      removeComment: ok,
      attachments: async () => [
        {
          id: 'at1',
          workItemId: '9',
          fileId: '1024',
          fileName: 'trace.log',
          uploaderId: '2',
          createTime: '2026-01-03 11:00:00',
        },
      ],
      addAttachment: ok,
      removeAttachment: ok,
      links: async () => [
        {
          id: 'l1',
          sourceId: '9',
          targetId: '10',
          targetKey: 'BW-2',
          targetTitle: 'Ship login',
          linkType: 'BLOCKS',
        },
      ],
      addLink: ok,
      removeLink: ok,
      projectActivities: async () => [],
    },
    sprintApi: {
      page: async () => ({ records: [sprint], total: 1 }),
      items: async () => [item],
      create: ok,
      update: ok,
      start: ok,
      close: ok,
      remove: ok,
      addItems: async () => 1,
      removeItem: ok,
    },
    boardApi: {
      list: async () => [
        { id: 'b1', projectId: '1', name: 'Main board', boardType: 'SCRUM' },
      ],
      view: async () => ({
        id: 'b1',
        projectId: '1',
        name: 'Main board',
        boardType: 'SCRUM',
        columns: [
          {
            id: 'c1',
            boardId: 'b1',
            statusId: '1',
            name: 'Todo',
            sortNo: 1,
            wipLimit: 2,
            itemCount: 1,
            overloaded: false,
            items: [item],
          },
        ],
      }),
      create: ok,
      addColumn: ok,
      removeColumn: ok,
      drag: ok,
    },
    reportApi: {
      burndown: async () => ({
        sprintName: 'Sprint 1',
        startDate: '2026-01-01',
        endDate: '2026-01-14',
        totalPoints: 8,
        points: [
          { date: '2026-01-01', remainingPoints: 8, idealPoints: 8 },
          { date: '2026-01-02', remainingPoints: 6, idealPoints: 7 },
        ],
      }),
      velocity: async () => ({
        sprints: [
          {
            sprintId: '5',
            sprintName: 'Sprint 1',
            startDate: '2026-01-01',
            endDate: '2026-01-14',
            committedPoints: 8,
            completedPoints: 6,
          },
        ],
      }),
      workload: async () => ({
        members: [
          {
            assigneeId: null,
            totalCount: 2,
            openCount: 1,
            doneCount: 1,
            openPoints: 3,
            donePoints: 5,
          },
        ],
      }),
      cumulativeFlow: async () => ({
        startDate: '2026-01-01',
        endDate: '2026-01-02',
        dates: ['2026-01-01', '2026-01-02'],
        series: [{ category: 'TODO', values: [2, 1] }],
      }),
    },
  };
});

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

const PERMISSIONS = [
  'sys:pm:project:list',
  'sys:pm:project:add',
  'sys:pm:project:edit',
  'sys:pm:project:delete',
  'sys:pm:item:add',
  'sys:pm:item:edit',
  'sys:pm:item:transition',
  'sys:pm:item:delete',
  'sys:pm:board:manage',
  'sys:pm:sprint:manage',
  'sys:pm:member:add',
  'sys:pm:member:edit',
  'sys:pm:member:delete',
  'sys:pm:status:add',
  'sys:pm:status:delete',
  'sys:pm:transition:add',
  'sys:pm:transition:delete',
  'sys:pm:attachment:edit',
  'sys:pm:link:edit',
  'sys:pm:comment:delete',
];

function seedSession(language: 'zh-CN' | 'en-US') {
  window.localStorage.setItem('whale-admin-lang', language);
  window.localStorage.setItem(
    PLATFORM_USER_KEY,
    JSON.stringify({ username: 'qa', nickname: 'QA', permissions: PERMISSIONS }),
  );
}

function wrap(children: ReactElement) {
  return (
    <I18nProvider>
      <AntdLocaleProvider>
        <AntdApp>{children}</AntdApp>
      </AntdLocaleProvider>
    </I18nProvider>
  );
}

function renderRoute(path: string, language: 'zh-CN' | 'en-US') {
  seedSession(language);
  window.history.pushState({}, '', path);
  return render(wrap(<App />));
}

const routes = [
  { name: '项目列表', path: '/pm/', en: 'New project', zh: '新建项目' },
  { name: '项目概览', path: '/pm/project/1/overview', en: 'Total work items', zh: '工作项总数' },
  { name: 'Backlog', path: '/pm/project/1/backlog', en: 'New work item', zh: '新建工作项' },
  { name: '看板', path: '/pm/project/1/board', en: 'Add column', zh: '新增列' },
  { name: '迭代', path: '/pm/project/1/sprint', en: 'New sprint', zh: '新建迭代' },
  { name: '报表', path: '/pm/project/1/report', en: 'Burndown', zh: '燃尽' },
  { name: '设置', path: '/pm/project/1/setting', en: 'Add member', zh: '添加成员' },
  { name: '工作项详情', path: '/pm/project/1/item/9', en: 'Change status', zh: '状态流转' },
];

describe('项目管理语言', () => {
  it.each(routes)('$name 英文态整页零中文（含表头、占位符、aria 属性）', async (route) => {
    const { container } = renderRoute(route.path, 'en-US');
    await screen.findByText(route.en, undefined, { timeout: 5000 });
    const hits = cjkHits(container);
    expect(hits, `英文态仍有中文：${hits.join(' / ')}`).toEqual([]);
  });

  it.each(routes)('$name 中文态仍是中文（防止「一律英文」式假通过）', async (route) => {
    const { container } = renderRoute(route.path, 'zh-CN');
    await screen.findByText(route.zh, undefined, { timeout: 5000 });
    expect(/[\u4e00-\u9fff]/.test(container.textContent ?? '')).toBe(true);
  });

  it('新建工作项弹窗英文态零中文（antd 弹窗挂在 body portal）', async () => {
    renderRoute('/pm/project/1/backlog', 'en-US');
    fireEvent.click(await screen.findByText('New work item', undefined, { timeout: 5000 }));
    await screen.findAllByText('Parent item ID');
    const hits = cjkHits(document.body);
    expect(hits, `弹窗仍有中文：${hits.join(' / ')}`).toEqual([]);
  });

  it('添加成员弹窗英文态零中文', async () => {
    renderRoute('/pm/project/1/setting', 'en-US');
    fireEvent.click(await screen.findByText('Add member', undefined, { timeout: 5000 }));
    await screen.findAllByText('Project role');
    const hits = cjkHits(document.body);
    expect(hits, `弹窗仍有中文：${hits.join(' / ')}`).toEqual([]);
  });
});
