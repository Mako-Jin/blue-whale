// 论坛语言回归：英文态逐页断言零中文，并验证切语言后文案即时跟随。
//
// 取数全打桩、夹具值一律英文：后端原样返回的版块名/帖子标题若写成中文，
// 会被误判成界面写死中文。断言同时扫 textContent 与 placeholder/title/
// aria-label/alt——只扫文本会漏掉不在 textContent 里的可见文案。

import { fireEvent, render, screen } from '@testing-library/react';
import { App as AntdApp } from 'antd';
import { PLATFORM_USER_KEY, UI_LANG_STORAGE_KEY } from '@bluewhale/whale-auth';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import App from './App';
import { useI18n } from './i18n';
import * as forumApi from './api/forum';

const CJK = /[\u4e00-\u9fff]/;

// 页面里出现的每个接口都要给桩；缺一个就是运行期 TypeError，不是文案问题。
vi.mock('./api/forum', () => ({
  fetchForumMeta: vi.fn(),
  fetchBoards: vi.fn(),
  fetchThreads: vi.fn(),
  fetchThread: vi.fn(),
  createThread: vi.fn(),
  fetchPosts: vi.fn(),
  createPost: vi.fn(),
  fetchAuditPage: vi.fn(),
  passAudit: vi.fn(),
  rejectAudit: vi.fn(),
  fetchReports: vi.fn(),
  handleReport: vi.fn(),
  submitReport: vi.fn(),
  fetchSensitiveWords: vi.fn(),
  saveSensitiveWord: vi.fn(),
  deleteSensitiveWord: vi.fn(),
  reloadSensitiveWords: vi.fn(),
  flushNotify: vi.fn(),
  addReaction: vi.fn(),
  cancelReaction: vi.fn(),
  fetchMyReaction: vi.fn(),
  fetchMyCollections: vi.fn(),
  fetchHot: vi.fn(),
  refreshHot: vi.fn(),
  fetchProfile: vi.fn(),
  fetchMyThreads: vi.fn(),
  fetchMyPosts: vi.fn(),
  fetchFollowState: vi.fn(),
  addFollow: vi.fn(),
  removeFollow: vi.fn(),
  fetchMyFollows: vi.fn(),
  fetchMyFeed: vi.fn(),
  updateThread: vi.fn(),
  uploadAppealMaterial: vi.fn(),
  submitAppeal: vi.fn(),
  fetchMyAppeals: vi.fn(),
  fetchAdminAppeals: vi.fn(),
  handleAppeal: vi.fn(),
  fetchAppealMaterialPreview: vi.fn(),
  fetchMyExp: vi.fn(),
  searchThreads: vi.fn(),
  fetchTags: vi.fn(),
  fetchSearchStatus: vi.fn(),
  reindexSearch: vi.fn(),
  reconcileCounts: vi.fn(),
}));

const emptyPage = { records: [], total: 0, size: 20, current: 1 };
const board = {
  id: 'b1',
  code: 'general',
  name: 'General',
  description: 'Board description',
  parentId: null,
  visibility: 'PUBLIC',
  auditMode: 0,
  postPolicy: 'PUBLIC',
  sortNo: 1,
  status: 1,
};
const thread = {
  id: 't1',
  boardId: 'b1',
  threadNo: 'T-1',
  threadType: 'NORMAL',
  title: 'Hello thread',
  summary: 'A short summary',
  authorId: 'u1',
  anonymous: 0,
  status: 'PUBLISHED',
  pinned: 0,
  essence: 0,
  replyCount: 1,
  viewCount: 10,
  likeCount: 3,
  collectCount: 1,
  publishTime: '2026-01-01 10:00:00',
  lastReplyTime: '2026-01-02 10:00:00',
};

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.setItem(UI_LANG_STORAGE_KEY, 'en-US');
  window.localStorage.setItem(
    PLATFORM_USER_KEY,
    JSON.stringify({
      userId: 'u1',
      username: 'qa',
      permissions: [
        'sys:forum:thread:add',
        'sys:forum:thread:edit',
        'sys:forum:post:add',
        'sys:forum:reaction:use',
        'sys:forum:manage:audit',
        'sys:forum:manage:dispose',
        'sys:forum:manage:ops',
      ],
    }),
  );

  // 默认全部返回空页，再对用到的接口给具体夹具。
  for (const api of Object.values(forumApi)) {
    if (typeof api === 'function') {
      (api as ReturnType<typeof vi.fn>).mockResolvedValue(emptyPage as never);
    }
  }
  vi.mocked(forumApi.fetchBoards).mockResolvedValue([board] as never);
  vi.mocked(forumApi.fetchMyExp).mockResolvedValue({ total: 12, recent: [] } as never);
  vi.mocked(forumApi.fetchThreads).mockResolvedValue({ ...emptyPage, records: [thread] } as never);
  vi.mocked(forumApi.searchThreads).mockResolvedValue(emptyPage as never);
  vi.mocked(forumApi.fetchThread).mockResolvedValue({
    ...thread,
    content: '<p>Body</p>',
    tags: 'alpha,beta',
    nextFloor: 3,
    editable: true,
    deletable: false,
    liked: false,
    collected: false,
    createTime: thread.publishTime,
  } as never);
  vi.mocked(forumApi.fetchPosts).mockResolvedValue({
    ...emptyPage,
    records: [
      {
        id: 'p1',
        floor: 2,
        authorId: 'u2',
        anonymous: 0,
        content: '<p>Reply</p>',
        likeCount: 0,
        createTime: '2026-01-02 10:00:00',
        quoted: null,
      },
    ],
  } as never);
  vi.mocked(forumApi.fetchHot).mockResolvedValue([
    {
      rankNo: 1,
      threadId: 't1',
      boardId: 'b1',
      title: 'Hello thread',
      summary: 'A short summary',
      authorId: 'u1',
      replyCount: 1,
      likeCount: 3,
      viewCount: 10,
      score: '99.0',
      snapshotTime: '2026-01-02 10:00:00',
    },
  ] as never);
  vi.mocked(forumApi.fetchProfile).mockResolvedValue({
    userId: 'u1',
    level: 2,
    levelName: 'Level 2',
    nextLevelExp: 20,
    expTotal: 12,
    threadCount: 1,
    likeCount: 3,
    essenceCount: 0,
    banned: false,
    banType: null,
    banUntil: null,
  } as never);
  vi.mocked(forumApi.fetchFollowState).mockResolvedValue({ following: false } as never);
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

import { I18nProvider as Provider, AntdLocaleProvider as LocaleProvider } from './i18n';

function renderForum() {
  return render(
    <Provider>
      <LocaleProvider>
        <AntdApp>
          <LangSwitch />
          <App />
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

describe('whale-forum 语言回归', () => {
  it('中文态显示中文文案（确认 Provider 生效）', async () => {
    window.localStorage.setItem(UI_LANG_STORAGE_KEY, 'zh-CN');
    renderForum();
    expect(await screen.findByText('鲸议台')).toBeTruthy();
  });

  it('英文态逐页零中文（含详情页与管理台）', async () => {
    renderForum();
    expect((await screen.findAllByText('General')).length).toBeGreaterThan(0);
    expectNoChinese();

    // 列表 → 详情 → 返回。
    // 用 findAllByText 等帖子列表落地：版块渲染完 ≠ 帖子也回来了（两次取数是分开的），
    // 同步 getAllByText 在慢机器上会撞空列表——CI 上就是这么红的。
    fireEvent.click((await screen.findAllByText('Hello thread'))[0]);
    expect(await screen.findByText('All replies (1)')).toBeTruthy();
    expectNoChinese();
    fireEvent.click(screen.getByRole('button', { name: '← Back to list' }));
    expect((await screen.findAllByText('Hello thread')).length).toBeGreaterThan(0);

    // 各导航页
    const pages: Array<[string, string]> = [
      ['Hot chart', 'Hot chart · Last 7 days'],
      ['Discover', 'Featured'],
      ['Mine', 'My threads'],
      ['My collections', 'My collections (0)'],
      ['Admin', 'Forum administration'],
    ];
    for (const [nav, anchor] of pages) {
      fireEvent.click(screen.getByRole('button', { name: nav }));
      expect(await screen.findByText(anchor)).toBeTruthy();
      expectNoChinese();
    }
  });

  it('切换语言后界面文案即时跟随', async () => {
    renderForum();
    expect(await screen.findByText('Whale Forum')).toBeTruthy();
    fireEvent.click(screen.getByTestId('lang-switch'));
    expect(await screen.findByText('鲸议台')).toBeTruthy();
    fireEvent.click(screen.getByTestId('lang-switch'));
    expect(await screen.findByText('Whale Forum')).toBeTruthy();
  });
});
