// 站内搜索：歌曲 / 歌手 / 专辑 / 歌单分组结果，含加载态与空态

import {
  App,
  Button,
  Card,
  Empty,
  Input,
  List,
  Skeleton,
  Space,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  searchMusic,
  type AlbumView,
  type ArtistView,
  type PlaylistView,
  type PublicSongView,
  type SearchResultView,
  type SearchType,
} from '../api/music';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';
import type { MessageKey } from '../i18n/messages';
import { formatDuration } from '../utils/musicDisplay';
import { usePlayer } from '../player/PlayerContext';

/** 搜索分类标签：只存词条键，渲染时现翻 */
const TYPE_TABS: Array<{ key: SearchType; labelKey: MessageKey }> = [
  { key: 'ALL', labelKey: 'search.tab.all' },
  { key: 'SONG', labelKey: 'search.tab.song' },
  { key: 'ARTIST', labelKey: 'search.tab.artist' },
  { key: 'ALBUM', labelKey: 'search.tab.album' },
  { key: 'PLAYLIST', labelKey: 'search.tab.playlist' },
];

export default function SearchPage() {
  const { t } = useI18n();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const player = usePlayer();

  const [input, setInput] = useState('');
  const [keyword, setKeyword] = useState('');
  const [type, setType] = useState<SearchType>('ALL');
  const [result, setResult] = useState<SearchResultView | null>(null);
  const [loading, setLoading] = useState(false);

  const runSearch = useCallback(
    (value: string, searchType: SearchType) => {
      const trimmed = value.trim();
      setKeyword(trimmed);
      if (!trimmed) {
        setResult(null);
        setLoading(false);
        return;
      }
      setLoading(true);
      searchMusic({ keyword: trimmed, type: searchType })
        .then(setResult)
        .catch((error) =>
        message.error(error instanceof Error ? error.message : t('runtime.searchFailed')),
      )
        .finally(() => setLoading(false));
    },
    [message, t],
  );

  const renderSongs = (songs: PublicSongView[]) => (
    <List<PublicSongView>
      size="small"
      dataSource={songs}
      locale={{
        emptyText: (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('search.emptySongs')} />
        ),
      }}
      renderItem={(song) => (
        <List.Item
          className="music-board-item"
          onClick={() => navigate(`/song/${song.id}`)}
          extra={
            <Space size={12}>
              <Typography.Text type="secondary">{formatDuration(song.durationMs)}</Typography.Text>
              <Button
                type="link"
                size="small"
                disabled={!song.playable}
                onClick={(event) => {
                  event.stopPropagation();
                  player.play(song);
                }}
              >
                {t('common.play')}
              </Button>
            </Space>
          }
        >
          <div className="music-song-title">
            <span>{song.title}</span>
            {song.subtitle && <span className="music-song-subtitle">{song.subtitle}</span>}
          </div>
        </List.Item>
      )}
    />
  );

  const renderArtists = (artists: ArtistView[]) => (
    <List<ArtistView>
      size="small"
      dataSource={artists}
      locale={{
        emptyText: (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('search.emptyArtists')} />
        ),
      }}
      renderItem={(artist) => (
        <List.Item
          extra={<Typography.Text type="secondary">{artist.region ?? '-'}</Typography.Text>}
        >
          <Typography.Text>{artist.name}</Typography.Text>
        </List.Item>
      )}
    />
  );

  const renderAlbums = (albums: AlbumView[]) => (
    <List<AlbumView>
      size="small"
      dataSource={albums}
      locale={{
        emptyText: (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('search.emptyAlbums')} />
        ),
      }}
      renderItem={(album) => (
        <List.Item
          extra={<Typography.Text type="secondary">{album.releaseDate ?? '-'}</Typography.Text>}
        >
          <Typography.Text>{album.title}</Typography.Text>
        </List.Item>
      )}
    />
  );

  const renderPlaylists = (playlists: PlaylistView[]) => (
    <List<PlaylistView>
      size="small"
      dataSource={playlists}
      locale={{
        emptyText: (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('search.emptyPlaylists')} />
        ),
      }}
      renderItem={(playlist) => (
        <List.Item
          className="music-board-item"
          onClick={() => navigate(`/playlist/${playlist.id}`)}
          extra={
            <Space size={8}>
              {playlist.playlistType === 'OFFICIAL' && (
                <Tag color="blue">{tt('enum.playlistType.OFFICIAL')}</Tag>
              )}
              <Typography.Text type="secondary">
                {t('search.songCount', { count: playlist.songCount ?? 0 })}
              </Typography.Text>
            </Space>
          }
        >
          <div className="music-song-title">
            <span>{playlist.title}</span>
            {playlist.description && (
              <span className="music-song-subtitle">{playlist.description}</span>
            )}
          </div>
        </List.Item>
      )}
    />
  );

  const sections = () => {
    if (!keyword) {
      return (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={t('search.idle')}
        />
      );
    }
    if (loading) {
      return <Skeleton active paragraph={{ rows: 8 }} />;
    }
    if (!result || result.total === 0) {
      return (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={t('search.noResult', { keyword })}
        />
      );
    }
    if (type === 'ALL') {
      return (
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          <Card size="small" title={t('search.sectionSongs', { count: result.songTotal })}>
            {renderSongs(result.songs ?? [])}
          </Card>
          <Card size="small" title={t('search.sectionArtists', { count: result.artistTotal })}>
            {renderArtists(result.artists ?? [])}
          </Card>
          <Card size="small" title={t('search.sectionAlbums', { count: result.albumTotal })}>
            {renderAlbums(result.albums ?? [])}
          </Card>
          <Card
            size="small"
            title={t('search.sectionPlaylists', { count: result.playlistTotal })}
          >
            {renderPlaylists(result.playlists ?? [])}
          </Card>
        </Space>
      );
    }
    return (
      <Card size="small" title={t('search.resultTotal', { count: result.total })}>
        {type === 'SONG' && renderSongs(result.songs ?? [])}
        {type === 'ARTIST' && renderArtists(result.artists ?? [])}
        {type === 'ALBUM' && renderAlbums(result.albums ?? [])}
        {type === 'PLAYLIST' && renderPlaylists(result.playlists ?? [])}
      </Card>
    );
  };

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Card>
        <Input.Search
          size="large"
          allowClear
          enterButton={t('common.search')}
          placeholder={t('search.placeholder')}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onSearch={(value) => runSearch(value, type)}
        />
        <Tabs
          activeKey={type}
          onChange={(key) => {
            const next = key as SearchType;
            setType(next);
            if (keyword) {
              runSearch(keyword, next);
            }
          }}
          items={TYPE_TABS.map((tab) => ({ key: tab.key, label: t(tab.labelKey) }))}
          style={{ marginTop: 8 }}
        />
      </Card>

      <Card size="small">
        <div style={{ minHeight: 240 }}>{sections()}</div>
      </Card>
    </Space>
  );
}
