// 文档语言回归：英文态逐页断言零中文，并验证切语言后文案即时跟随。
//
// 取数全打桩、夹具值一律英文：后端原样返回的标题/空间名若写成中文，
// 会被误判成界面写死中文。断言同时扫 textContent 与 placeholder/title/
// aria-label/alt——只扫文本会漏掉不在 textContent 里的可见文案。

import type { ReactNode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { App as AntdApp } from 'antd';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { PLATFORM_USER_KEY, UI_LANG_STORAGE_KEY } from '@bluewhale/whale-auth';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import DocLayout from './layout/DocLayout';
import SpaceList from './pages/SpaceList';
import Workspace from './pages/Workspace';
import SearchPage from './pages/SearchPage';
import FavoritesPage from './pages/FavoritesPage';
import TemplatesPage from './pages/TemplatesPage';
import SharedPage from './pages/SharedPage';
import { I18nProvider as Provider, AntdLocaleProvider as LocaleProvider, useI18n } from './i18n';
import { aclApi } from './api/acl';
import { attachmentApi } from './api/attachment';
import { commentApi } from './api/comment';
import { docApi } from './api/doc';
import { insightApi } from './api/insight';
import { pageApi } from './api/page';
import { recycleApi } from './api/recycle';
import { searchApi } from './api/search';
import { shareApi } from './api/share';
import { spaceApi } from './api/space';
import { starApi } from './api/star';
import { tagApi } from './api/tag';
import { templateApi } from './api/template';
import { versionApi } from './api/version';

const CJK = /[\u4e00-\u9fff]/;

// 页面里出现的每个接口都要给桩；缺一个就是运行期 TypeError，不是文案问题。
vi.mock('./api/acl', () => ({ aclApi: { get: vi.fn(), update: vi.fn() } }));
vi.mock('./api/attachment', () => ({
  attachmentApi: { list: vi.fn(), upload: vi.fn(), remove: vi.fn(), download: vi.fn() },
}));
vi.mock('./api/comment', () => ({
  commentApi: {
    list: vi.fn(),
    create: vi.fn(),
    resolve: vi.fn(),
    remove: vi.fn(),
    unread: vi.fn(),
    markRead: vi.fn(),
  },
}));
vi.mock('./api/doc', () => ({ docApi: { meta: vi.fn() } }));
vi.mock('./api/insight', () => ({
  insightApi: { activity: vi.fn(), backlinks: vi.fn(), recent: vi.fn() },
}));
vi.mock('./api/page', () => ({
  pageApi: {
    tree: vi.fn(),
    detail: vi.fn(),
    bySlug: vi.fn(),
    create: vi.fn(),
    save: vi.fn(),
    updateTitle: vi.fn(),
    remove: vi.fn(),
    move: vi.fn(),
    publish: vi.fn(),
    archive: vi.fn(),
    restore: vi.fn(),
    duplicate: vi.fn(),
    submitApproval: vi.fn(),
    approval: vi.fn(),
  },
}));
vi.mock('./api/recycle', () => ({
  recycleApi: { page: vi.fn(), restore: vi.fn(), purge: vi.fn(), clear: vi.fn() },
}));
vi.mock('./api/search', () => ({ searchApi: { search: vi.fn() } }));
vi.mock('./api/share', () => ({
  shareApi: { list: vi.fn(), create: vi.fn(), revoke: vi.fn(), resolve: vi.fn() },
  shareUrl: (path: string) => `http://localhost${path}`,
}));
vi.mock('./api/space', () => ({
  spaceApi: {
    page: vi.fn(),
    my: vi.fn(),
    detail: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    archive: vi.fn(),
    members: vi.fn(),
    addMembers: vi.fn(),
    updateMember: vi.fn(),
    removeMember: vi.fn(),
  },
}));
vi.mock('./api/star', () => ({ starApi: { toggle: vi.fn(), page: vi.fn() } }));
vi.mock('./api/tag', () => ({
  tagApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    pageTags: vi.fn(),
    updatePageTags: vi.fn(),
  },
}));
vi.mock('./api/template', () => ({
  templateApi: {
    list: vi.fn(),
    detail: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    apply: vi.fn(),
  },
}));
vi.mock('./api/version', () => ({
  versionApi: { page: vi.fn(), detail: vi.fn(), manual: vi.fn(), restore: vi.fn() },
}));
vi.mock('./api/transfer', () => ({
  transferApi: { exportPage: vi.fn(), importPage: vi.fn() },
  downloadBlob: vi.fn(),
}));
vi.mock('./api/assistant', () => ({ askDocAssistant: vi.fn() }));
// 协作 provider 只在 meta.collabEnabled 时创建；ticket 接口仍要存在
vi.mock('./api/collab', () => ({
  collabApi: { ticket: vi.fn() },
  buildCollabWsUrl: () => 'ws://localhost/doc/ws',
}));

const PERMISSIONS = [
  'sys:doc:space:add',
  'sys:doc:space:list',
  'sys:doc:page:add',
  'sys:doc:page:publish',
  'sys:doc:page:archive',
  'sys:doc:page:delete',
  'sys:doc:page:edit',
  'sys:doc:page:acl',
  'sys:doc:member:list',
  'sys:doc:share:manage',
  'sys:doc:export',
  'sys:doc:import',
  'sys:doc:template:manage',
  'sys:doc:comment:add',
  'sys:doc:comment:manage',
  'sys:doc:tag:manage',
  'sys:doc:version:restore',
  'sys:doc:attachment:manage',
  'sys:agent:chat',
];

const space = {
  id: 1,
  spaceKey: 'product-docs',
  name: 'Product docs',
  description: 'Team handbook',
  icon: '',
  visibility: 'PUBLIC',
  ownerId: 1,
  status: 1,
  memberRole: 'OWNER',
  memberCount: 3,
  createTime: '2026-01-01T10:00:00Z',
  updateTime: '2026-01-02T10:00:00Z',
};

const pageDetail = {
  id: 10,
  spaceId: 1,
  spaceName: 'Product docs',
  spaceVisibility: 'PUBLIC',
  parentId: 0,
  title: 'Release notes',
  slug: 'release-notes',
  pageType: 'PAGE',
  contentJson: JSON.stringify({ type: 'doc', content: [{ type: 'paragraph' }] }),
  status: 'DRAFT',
  revision: 3,
  sortNo: 0,
  authorId: 1,
  lastEditorId: 1,
  canEdit: true,
  canComment: true,
  canManage: true,
  starred: false,
  breadcrumb: [{ id: 10, title: 'Release notes' }],
  createTime: '2026-01-01T10:00:00Z',
  updateTime: '2026-01-02T10:00:00Z',
};

const treeNode = {
  id: 10,
  parentId: 0,
  title: 'Release notes',
  slug: 'release-notes',
  pageType: 'PAGE',
  status: 'DRAFT',
  sortNo: 0,
  children: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.setItem(UI_LANG_STORAGE_KEY, 'en-US');
  window.localStorage.setItem(
    PLATFORM_USER_KEY,
    JSON.stringify({ userId: 1, username: 'qa', nickname: 'QA', permissions: PERMISSIONS }),
  );

  vi.mocked(spaceApi.page).mockResolvedValue({
    records: [space],
    total: 1,
    current: 1,
    size: 12,
  } as never);
  vi.mocked(spaceApi.my).mockResolvedValue([space] as never);
  vi.mocked(spaceApi.detail).mockResolvedValue(space as never);
  vi.mocked(spaceApi.members).mockResolvedValue([] as never);
  vi.mocked(pageApi.tree).mockResolvedValue([treeNode] as never);
  vi.mocked(pageApi.detail).mockResolvedValue(pageDetail as never);
  vi.mocked(docApi.meta).mockResolvedValue({
    service: 'whale-doc',
    tenantId: 1,
    userId: 1,
    collabEnabled: false,
    approvalEnabled: false,
    contentMaxBytes: 1024,
    contentTextMaxBytes: 1024,
    attachmentMaxBytes: 1024,
    maxDepth: 5,
  } as never);
  vi.mocked(insightApi.recent).mockResolvedValue([
    {
      pageId: 10,
      title: 'Release notes',
      spaceId: 1,
      spaceName: 'Product docs',
      slug: 'release-notes',
      visitedAt: '2026-01-02T10:00:00Z',
    },
  ] as never);
  vi.mocked(insightApi.backlinks).mockResolvedValue([] as never);
  vi.mocked(insightApi.activity).mockResolvedValue({
    records: [],
    total: 0,
    current: 1,
    size: 20,
  } as never);
  vi.mocked(commentApi.list).mockResolvedValue([] as never);
  vi.mocked(commentApi.unread).mockResolvedValue({ unread: 0, lastReadCommentId: 0 } as never);
  vi.mocked(commentApi.markRead).mockResolvedValue({ unread: 0, lastReadCommentId: 0 } as never);
  vi.mocked(tagApi.list).mockResolvedValue([] as never);
  vi.mocked(tagApi.pageTags).mockResolvedValue([] as never);
  vi.mocked(versionApi.page).mockResolvedValue({
    records: [],
    total: 0,
    current: 1,
    size: 10,
  } as never);
  vi.mocked(attachmentApi.list).mockResolvedValue([] as never);
  vi.mocked(aclApi.get).mockResolvedValue({ pageId: 10, restricted: false, items: [] } as never);
  vi.mocked(shareApi.list).mockResolvedValue([] as never);
  vi.mocked(shareApi.resolve).mockResolvedValue(pageDetail as never);
  vi.mocked(recycleApi.page).mockResolvedValue({
    records: [],
    total: 0,
    current: 1,
    size: 10,
  } as never);
  vi.mocked(searchApi.search).mockResolvedValue({
    records: [],
    total: 0,
    current: 1,
    size: 10,
  } as never);
  vi.mocked(starApi.page).mockResolvedValue({
    records: [
      {
        pageId: 10,
        spaceId: 1,
        spaceName: 'Product docs',
        title: 'Release notes',
        slug: 'release-notes',
        status: 'PUBLISHED',
        starredAt: '2026-01-02T10:00:00Z',
        updateTime: '2026-01-02T10:00:00Z',
      },
    ],
    total: 1,
    current: 1,
    size: 10,
  } as never);
  vi.mocked(templateApi.list).mockResolvedValue([
    {
      id: 5,
      spaceId: 0,
      name: 'Review notes',
      description: 'Template for reviews',
      pageType: 'PAGE',
      icon: '',
      status: 1,
      sortNo: 0,
      createTime: '2026-01-01T10:00:00Z',
      updateTime: '2026-01-02T10:00:00Z',
    },
  ] as never);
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

/** 逐页渲染：把页面挂到带初始路由的 MemoryRouter */
function renderPage(path: string, element: ReactNode, pattern = path) {
  return render(
    <Provider>
      <LocaleProvider>
        <AntdApp>
          <LangSwitch />
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route element={<DocLayout />}>
                <Route path={pattern} element={element} />
              </Route>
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

describe('whale-doc 语言回归', () => {
  const pages: Array<[string, string, string, ReactNode]> = [
    ['/spaces', '/spaces', 'All spaces', <SpaceList />],
    ['/space/1?pageId=10', '/space/:spaceId', 'Recently visited', <Workspace />],
    ['/search', '/search', 'Type a keyword to start searching', <SearchPage />],
    ['/favorites', '/favorites', 'My favorites', <FavoritesPage />],
    ['/templates', '/templates', 'Document templates', <TemplatesPage />],
    ['/share/abc', '/share/:token', 'Read-only share', <SharedPage />],
  ];

  it('中文态显示中文文案（确认 Provider 生效）', async () => {
    window.localStorage.setItem(UI_LANG_STORAGE_KEY, 'zh-CN');
    renderPage('/spaces', <SpaceList />);
    expect(await screen.findByText('文档中心')).toBeTruthy();
  });

  it.each(pages)('英文态零中文：%s', async (path, pattern, anchor, element) => {
    renderPage(path, element, pattern);
    expect((await screen.findAllByText(anchor)).length).toBeGreaterThan(0);
    expectNoChinese();
  });

  it('切换语言后界面文案即时跟随', async () => {
    renderPage('/spaces', <SpaceList />);
    expect(await screen.findByText('All spaces')).toBeTruthy();
    fireEvent.click(screen.getByTestId('lang-switch'));
    expect(await screen.findByText('全部空间')).toBeTruthy();
    fireEvent.click(screen.getByTestId('lang-switch'));
    expect(await screen.findByText('All spaces')).toBeTruthy();
  });

  // 工具栏只在 TipTap 编辑器真正挂载后才渲染，这条同时守住「编辑器没起来」的假绿
  it('编辑器工具栏的 aria 文案跟随语言', async () => {
    renderPage('/space/1?pageId=10', <Workspace />, '/space/:spaceId');
    expect(await screen.findByLabelText('Bold')).toBeTruthy();
    expect(await screen.findByText('Save')).toBeTruthy();
    fireEvent.click(screen.getByTestId('lang-switch'));
    expect(await screen.findByLabelText(/加\s*粗/)).toBeTruthy();
    expect((await screen.findAllByText(/保\s*存/)).length).toBeGreaterThan(0);
  });
});
