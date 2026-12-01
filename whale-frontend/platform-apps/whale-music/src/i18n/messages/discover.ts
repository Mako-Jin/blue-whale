// 发现首页：热门 / 新歌 / 官方歌单 / 热门标签。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const discoverMessages = defineMessages(
  {
    'discover.title': '发现音乐',
    'discover.subtitle': '热门推荐、最新上架与官方歌单，点击歌曲即可播放',
    'discover.hotSongs': '热门歌曲',
    'discover.newSongs': '新歌上架',
    'discover.officialPlaylists': '官方歌单',
    'discover.hotTags': '热门标签',
    'discover.emptySongs': '暂无歌曲',
    'discover.emptyPlaylists': '暂无官方歌单',
    'discover.emptyTags': '暂无标签',
    'discover.notPlayable': '不可播',
    'discover.playlistMeta': '{count} 首 · 官方歌单',
    'discover.coverFallback': '歌',
  },
  {
    'discover.title': 'Discover music',
    'discover.subtitle':
      'Trending tracks, latest releases and official playlists — click a song to play it',
    'discover.hotSongs': 'Trending songs',
    'discover.newSongs': 'New releases',
    'discover.officialPlaylists': 'Official playlists',
    'discover.hotTags': 'Popular tags',
    'discover.emptySongs': 'No songs yet',
    'discover.emptyPlaylists': 'No official playlist yet',
    'discover.emptyTags': 'No tags yet',
    'discover.notPlayable': 'Unavailable',
    'discover.playlistMeta': '{count} songs · Official playlist',
    'discover.coverFallback': 'M',
  },
);
