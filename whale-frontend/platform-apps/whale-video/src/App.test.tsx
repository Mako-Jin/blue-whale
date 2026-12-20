// 视频语言回归：英文态逐页断言零中文，并验证切语言后文案即时跟随。
//
// 取数全打桩、夹具值一律英文：后端原样返回的标题/分类名若写成中文，
// 会被误判成界面写死中文。断言同时扫 textContent 与 placeholder/title/
// aria-label/alt——只扫文本会漏掉不在 textContent 里的可见文案。

import type { ReactNode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { App as AntdApp } from 'antd';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { PLATFORM_USER_KEY, UI_LANG_STORAGE_KEY } from '@bluewhale/whale-auth';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import VideoLayout from './layout/VideoLayout';
import HomePage from './pages/HomePage';
import ShortsPage from './pages/ShortsPage';
import ShortDetailPage from './pages/ShortDetailPage';
import VideosPage from './pages/VideosPage';
import VideoDetailPage from './pages/VideoDetailPage';
import SeriesDetailPage from './pages/SeriesDetailPage';
import MoviesPage from './pages/MoviesPage';
import MovieDetailPage from './pages/MovieDetailPage';
import CollectionDetailPage from './pages/CollectionDetailPage';
import UploadPage from './pages/UploadPage';
import MinePage from './pages/MinePage';
import { I18nProvider as Provider, AntdLocaleProvider as LocaleProvider, useI18n } from './i18n';
import * as videoApi from './api/video';

const CJK = /[\u4e00-\u9fff]/;

// 页面里出现的每个接口都要给桩；缺一个就是运行期 TypeError，不是文案问题。
vi.mock('./api/video', () => ({
  fetchMeta: vi.fn(),
  fetchHome: vi.fn(),
  fetchShortFeed: vi.fn(),
  fetchShortDetail: vi.fn(),
  fetchVideoPage: vi.fn(),
  fetchVideoDetail: vi.fn(),
  fetchMoviePage: vi.fn(),
  fetchMovieDetail: vi.fn(),
  fetchCollectionPage: vi.fn(),
  fetchCollectionDetail: vi.fn(),
  fetchRankings: vi.fn(),
  fetchSeriesPage: vi.fn(),
  fetchSeriesDetail: vi.fn(),
  fetchCategories: vi.fn(),
  fetchTags: vi.fn(),
  searchContent: vi.fn(),
  createPlayTicket: vi.fn(),
  createPlayTickets: vi.fn(),
  buildStreamUrl: vi.fn(),
  buildCoverUrl: vi.fn(),
  buildCollectionCoverUrl: vi.fn(),
  buildMoviePosterUrl: vi.fn(),
  buildSeriesCoverUrl: vi.fn(),
  reportProgress: vi.fn(),
  fetchHistory: vi.fn(),
  deleteHistory: vi.fn(),
  likeContent: vi.fn(),
  favoriteContent: vi.fn(),
  fetchMyLikes: vi.fn(),
  fetchMyFavorites: vi.fn(),
  fetchComments: vi.fn(),
  submitComment: vi.fn(),
  likeComment: vi.fn(),
  fetchDeclaration: vi.fn(),
  acceptDeclaration: vi.fn(),
  fetchMyShorts: vi.fn(),
  fetchMyVideos: vi.fn(),
  fetchOwnerContent: vi.fn(),
  createShortVideo: vi.fn(),
  createVideo: vi.fn(),
  updateShortVideo: vi.fn(),
  updateVideo: vi.fn(),
  deleteShortVideo: vi.fn(),
  deleteVideo: vi.fn(),
  publishShortVideo: vi.fn(),
  offlineShortVideo: vi.fn(),
  publishVideo: vi.fn(),
  offlineVideo: vi.fn(),
  parseEntityId: vi.fn(),
}));

vi.mock('./api/file', () => ({
  uploadFile: vi.fn(),
  uploadVideoFile: vi.fn(),
  readVideoMetadata: vi.fn(),
}));

const content = (id: number, title: string) => ({
  id,
  contentType: 'SHORT_VIDEO' as const,
  title,
  subtitle: 'A subtitle',
  description: 'A description',
  durationMs: 15000,
  creatorId: 1,
  creatorName: 'Creator One',
  visibility: 'PUBLIC' as const,
  playCount: 120,
  likeCount: 12,
  favoriteCount: 3,
  commentCount: 2,
  tags: ['alpha'],
  coverUrl: '',
  playable: false,
  publishedAt: '2026-01-01T10:00:00Z',
});

const page = (records: unknown[] = []) => ({
  records,
  total: records.length,
  current: 1,
  size: 12,
});

const detail = (title: string) => ({
  ...content(1, title),
  commentable: false,
  liked: false,
  favorited: false,
});

const meta = {
  service: 'whale-video',
  tenantId: 1,
  declarationVersion: 'v1',
  declarationTitle: 'Declaration',
  uploadEnabled: true,
  contentTypes: ['SHORT_VIDEO', 'VIDEO'],
  shortMaxBytes: 52428800,
  videoMaxBytes: 524288000,
  movieMaxBytes: 2147483648,
  playTicketTtlSeconds: 300,
  playTicketRefreshSeconds: 240,
  commentPreAudit: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.setItem(UI_LANG_STORAGE_KEY, 'en-US');
  window.localStorage.setItem(
    PLATFORM_USER_KEY,
    JSON.stringify({
      userId: '1',
      username: 'qa',
      permissions: [
        'sys:video:browse',
        'sys:video:like',
        'sys:video:favorite',
        'sys:video:comment:create',
        'sys:video:upload',
      ],
    }),
  );

  for (const api of Object.values(videoApi)) {
    if (typeof api === 'function') {
      (api as ReturnType<typeof vi.fn>).mockResolvedValue(page() as never);
    }
  }
  vi.mocked(videoApi.fetchMeta).mockResolvedValue(meta as never);
  vi.mocked(videoApi.fetchHome).mockResolvedValue({
    shorts: [content(1, 'Hello short')],
    videos: [content(2, 'Hello video')],
    movies: [content(3, 'Hello movie')],
    categories: [],
    tags: [],
  } as never);
  vi.mocked(videoApi.fetchCategories).mockResolvedValue([] as never);
  vi.mocked(videoApi.fetchTags).mockResolvedValue([] as never);
  vi.mocked(videoApi.fetchShortFeed).mockResolvedValue({
    records: [],
    nextCursor: undefined,
    hasMore: false,
  } as never);
  vi.mocked(videoApi.fetchShortDetail).mockResolvedValue(detail('Hello short') as never);
  vi.mocked(videoApi.fetchVideoDetail).mockResolvedValue(detail('Hello video') as never);
  vi.mocked(videoApi.fetchMovieDetail).mockResolvedValue(detail('Hello movie') as never);
  vi.mocked(videoApi.fetchSeriesDetail).mockResolvedValue({
    ...content(9, 'Hello series'),
    episodeCount: 1,
    episodes: [],
  } as never);
  vi.mocked(videoApi.fetchCollectionDetail).mockResolvedValue({
    id: 8,
    title: 'Hello collection',
    itemCount: 0,
    items: [],
    publishState: 'PUBLISHED',
  } as never);
  vi.mocked(videoApi.fetchSeriesPage).mockResolvedValue(page() as never);
  vi.mocked(videoApi.fetchCollectionPage).mockResolvedValue(page() as never);
  vi.mocked(videoApi.fetchRankings).mockResolvedValue({ hot: [], latest: [] } as never);
  vi.mocked(videoApi.parseEntityId).mockImplementation((raw: string | undefined | null) => {
    const id = raw?.trim() ?? '';
    return /^\d+$/.test(id) && !/^0+$/.test(id) ? id : null;
  });
  vi.mocked(videoApi.createPlayTickets).mockResolvedValue({
    tickets: [],
    rejectedContentIds: [],
  } as never);
  vi.mocked(videoApi.createPlayTicket).mockResolvedValue({
    ticket: 'stub',
    expiresIn: 300,
    refreshIn: 240,
    contentId: 1,
    contentType: 'SHORT_VIDEO',
    title: 'Stub',
    streamUrl: 'http://localhost/stream',
  } as never);
  vi.mocked(videoApi.fetchComments).mockResolvedValue({
    records: [],
    total: 0,
    current: 1,
    size: 20,
  } as never);
  vi.mocked(videoApi.fetchDeclaration).mockResolvedValue({
    version: 'v1',
    title: 'Declaration',
    text: 'Declaration text',
    accepted: true,
  } as never);
  vi.mocked(videoApi.fetchMyShorts).mockResolvedValue(page() as never);
  vi.mocked(videoApi.fetchMyVideos).mockResolvedValue(page() as never);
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

/** 逐页渲染：把页面挂到带初始路由的 MemoryRouter，详情页带上 id 参数 */
function renderPage(path: string, element: ReactNode, pattern = path) {
  return render(
    <Provider>
      <LocaleProvider>
        <AntdApp>
          <LangSwitch />
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route element={<VideoLayout />}>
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

describe('whale-video 语言回归', () => {
  const pages: Array<[string, string, string, ReactNode]> = [
    ['/home', '/home', 'Video Platform', <HomePage />],
    ['/shorts', '/shorts', 'All categories', <ShortsPage />],
    ['/shorts/1', '/shorts/:id', 'Hello short', <ShortDetailPage />],
    ['/videos', '/videos', 'All videos', <VideosPage />],
    ['/videos/1', '/videos/:id', 'Hello video', <VideoDetailPage />],
    ['/series/9', '/series/:id', 'Hello series', <SeriesDetailPage />],
    ['/movies', '/movies', 'Movie library', <MoviesPage />],
    ['/movies/1', '/movies/:id', 'Hello movie', <MovieDetailPage />],
    ['/collections/8', '/collections/:id', 'Hello collection', <CollectionDetailPage />],
    ['/upload', '/upload', 'Upload content', <UploadPage />],
    ['/mine', '/mine', 'My shorts', <MinePage />],
  ];

  it('中文态显示中文文案（确认 Provider 生效）', async () => {
    window.localStorage.setItem(UI_LANG_STORAGE_KEY, 'zh-CN');
    renderPage('/home', <HomePage />);
    expect(await screen.findByText('视频中心')).toBeTruthy();
  });

  it.each(pages)('英文态零中文：%s', async (path, pattern, anchor, element) => {
    renderPage(path, element, pattern);
    expect((await screen.findAllByText(anchor)).length).toBeGreaterThan(0);
    expectNoChinese();
  });

  it('切换语言后界面文案即时跟随', async () => {
    renderPage('/home', <HomePage />);
    expect(await screen.findByText('Video Platform')).toBeTruthy();
    fireEvent.click(screen.getByTestId('lang-switch'));
    expect(await screen.findByText('视频平台')).toBeTruthy();
    fireEvent.click(screen.getByTestId('lang-switch'));
    expect(await screen.findByText('Video Platform')).toBeTruthy();
  });
});
