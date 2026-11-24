// 歌单详情：歌单信息 + 歌曲列表；所有者可加歌 / 移歌 / 排序，官方歌单只读

import {
  App,
  Button,
  Card,
  Empty,
  Input,
  Modal,
  Popconfirm,
  Result,
  Space,
  Spin,
  Table,
  Tag,
  Typography,
  type TableProps,
} from 'antd';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getCurrentUser, hasPermission } from '../api/client';
import {
  addPlaylistSong,
  getPlaylist,
  pageArtists,
  pagePublicSongs,
  removePlaylistSong,
  reorderPlaylist,
  type ArtistView,
  type PlaylistSongView,
  type PlaylistView,
  type PublicSongView,
} from '../api/music';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';
import { formatDuration, renderPlaylistVisibility } from '../utils/musicDisplay';
import { usePlayer } from '../player/PlayerContext';

/** 歌曲选择弹窗每页条数 */
const PICKER_PAGE_SIZE = 10;

export default function PlaylistDetailPage() {
  const { t } = useI18n();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const params = useParams<{ id: string }>();
  const player = usePlayer();

  const playlistId = Number(params.id);

  const [playlist, setPlaylist] = useState<PlaylistView | null>(null);
  const [songs, setSongs] = useState<PlaylistSongView[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [artists, setArtists] = useState<ArtistView[]>([]);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerInput, setPickerInput] = useState('');
  const [pickerKeyword, setPickerKeyword] = useState<string | undefined>(undefined);
  const [pickerPage, setPickerPage] = useState(1);
  const [pickerTotal, setPickerTotal] = useState(0);
  const [pickerSongs, setPickerSongs] = useState<PublicSongView[]>([]);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [addingId, setAddingId] = useState<number | undefined>(undefined);

  const loadDetail = useCallback(
    (id: number) => {
      setLoading(true);
      getPlaylist(id)
        .then((data) => {
          setPlaylist(data);
          setSongs(data.songs ?? []);
          setDirty(false);
        })
        .catch((error) => {
          setNotFound(true);
          message.error(
            error instanceof Error ? error.message : t('runtime.playlistNotFound'),
          );
        })
        .finally(() => setLoading(false));
    },
    [message, t],
  );

  useEffect(() => {
    if (!Number.isFinite(playlistId)) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    loadDetail(playlistId);
    pageArtists({ current: 1, size: 200 })
      .then((result) => setArtists(result.records))
      .catch(() => setArtists([]));
  }, [loadDetail, playlistId]);

  useEffect(() => {
    if (!pickerOpen) {
      return;
    }
    setPickerLoading(true);
    pagePublicSongs({ keyword: pickerKeyword, current: pickerPage, size: PICKER_PAGE_SIZE })
      .then((result) => {
        setPickerSongs(result.records ?? []);
        setPickerTotal(Number(result.total ?? 0));
      })
      .catch((error) =>
        message.error(error instanceof Error ? error.message : t('runtime.songsLoadFailed')),
      )
      .finally(() => setPickerLoading(false));
  }, [message, pickerKeyword, pickerOpen, pickerPage, t]);

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 48 }}>
        <Spin />
      </div>
    );
  }

  if (notFound || !playlist) {
    return (
      <Result
        status="404"
        title={t('playlist.detail.notFoundTitle')}
        subTitle={t('playlist.detail.notFoundSub')}
        extra={
          <Button type="primary" onClick={() => navigate('/playlist')}>
            {t('playlist.detail.backToPlaza')}
          </Button>
        }
      />
    );
  }

  const currentUserId = getCurrentUser()?.userId;
  const isOwner =
    playlist.playlistType === 'USER' &&
    playlist.ownerId !== undefined &&
    currentUserId !== undefined &&
    String(playlist.ownerId) === String(currentUserId) &&
    hasPermission('sys:music:playlist:own');

  const artistName = (artistId?: number) =>
    artists.find((item) => item.id === artistId)?.name ?? '-';

  const handlePlayAll = () => {
    if (songs.length > 0) {
      player.play(songs[0], songs);
    }
  };

  const handlePlay = (song: PlaylistSongView) => {
    player.play(song, songs);
  };

  const handleEnqueue = (song: PlaylistSongView) => {
    if (player.queue.some((item) => item.id === song.id)) {
      message.info(t('runtime.alreadyInQueue'));
      return;
    }
    player.enqueue(song);
    message.success(t('runtime.enqueued'));
  };

  const handleMove = (index: number, offset: number) => {
    const target = index + offset;
    if (target < 0 || target >= songs.length) {
      return;
    }
    const next = [...songs];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    setSongs(next);
    setDirty(true);
  };

  const handleSaveSort = async () => {
    setSaving(true);
    try {
      const updated = await reorderPlaylist(
        playlist.id,
        songs.map((song) => song.id),
      );
      setPlaylist(updated);
      setSongs(updated.songs ?? songs);
      setDirty(false);
      message.success(t('runtime.sortSaved'));
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('runtime.sortSaveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (songId: number) => {
    try {
      await removePlaylistSong(playlist.id, songId);
      message.success(t('runtime.removedFromPlaylist'));
      loadDetail(playlist.id);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('runtime.removeFailed'));
    }
  };

  const handleAdd = async (songId: number) => {
    setAddingId(songId);
    try {
      const updated = await addPlaylistSong(playlist.id, songId);
      setPlaylist(updated);
      setSongs(updated.songs ?? []);
      setDirty(false);
      message.success(t('runtime.addedToPlaylist'));
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('runtime.addToPlaylistFailed'));
    } finally {
      setAddingId(undefined);
    }
  };

  const columns: TableProps<PlaylistSongView>['columns'] = [
    {
      title: '#',
      key: 'index',
      width: 60,
      render: (_, __, index) => index + 1,
    },
    {
      title: t('common.song'),
      dataIndex: 'title',
      render: (value: string, row) => (
        <div className="music-song-title">
          <span>{value}</span>
          {row.subtitle && <span className="music-song-subtitle">{row.subtitle}</span>}
        </div>
      ),
    },
    {
      title: t('common.artist'),
      dataIndex: 'artistId',
      width: 140,
      render: (value: number | undefined) => artistName(value),
    },
    {
      title: t('common.duration'),
      dataIndex: 'durationMs',
      width: 90,
      render: (value: number | undefined) => formatDuration(value),
    },
    {
      title: t('common.action'),
      key: 'action',
      width: isOwner ? 260 : 150,
      render: (_, row, index) => (
        <Space size={4} wrap>
          <Button type="link" size="small" onClick={() => handlePlay(row)}>
            {t('common.play')}
          </Button>
          <Button type="link" size="small" onClick={() => handleEnqueue(row)}>
            {t('playlist.detail.addToQueue')}
          </Button>
          {isOwner && (
            <>
              <Button
                type="link"
                size="small"
                disabled={index === 0}
                onClick={() => handleMove(index, -1)}
              >
                {t('playlist.detail.moveUp')}
              </Button>
              <Button
                type="link"
                size="small"
                disabled={index === songs.length - 1}
                onClick={() => handleMove(index, 1)}
              >
                {t('playlist.detail.moveDown')}
              </Button>
              <Popconfirm
                title={t('playlist.detail.confirmRemove')}
                onConfirm={() => void handleRemove(row.id)}
              >
                <Button type="link" size="small" danger>
                  {t('playlist.detail.remove')}
                </Button>
              </Popconfirm>
            </>
          )}
        </Space>
      ),
    },
  ];

  const pickerColumns: TableProps<PublicSongView>['columns'] = [
    {
      title: t('common.song'),
      dataIndex: 'title',
      render: (value: string, row) => (
        <div className="music-song-title">
          <span>{value}</span>
          {row.subtitle && <span className="music-song-subtitle">{row.subtitle}</span>}
        </div>
      ),
    },
    {
      title: t('common.artist'),
      dataIndex: 'artistId',
      width: 140,
      render: (value: number | undefined) => artistName(value),
    },
    {
      title: t('common.duration'),
      dataIndex: 'durationMs',
      width: 90,
      render: (value: number | undefined) => formatDuration(value),
    },
    {
      title: t('common.action'),
      key: 'action',
      width: 90,
      render: (_, row) => {
        const added = songs.some((song) => song.id === row.id);
        return (
          <Button
            type="link"
            size="small"
            disabled={added}
            loading={addingId === row.id}
            onClick={() => void handleAdd(row.id)}
          >
            {added ? t('playlist.detail.added') : t('playlist.detail.add')}
          </Button>
        );
      },
    },
  ];

  return (
    <>
      <Space direction="vertical" size={16} style={{ width: '100%' }}>
        <Card
          title={
            <Space direction="vertical" size={2}>
              <Space size={8}>
                <Typography.Title level={4} style={{ margin: 0 }}>
                  {playlist.title}
                </Typography.Title>
                {playlist.playlistType === 'OFFICIAL' ? (
                  <Tag color="blue">{t('enum.playlistTypeLong.OFFICIAL')}</Tag>
                ) : (
                  <Tag>{t('enum.playlistTypeLong.USER')}</Tag>
                )}
                {renderPlaylistVisibility(playlist.visibility)}
              </Space>
              <Typography.Text type="secondary">
                {playlist.description || t('playlist.detail.noIntro')}
              </Typography.Text>
            </Space>
          }
          extra={
            <Space wrap>
              <Button type="primary" onClick={handlePlayAll} disabled={songs.length === 0}>
                {t('playlist.detail.playAll')}
              </Button>
              {isOwner && (
                <>
                  <Button onClick={() => setPickerOpen(true)}>
                    {t('playlist.detail.addSongs')}
                  </Button>
                  <Button
                    type="primary"
                    ghost
                    loading={saving}
                    disabled={!dirty || songs.length === 0}
                    onClick={() => void handleSaveSort()}
                  >
                    {t('playlist.detail.saveSort')}
                  </Button>
                </>
              )}
              <Button onClick={() => navigate('/playlist')}>
                {t('playlist.detail.backToPlaza')}
              </Button>
            </Space>
          }
        >
          <Space size={24} wrap>
            <Typography.Text type="secondary">
              {t('playlist.detail.songCount', { count: playlist.songCount ?? songs.length })}
            </Typography.Text>
            <Typography.Text type="secondary">
              {t('playlist.detail.playCount', { count: playlist.playCount ?? 0 })}
            </Typography.Text>
            <Typography.Text type="secondary">
              {t('playlist.detail.updateTime', { time: playlist.updateTime ?? '-' })}
            </Typography.Text>
            {!isOwner && playlist.playlistType === 'OFFICIAL' && (
              <Typography.Text type="secondary">
                {t('playlist.detail.officialReadonly')}
              </Typography.Text>
            )}
          </Space>
        </Card>

        <Card title={t('playlist.detail.tracks')} size="small">
          <Table<PlaylistSongView>
            rowKey="id"
            size="middle"
            columns={columns}
            dataSource={songs}
            pagination={false}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={
                    isOwner ? t('playlist.detail.emptyOwn') : t('playlist.detail.empty')
                  }
                />
              ),
            }}
          />
        </Card>
      </Space>

      <Modal
        open={pickerOpen}
        title={t('playlist.detail.pickerTitle')}
        width={760}
        footer={null}
        onCancel={() => setPickerOpen(false)}
      >
        <Input.Search
          allowClear
          enterButton={t('common.search')}
          placeholder={t('library.keywordPlaceholder')}
          value={pickerInput}
          onChange={(event) => setPickerInput(event.target.value)}
          onSearch={(value) => {
            setPickerKeyword(value.trim() || undefined);
            setPickerPage(1);
          }}
          style={{ marginBottom: 12 }}
        />
        <Table<PublicSongView>
          rowKey="id"
          size="small"
          loading={pickerLoading}
          columns={pickerColumns}
          dataSource={pickerSongs}
          locale={{
            emptyText: (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={tt('discover.emptySongs')} />
            ),
          }}
          pagination={{
            current: pickerPage,
            pageSize: PICKER_PAGE_SIZE,
            total: pickerTotal,
            showSizeChanger: false,
            onChange: (page) => setPickerPage(page),
          }}
        />
      </Modal>
    </>
  );
}
