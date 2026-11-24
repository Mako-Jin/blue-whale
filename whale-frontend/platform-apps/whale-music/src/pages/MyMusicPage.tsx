// 我的音乐：我的收藏 / 最近播放 / 我的歌单（M4-3）

import { App, Button, Card, Empty, List, Space, Tabs, Tag, Typography } from 'antd';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  pageMyLikes,
  pagePlayHistory,
  pagePlaylists,
  type PlayHistoryView,
  type PlaylistView,
  type PublicSongView,
} from '../api/music';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';
import { formatDuration } from '../utils/musicDisplay';
import { usePlayer } from '../player/PlayerContext';

const PAGE_SIZE = 20;

export default function MyMusicPage() {
  const { t } = useI18n();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const player = usePlayer();

  const [likes, setLikes] = useState<PublicSongView[]>([]);
  const [likesTotal, setLikesTotal] = useState(0);
  const [history, setHistory] = useState<PlayHistoryView[]>([]);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [playlists, setPlaylists] = useState<PlaylistView[]>([]);
  const [playlistsTotal, setPlaylistsTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  const loadLikes = useCallback(
    (page: number) => {
      setLoading(true);
      pageMyLikes({ current: page, size: PAGE_SIZE })
        .then((result) => {
          setLikes(result.records);
          setLikesTotal(Number(result.total));
        })
        .catch((error) =>
          message.error(error instanceof Error ? error.message : t('runtime.likesLoadFailed')),
        )
        .finally(() => setLoading(false));
    },
    [message, t],
  );

  const loadHistory = useCallback(
    (page: number) => {
      setLoading(true);
      pagePlayHistory({ current: page, size: PAGE_SIZE })
        .then((result) => {
          setHistory(result.records);
          setHistoryTotal(Number(result.total));
        })
        .catch((error) =>
          message.error(error instanceof Error ? error.message : t('runtime.historyLoadFailed')),
        )
        .finally(() => setLoading(false));
    },
    [message, t],
  );

  const loadPlaylists = useCallback(
    (page: number) => {
      setLoading(true);
      pagePlaylists({ current: page, size: PAGE_SIZE, mine: true })
        .then((result) => {
          setPlaylists(result.records);
          setPlaylistsTotal(Number(result.total));
        })
        .catch((error) =>
          message.error(error instanceof Error ? error.message : t('runtime.playlistLoadFailed')),
        )
        .finally(() => setLoading(false));
    },
    [message, t],
  );

  useEffect(() => {
    loadLikes(1);
    loadHistory(1);
    loadPlaylists(1);
  }, [loadLikes, loadHistory, loadPlaylists]);

  const likeTab = (
    <List
      loading={loading}
      dataSource={likes}
      locale={{ emptyText: <Empty description={t('myMusic.emptyLikes')} /> }}
      pagination={{
        total: likesTotal,
        pageSize: PAGE_SIZE,
        onChange: loadLikes,
        hideOnSinglePage: true,
      }}
      renderItem={(song) => (
        <List.Item
          actions={[
            <Button
              key="play"
              type="link"
              disabled={!song.playable}
              onClick={() => player.play(song)}
            >
              {tt('common.play')}
            </Button>,
            <Button key="detail" type="link" onClick={() => navigate(`/song/${song.id}`)}>
              {tt('common.detail')}
            </Button>,
          ]}
        >
          <List.Item.Meta
            title={song.title}
            description={t('myMusic.itemMeta', {
              duration: formatDuration(song.durationMs),
              count: song.playCount ?? 0,
            })}
          />
        </List.Item>
      )}
    />
  );

  const historyTab = (
    <List
      loading={loading}
      dataSource={history}
      locale={{ emptyText: <Empty description={t('myMusic.emptyHistory')} /> }}
      pagination={{
        total: historyTotal,
        pageSize: PAGE_SIZE,
        onChange: loadHistory,
        hideOnSinglePage: true,
      }}
      renderItem={(item) => (
        <List.Item
          actions={[
            <Button key="detail" type="link" onClick={() => navigate(`/song/${item.songId}`)}>
              {tt('common.detail')}
            </Button>,
          ]}
        >
          <List.Item.Meta
            title={
              <Space size={8}>
                <span>{item.title ?? t('myMusic.songFallback', { id: item.songId })}</span>
                {!item.playable && <Tag color="red">{t('myMusic.offline')}</Tag>}
              </Space>
            }
            description={t('myMusic.historyMeta', {
              time: item.playedAt ?? '-',
              seconds: Math.round((item.progressMs ?? 0) / 1000),
            })}
          />
        </List.Item>
      )}
    />
  );

  const playlistTab = (
    <List
      loading={loading}
      dataSource={playlists}
      locale={{ emptyText: <Empty description={t('myMusic.emptyPlaylists')} /> }}
      pagination={{
        total: playlistsTotal,
        pageSize: PAGE_SIZE,
        onChange: loadPlaylists,
        hideOnSinglePage: true,
      }}
      renderItem={(playlist) => (
        <List.Item
          actions={[
            <Button key="open" type="link" onClick={() => navigate(`/playlist/${playlist.id}`)}>
              {tt('myMusic.open')}
            </Button>,
          ]}
        >
          <List.Item.Meta
            title={
              <Space size={8}>
                <span>{playlist.title}</span>
                {playlist.visibility === 'PRIVATE' && (
                  <Tag>{tt('enum.playlistVisibility.PRIVATE')}</Tag>
                )}
              </Space>
            }
            description={t('myMusic.playlistMeta', { count: playlist.songCount ?? 0 })}
          />
        </List.Item>
      )}
    />
  );

  return (
    <Card>
      <Typography.Title level={4} style={{ marginTop: 0 }}>
        {t('myMusic.title')}
      </Typography.Title>
      <Tabs
        defaultActiveKey="likes"
        items={[
          {
            key: 'likes',
            label: t('myMusic.tab.likes', { count: likesTotal }),
            children: likeTab,
          },
          {
            key: 'history',
            label: t('myMusic.tab.history', { count: historyTotal }),
            children: historyTab,
          },
          {
            key: 'playlists',
            label: t('myMusic.tab.playlists', { count: playlistsTotal }),
            children: playlistTab,
          },
        ]}
      />
    </Card>
  );
}
