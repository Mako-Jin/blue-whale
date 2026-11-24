// 我的音乐页：收藏 / 最近播放 / 我的歌单。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const myMusicMessages = defineMessages(
  {
    'myMusic.title': '我的音乐',
    'myMusic.tab.likes': '我的收藏（{count}）',
    'myMusic.tab.history': '最近播放（{count}）',
    'myMusic.tab.playlists': '我的歌单（{count}）',
    'myMusic.emptyLikes': '还没有收藏歌曲，去曲库逛逛吧',
    'myMusic.emptyHistory': '暂无播放记录',
    'myMusic.emptyPlaylists': '还没有歌单，去歌单页创建一个吧',
    'myMusic.open': '打开',
    'myMusic.offline': '已下架',
    'myMusic.songFallback': '歌曲 {id}',
    'myMusic.itemMeta': '时长 {duration} · 播放 {count} 次',
    'myMusic.historyMeta': '播放于 {time} · 进度 {seconds}s',
    'myMusic.playlistMeta': '{count} 首歌曲',
  },
  {
    'myMusic.title': 'My music',
    'myMusic.tab.likes': 'Liked ({count})',
    'myMusic.tab.history': 'Recently played ({count})',
    'myMusic.tab.playlists': 'My playlists ({count})',
    'myMusic.emptyLikes': 'No liked songs yet — browse the library',
    'myMusic.emptyHistory': 'No play history yet',
    'myMusic.emptyPlaylists': 'No playlists yet — create one on the playlist page',
    'myMusic.open': 'Open',
    'myMusic.offline': 'Offline',
    'myMusic.songFallback': 'Song {id}',
    'myMusic.itemMeta': 'Duration {duration} · {count} plays',
    'myMusic.historyMeta': 'Played at {time} · progress {seconds}s',
    'myMusic.playlistMeta': '{count} songs',
  },
);
