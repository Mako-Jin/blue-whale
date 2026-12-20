// 电影详情（M4）：播放器 + 导演 / 演员 / 地区 / 语言 / 上映日期 / 评分 + 收录片单

import { Alert, App, Button, Card, Descriptions, Result, Space, Spin, Tag, Typography } from 'antd';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  favoriteContent,
  fetchMovieDetail,
  likeContent,
  parseEntityId,
  type MovieDetailView,
} from '../api/video';
import { hasPermission } from '../api/client';
import ContentComments from '../components/ContentComments';
import ContentCover from '../components/ContentCover';
import ContentPlayer from '../player/ContentPlayer';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';
import { formatCount, formatDateTime, formatDuration, toCount } from '../utils/videoDisplay';

export default function MovieDetailPage() {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const { t } = useI18n();
  const params = useParams<{ id: string }>();
  const movieId = parseEntityId(params.id);

  const [detail, setDetail] = useState<MovieDetailView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [commentsOpen, setCommentsOpen] = useState(false);

  const canLike = hasPermission('sys:video:like');
  const canFavorite = hasPermission('sys:video:favorite');
  const canComment = hasPermission('sys:video:comment:create');

  const load = useCallback(() => {
    if (!movieId) {
      setError(tt('runtime.movieNotFound'));
      setLoading(false);
      return;
    }
    setLoading(true);
    fetchMovieDetail(movieId)
      .then((data) => {
        setDetail(data);
        setError(null);
      })
      .catch((reason: unknown) =>
        setError(reason instanceof Error ? reason.message : tt('runtime.movieLoadFailed')),
      )
      .finally(() => setLoading(false));
  }, [movieId]);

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
        title={t('detail.notFoundMovie')}
        subTitle={error ?? t('detail.goneMovie')}
        extra={
          <Button type="primary" onClick={() => navigate('/movies')}>
            {t('detail.backMovieList')}
          </Button>
        }
      />
    );
  }

  const collections = detail.collections ?? [];

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Space>
        <Button onClick={() => navigate('/movies')}>{t('detail.backMovies')}</Button>
      </Space>

      <Card styles={{ body: { padding: 0 } }}>
        <div style={{ display: 'flex', flexWrap: 'wrap' }}>
          <div
            style={{ flex: '1 1 640px', minWidth: 320, aspectRatio: '16 / 9', background: '#000' }}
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
                {t('runtime.notPlayableMovie')}
              </div>
            )}
          </div>
          <div style={{ flex: '0 1 360px', minWidth: 280, padding: 20 }}>
            <Typography.Title level={4} style={{ marginTop: 0 }}>
              {detail.title}
            </Typography.Title>
            {detail.originalTitle ? (
              <Typography.Text type="secondary">{detail.originalTitle}</Typography.Text>
            ) : null}
            <Space wrap size={6} style={{ marginTop: 12 }}>
              {detail.rating ? (
                <Tag color="gold">
                  {detail.rating} {t('common.scoreUnit')}
                </Tag>
              ) : null}
              <Tag color={detail.playable ? 'green' : 'default'}>
                {detail.playable ? t('common.playable') : t('common.notPlayable')}
              </Tag>
              {detail.tags?.map((tag) => (
                <Tag key={tag} color="blue">
                  {tag}
                </Tag>
              ))}
            </Space>
            {detail.description ? (
              <Typography.Paragraph style={{ marginTop: 12 }}>
                {detail.description}
              </Typography.Paragraph>
            ) : null}
            <Descriptions column={1} size="small" style={{ marginTop: 12 }}>
              <Descriptions.Item label={t('detail.director')}>
                {detail.director || '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('detail.actors')}>
                {detail.actors || '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('detail.regionLanguage')}>
                {[detail.region, detail.language].filter(Boolean).join(' / ') || '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('detail.releaseDate')}>
                {detail.releaseDate || '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('common.duration')}>
                {formatDuration(detail.durationMs)}
              </Descriptions.Item>
              <Descriptions.Item label={t('common.play')}>
                {formatCount(detail.playCount)}
              </Descriptions.Item>
              <Descriptions.Item label={t('common.listedAt')}>
                {formatDateTime(detail.publishedAt)}
              </Descriptions.Item>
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
                message={t('runtime.commentsClosedMovie')}
              />
            ) : null}
          </div>
        </div>
      </Card>

      {collections.length > 0 ? (
        <Card
          title={t('detail.inCollections')}
          size="small"
          extra={
            <Typography.Text type="secondary">{t('detail.listedCollections')}</Typography.Text>
          }
        >
          <Space wrap size={10}>
            {collections.map((item) => (
              <div
                key={item.id}
                style={{
                  width: 200,
                  border: '1px solid #f0f0f0',
                  borderRadius: 8,
                  overflow: 'hidden',
                  cursor: 'pointer',
                  background: '#fff',
                }}
                onClick={() => navigate(`/collections/${item.id}`)}
              >
                <ContentCover url={item.coverUrl} title={item.title} height={100} />
                <div style={{ padding: '8px 10px' }}>
                  <Typography.Text strong ellipsis style={{ display: 'block', fontSize: 12 }}>
                    {item.title}
                  </Typography.Text>
                  <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                    {t('common.moviesCount', { count: item.itemCount })}
                  </Typography.Text>
                </div>
              </div>
            ))}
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
