// 视频详情（M3）：播放器（断点续播 / 全屏 / 快捷键）+ 互动 + 所属系列集数

import { Alert, App, Button, Card, Descriptions, Result, Space, Spin, Tag, Typography } from 'antd';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  favoriteContent,
  fetchSeriesDetail,
  fetchVideoDetail,
  likeContent,
  parseEntityId,
  type ContentDetailView,
  type SeriesDetailView,
} from '../api/video';
import { hasPermission } from '../api/client';
import ContentComments from '../components/ContentComments';
import ContentCover from '../components/ContentCover';
import ContentPlayer from '../player/ContentPlayer';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';
import { formatCount, formatDateTime, formatDuration, toCount } from '../utils/videoDisplay';

export default function VideoDetailPage() {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const { t } = useI18n();
  const params = useParams<{ id: string }>();
  const contentId = parseEntityId(params.id);

  const [detail, setDetail] = useState<ContentDetailView | null>(null);
  const [series, setSeries] = useState<SeriesDetailView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [commentsOpen, setCommentsOpen] = useState(false);

  const canLike = hasPermission('sys:video:like');
  const canFavorite = hasPermission('sys:video:favorite');
  const canComment = hasPermission('sys:video:comment:create');

  const load = useCallback(() => {
    if (!contentId) {
      setError(tt('runtime.contentNotFound'));
      setLoading(false);
      return;
    }
    setLoading(true);
    fetchVideoDetail(contentId)
      .then((data) => {
        setDetail(data);
        setError(null);
        if (data.seriesId && String(data.seriesId) !== '0') {
          fetchSeriesDetail(data.seriesId)
            .then(setSeries)
            .catch(() => setSeries(null));
        } else {
          setSeries(null);
        }
      })
      .catch((reason: unknown) =>
        setError(reason instanceof Error ? reason.message : tt('runtime.videoLoadFailed')),
      )
      .finally(() => setLoading(false));
  }, [contentId]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleLike = async () => {
    if (!detail) {
      return;
    }
    if (!canLike) {
      message.warning(t('runtime.noLikePermission'));
      return;
    }
    try {
      await likeContent(detail.id, !detail.liked);
      setDetail({
        ...detail,
        liked: !detail.liked,
        likeCount: Math.max(toCount(detail.likeCount) + (detail.liked ? -1 : 1), 0),
      });
    } catch (reason) {
      message.error(reason instanceof Error ? reason.message : t('runtime.likeFailed'));
    }
  };

  const toggleFavorite = async () => {
    if (!detail) {
      return;
    }
    if (!canFavorite) {
      message.warning(t('runtime.noFavoritePermission'));
      return;
    }
    try {
      await favoriteContent(detail.id, !detail.favorited);
      setDetail({
        ...detail,
        favorited: !detail.favorited,
        favoriteCount: Math.max(toCount(detail.favoriteCount) + (detail.favorited ? -1 : 1), 0),
      });
    } catch (reason) {
      message.error(reason instanceof Error ? reason.message : t('runtime.favoriteFailed'));
    }
  };

  if (loading) {
    return (
      <div style={{ padding: 48, textAlign: 'center' }}>
        <Spin />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <Result
        status="404"
        title={t('detail.notFoundVideo')}
        subTitle={error ?? t('detail.goneVideo')}
        extra={
          <Button type="primary" onClick={() => navigate('/videos')}>
            {t('detail.backVideoList')}
          </Button>
        }
      />
    );
  }

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Space>
        <Button onClick={() => navigate('/videos')}>{t('detail.backVideos')}</Button>
      </Space>

      <Card styles={{ body: { padding: 0 } }}>
        <div style={{ display: 'flex', flexWrap: 'wrap' }}>
          <div
            style={{ flex: '1 1 560px', minWidth: 320, aspectRatio: '16 / 9', background: '#000' }}
          >
            {detail.playable ? (
              <ContentPlayer contentId={detail.id} active fit="contain" />
            ) : (
              <div
                style={{
                  height: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fff',
                }}
              >
                {t('runtime.notPlayableNow')}
              </div>
            )}
          </div>
          <div style={{ flex: '1 1 320px', padding: 20 }}>
            <Typography.Title level={4} style={{ marginTop: 0 }}>
              {detail.title}
            </Typography.Title>
            {detail.subtitle ? (
              <Typography.Text type="secondary">{detail.subtitle}</Typography.Text>
            ) : null}
            {detail.description ? (
              <Typography.Paragraph style={{ marginTop: 12 }}>
                {detail.description}
              </Typography.Paragraph>
            ) : null}
            {detail.tags?.length ? (
              <Space wrap style={{ marginBottom: 12 }}>
                {detail.tags.map((tag) => (
                  <Tag key={tag} color="blue">
                    {tag}
                  </Tag>
                ))}
              </Space>
            ) : null}
            <Descriptions column={1} size="small" style={{ marginBottom: 16 }}>
              <Descriptions.Item label={t('common.creator')}>
                {detail.creatorName || '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('common.duration')}>
                {formatDuration(detail.durationMs)}
              </Descriptions.Item>
              <Descriptions.Item label={t('common.play')}>
                {formatCount(detail.playCount)}
              </Descriptions.Item>
              <Descriptions.Item label={t('common.publishTime')}>
                {formatDateTime(detail.publishedAt)}
              </Descriptions.Item>
              {detail.seriesId && String(detail.seriesId) !== '0' ? (
                <Descriptions.Item label={t('upload.series')}>
                  <Button
                    type="link"
                    size="small"
                    style={{ padding: 0 }}
                    onClick={() => navigate(`/series/${detail.seriesId}`)}
                  >
                    {series?.title ?? t('common.seriesFallback', { id: detail.seriesId })} ·{' '}
                    {t('common.episodeNo', { no: detail.episodeNo || 1 })}
                  </Button>
                </Descriptions.Item>
              ) : null}
            </Descriptions>
            <Space wrap>
              <Button onClick={() => void toggleLike()}>
                {detail.liked ? t('detail.liked') : t('detail.like')}{' '}
                {formatCount(detail.likeCount)}
              </Button>
              <Button onClick={() => void toggleFavorite()}>
                {detail.favorited ? t('detail.favorited') : t('detail.favorite')}{' '}
                {formatCount(detail.favoriteCount)}
              </Button>
              <Button
                onClick={() => {
                  if (!canComment) {
                    message.warning(t('runtime.noCommentPermission'));
                    return;
                  }
                  setCommentsOpen(true);
                }}
              >
                {t('detail.commentsCount', { count: formatCount(detail.commentCount) })}
              </Button>
            </Space>
            {!detail.commentable ? (
              <Alert
                style={{ marginTop: 16 }}
                type="info"
                showIcon
                message={t('runtime.commentsClosedVideo')}
              />
            ) : null}
          </div>
        </div>
      </Card>

      {series && series.episodes?.length ? (
        <Card
          title={t('detail.seriesPrefix', { title: series.title })}
          size="small"
          extra={
            <Typography.Text type="secondary">
              {t('common.episodesCount', { count: series.episodes.length })}
            </Typography.Text>
          }
        >
          <Space wrap size={10}>
            {series.episodes.map((episode) => {
              const active = episode.id === detail.id;
              return (
                <div
                  key={episode.id}
                  style={{
                    width: 168,
                    border: active ? '2px solid #1677ff' : '1px solid #f0f0f0',
                    borderRadius: 8,
                    overflow: 'hidden',
                    cursor: 'pointer',
                    background: '#fff',
                  }}
                  onClick={() => navigate(`/videos/${episode.id}`)}
                >
                  <ContentCover url={episode.coverUrl} title={episode.title} height={94} />
                  <div style={{ padding: '6px 8px' }}>
                    <Typography.Text strong ellipsis style={{ display: 'block', fontSize: 12 }}>
                      {t('common.episodeNo', { no: episode.episodeNo || 1 })} · {episode.title}
                    </Typography.Text>
                    <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                      {formatDuration(episode.durationMs)}
                    </Typography.Text>
                  </div>
                </div>
              );
            })}
          </Space>
        </Card>
      ) : null}

      <ContentComments
        contentId={detail.id}
        open={commentsOpen}
        commentable={detail.commentable}
        onClose={() => setCommentsOpen(false)}
      />
    </Space>
  );
}
