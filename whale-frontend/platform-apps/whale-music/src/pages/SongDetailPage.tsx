// 歌曲详情（用户侧公开视图）：曲目信息、标签与播放 / 收藏入口
// 播放走 /music/stream 票据代理（M2），文件 ID 不暴露给前端。

import { App, Button, Card, Descriptions, Result, Space, Spin, Typography } from 'antd';
import { parseEntityId } from '@bluewhale/whale-common-tools';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  getPublicSong,
  likeSong,
  pageAlbums,
  pageArtists,
  type AlbumView,
  type ArtistView,
  type PublicSongView,
} from '../api/music';
import { useI18n } from '../i18n';
import { formatDuration, renderTags, renderVisibility } from '../utils/musicDisplay';
import { usePlayer } from '../player/PlayerContext';
import CommentSection from '../components/CommentSection';

export default function SongDetailPage() {
  const { t } = useI18n();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const params = useParams<{ id: string }>();
  const player = usePlayer();

  const [song, setSong] = useState<PublicSongView | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [artists, setArtists] = useState<ArtistView[]>([]);
  const [albums, setAlbums] = useState<AlbumView[]>([]);

  useEffect(() => {
    const id = parseEntityId(params.id);
    if (!id) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    setLoading(true);
    getPublicSong(id)
      .then(setSong)
      .catch((error) => {
        setNotFound(true);
        message.error(error instanceof Error ? error.message : t('runtime.songLoadFailed'));
      })
      .finally(() => setLoading(false));
    pageArtists({ current: 1, size: 200 })
      .then((result) => setArtists(result.records))
      .catch(() => setArtists([]));
    pageAlbums({ current: 1, size: 200 })
      .then((result) => setAlbums(result.records))
      .catch(() => setAlbums([]));
  }, [message, params.id, t]);

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 48 }}>
        <Spin />
      </div>
    );
  }

  if (notFound || !song) {
    return (
      <Result
        status="404"
        title={t('song.notFoundTitle')}
        subTitle={t('song.notFoundSub')}
        extra={
          <Button type="primary" onClick={() => navigate('/library')}>
            {t('song.backToLibrary')}
          </Button>
        }
      />
    );
  }

  const artistName = artists.find((item) => item.id === song.artistId)?.name ?? '-';
  const albumTitle = albums.find((item) => item.id === song.albumId)?.title ?? '-';

  return (
    <div className="music-detail">
      <Space direction="vertical" size={16} style={{ width: '100%' }}>
        <Card
          title={
            <Space direction="vertical" size={0}>
              <Typography.Title level={4} style={{ margin: 0 }}>
                {song.title}
              </Typography.Title>
              {song.subtitle && <Typography.Text type="secondary">{song.subtitle}</Typography.Text>}
            </Space>
          }
          extra={
            <Space>
              <Button type="primary" disabled={!song.playable} onClick={() => player.play(song)}>
                {t('common.play')}
              </Button>
              <Button
                onClick={() => {
                  likeSong(song.id)
                    .then(() => message.success(t('runtime.liked')))
                    .catch((error) =>
                      message.error(
                        error instanceof Error ? error.message : t('runtime.likeFailed'),
                      ),
                    );
                }}
              >
                {t('song.like')}
              </Button>
              <Button onClick={() => navigate('/library')}>{t('song.backToLibrary')}</Button>
            </Space>
          }
        >
          <Descriptions
            size="small"
            column={2}
            bordered
            items={[
              { key: 'artist', label: t('common.artist'), children: artistName },
              { key: 'album', label: t('common.album'), children: albumTitle },
              {
                key: 'duration',
                label: t('common.duration'),
                children: formatDuration(song.durationMs),
              },
              { key: 'language', label: t('common.language'), children: song.language ?? '-' },
              {
                key: 'visibility',
                label: t('common.visibility'),
                children: renderVisibility(song.visibility),
              },
              {
                key: 'playable',
                label: t('song.field.playable'),
                children: song.playable ? t('common.yes') : t('common.no'),
              },
              { key: 'playCount', label: t('common.playCount'), children: song.playCount ?? 0 },
              { key: 'likeCount', label: t('song.field.likeCount'), children: song.likeCount ?? 0 },
              {
                key: 'commentCount',
                label: t('song.field.commentCount'),
                children: song.commentCount ?? 0,
              },
              {
                key: 'publishedAt',
                label: t('common.publishedAt'),
                children: song.publishedAt ?? '-',
              },
              { key: 'tags', label: t('common.tags'), children: renderTags(song.tags), span: 2 },
            ]}
          />
        </Card>
        <CommentSection songId={song.id} />
      </Space>
    </div>
  );
}
