// 音乐中心的语言回归：9 条路由逐条断言英文态零中文，外加中文态与切换语言后重渲染。
//
// 取数全打桩、夹具值一律用英文：后端原样返回的数据（歌名、歌单名）不能被误判成
// 界面写死中文，否则断言会在「数据是中文」时假红、在「文案漏翻」时假绿。
// 判定同时扫 textContent 与 placeholder/title/aria-label 等属性——只扫文本会漏掉
// 输入框占位符这类「看得见却不在 textContent 里」的文案。

import { act, render, screen } from '@testing-library/react';
import { App as AntdApp } from 'antd';
import { PLATFORM_USER_KEY, UI_LANG_STORAGE_KEY, saveUiLang } from '@bluewhale/whale-auth';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import App from './App';
import { AntdLocaleProvider, I18nProvider } from './i18n';

const CJK = /[\u4e00-\u9fff]/;

// ---- 取数打桩：页面里出现的每一个接口都要给桩，缺一个就是运行期 TypeError ----
vi.mock('./api/music', () => ({
  getHome: vi.fn(),
  getMeta: vi.fn(),
  getCurrentAgreement: vi.fn(),
  acceptAgreement: vi.fn(),
  listTags: vi.fn(),
  pageArtists: vi.fn(),
  pageAlbums: vi.fn(),
  pagePublicSongs: vi.fn(),
  getPublicSong: vi.fn(),
  pageMySongs: vi.fn(),
  uploadSong: vi.fn(),
  updateMySong: vi.fn(),
  deleteMySong: vi.fn(),
  submitAppeal: vi.fn(),
  pageSongs: vi.fn(),
  getSong: vi.fn(),
  createSong: vi.fn(),
  updateSong: vi.fn(),
  deleteSong: vi.fn(),
  publishSong: vi.fn(),
  offlineSong: vi.fn(),
  takedownSong: vi.fn(),
  createArtist: vi.fn(),
  updateArtist: vi.fn(),
  deleteArtist: vi.fn(),
  createAlbum: vi.fn(),
  updateAlbum: vi.fn(),
  deleteAlbum: vi.fn(),
  publishAlbum: vi.fn(),
  offlineAlbum: vi.fn(),
  createTag: vi.fn(),
  updateTag: vi.fn(),
  deleteTag: vi.fn(),
  requestPlayTicket: vi.fn(),
  reportPlayProgress: vi.fn(),
  pagePlayHistory: vi.fn(),
  likeSong: vi.fn(),
  unlikeSong: vi.fn(),
  pageMyLikes: vi.fn(),
  createPlaylist: vi.fn(),
  updatePlaylist: vi.fn(),
  deletePlaylist: vi.fn(),
  pagePlaylists: vi.fn(),
  getPlaylist: vi.fn(),
  addPlaylistSong: vi.fn(),
  removePlaylistSong: vi.fn(),
  reorderPlaylist: vi.fn(),
  createOfficialPlaylist: vi.fn(),
  updateOfficialPlaylist: vi.fn(),
  deleteOfficialPlaylist: vi.fn(),
  pageOfficialPlaylists: vi.fn(),
  getHotChart: vi.fn(),
  getNewChart: vi.fn(),
  searchMusic: vi.fn(),
  submitComment: vi.fn(),
  pageComments: vi.fn(),
}));

import {
  getCurrentAgreement,
  getHome,
  getMeta,
  getPlaylist,
  getPublicSong,
  listTags,
  pageAlbums,
  pageArtists,
  pageComments,
  pageMyLikes,
  pageMySongs,
  pagePlayHistory,
  pagePlaylists,
  pagePublicSongs,
  requestPlayTicket,
  searchMusic,
} from './api/music';

// jsdom 没有媒体栈：用记录型替身替代 HTMLAudioElement，否则播放条一渲染就报
// "Not implemented: HTMLMediaElement.prototype.play"
class MockAudio {
  src = '';
  volume = 1;
  preload = '';
  paused = true;
  currentTime = 0;
  duration = NaN;
  play = vi.fn(async () => undefined);
  pause = vi.fn();
  addEventListener = vi.fn();
  removeEventListener = vi.fn();
}

vi.stubGlobal('Audio', MockAudio as unknown as typeof Audio);

/** 空分页 */
const emptyPage = { records: [], total: '0', size: '20', current: '1' };

/** 一条英文歌曲线目 */
const song = {
  id: 1,
  title: 'Morning light',
  subtitle: 'Acoustic version',
  artistId: 1,
  durationMs: 205000,
  visibility: 'PUBLIC' as const,
  playable: true,
  playCount: 12,
};

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.setItem(UI_LANG_STORAGE_KEY, 'en-US');
  // 权限走基座用户缓存；歌单页与上传页都靠它决定能不能渲染
  window.localStorage.setItem(
    PLATFORM_USER_KEY,
    JSON.stringify({
      userId: 1,
      username: 'qa',
      permissions: ['sys:music:browse', 'sys:music:upload', 'sys:music:playlist:own'],
    }),
  );

  vi.mocked(getHome).mockResolvedValue({});
  vi.mocked(listTags).mockResolvedValue([]);
  vi.mocked(pageArtists).mockResolvedValue(emptyPage);
  vi.mocked(pageAlbums).mockResolvedValue(emptyPage);
  vi.mocked(pagePublicSongs).mockResolvedValue(emptyPage);
  vi.mocked(pageMySongs).mockResolvedValue(emptyPage);
  vi.mocked(pagePlaylists).mockResolvedValue(emptyPage);
  vi.mocked(pageMyLikes).mockResolvedValue(emptyPage);
  vi.mocked(pagePlayHistory).mockResolvedValue(emptyPage);
  vi.mocked(pageComments).mockResolvedValue(emptyPage);
  vi.mocked(searchMusic).mockResolvedValue({
    keyword: '',
    type: 'ALL',
    total: 0,
    songTotal: 0,
    artistTotal: 0,
    albumTotal: 0,
    playlistTotal: 0,
  });
  vi.mocked(getPublicSong).mockResolvedValue(song);
  vi.mocked(getPlaylist).mockResolvedValue({
    id: 1,
    title: 'Morning mix',
    playlistType: 'USER',
    ownerId: 1,
    visibility: 'PUBLIC',
    songs: [{ ...song, sortNo: 1 }],
  });
  vi.mocked(getMeta).mockResolvedValue({
    service: 'whale-music',
    agreementVersion: 'v1',
    agreementTitle: 'Copyright Non-dispute Agreement',
    uploadEnabled: true,
    uploadMaxBytes: 20971520,
    audioFormats: ['mp3', 'flac'],
  });
  vi.mocked(getCurrentAgreement).mockResolvedValue({
    agreementVersion: 'v1',
    agreementTitle: 'Copyright Non-dispute Agreement',
    accepted: true,
    acceptedAt: '2026-01-01 10:00:00',
  });
  vi.mocked(requestPlayTicket).mockResolvedValue({
    ticket: 't-1',
    expiresIn: 120,
    songId: 1,
    title: 'Morning light',
    streamUrl: 'blob:stream-1',
    lyricText: '[00:01]First line',
  });
});

/** 在指定子路由渲染整个应用（App 自带 basename="/music" 的 BrowserRouter） */
function renderAt(path: string) {
  window.history.pushState({}, '', `/music${path}`);
  return render(
    <I18nProvider>
      <AntdLocaleProvider>
        <AntdApp>
          <App />
        </AntdApp>
      </AntdLocaleProvider>
    </I18nProvider>,
  );
}

/** 断言整页（含属性）零中文 */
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

describe('whale-music 语言回归', () => {
  it('中文态显示中文文案（确认 Provider 生效）', async () => {
    window.localStorage.setItem(UI_LANG_STORAGE_KEY, 'zh-CN');
    renderAt('/discover');
    expect(await screen.findByText('发现音乐')).toBeTruthy();
    expect(screen.getAllByText('音乐中心').length).toBeGreaterThan(0);
  });

  const routes: Array<{ path: string; anchor: string }> = [
    { path: '/discover', anchor: 'Discover music' },
    { path: '/library', anchor: 'Public library' },
    { path: '/playlist', anchor: 'Playlist plaza' },
    { path: '/playlist/1', anchor: 'Tracks' },
    { path: '/search', anchor: 'Enter a keyword to search songs, artists, albums and playlists' },
    { path: '/song/1', anchor: 'Back to library' },
    { path: '/upload', anchor: 'Upload a song' },
    { path: '/mine', anchor: 'My songs' },
    { path: '/my-music', anchor: 'My music' },
  ];

  it.each(routes)('英文态零中文：$path', async ({ path, anchor }) => {
    renderAt(path);
    expect((await screen.findAllByText(anchor)).length).toBeGreaterThan(0);
    expectNoChinese();
  });

  it('英文态零中文：播放条与歌词抽屉', async () => {
    renderAt('/playlist/1');
    expect(await screen.findAllByText('Tracks')).toBeTruthy();
    // 播放全部 → 挂上全局播放条（Audio 已打桩）
    const buttons = await screen.findAllByRole('button', { name: 'Play all' });
    act(() => {
      buttons[0].click();
    });
    expect((await screen.findAllByText('Lyrics')).length).toBeGreaterThan(0);
    expect(await screen.findByText('Queue (1)')).toBeTruthy();
    expectNoChinese();
  });

  it('切换语言后重新渲染（模块级常量不得冻住文案）', async () => {
    window.localStorage.setItem(UI_LANG_STORAGE_KEY, 'zh-CN');
    renderAt('/playlist');
    // Tabs 标签与表格标题同文，必须用 findAllByText（findByText 会因歧义直接失败）
    expect((await screen.findAllByText('歌单广场')).length).toBeGreaterThan(0);

    act(() => saveUiLang('en-US'));
    expect((await screen.findAllByText('Playlist plaza')).length).toBeGreaterThan(0);
    expectNoChinese();
  });
});
