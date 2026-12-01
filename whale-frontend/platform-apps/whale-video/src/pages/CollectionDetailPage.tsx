// 片单详情（M4）：片单信息 + 片单内电影（按片单排序，仅展示当前可见电影）

import { App, Button, Card, Col, Empty, Result, Row, Space, Spin, Tag, Typography } from 'antd';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { fetchCollectionDetail, type MovieCollectionDetailView } from '../api/video';
import { hasPermission } from '../api/client';
import ContentCover from '../components/ContentCover';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';
import { formatCount, formatDateTime, formatDuration } from '../utils/videoDisplay';

export default function CollectionDetailPage() {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const { t } = useI18n();
  const params = useParams<{ id: string }>();
  const collectionId = Number(params.id);

  const canBrowse = hasPermission('sys:video:browse');
  const [collection, setCollection] = useState<MovieCollectionDetailView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!canBrowse) {
      return;
    }
    if (!Number.isFinite(collectionId) || collectionId <= 0) {
      setError(tt('runtime.collectionNotFound'));
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetchCollectionDetail(collectionId)
      .then((data) => {
        if (cancelled) {
          return;
        }
        setCollection(data);
        setError(null);
      })
      .catch((reason: unknown) => {
        if (cancelled) {
          return;
        }
        const text = reason instanceof Error ? reason.message : tt('runtime.collectionLoadFailed');
        setError(text);
        message.error(text);
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [canBrowse, collectionId, message]);

  if (!canBrowse) {
    return (
      <Result
        status="403"
        title={t('shell.noBrowsePermission')}
        subTitle={t('shell.browsePermissionHint', { section: t('shell.navMovies') })}
        extra={
          <Button type="primary" onClick={() => navigate('/home')}>
            {t('common.backHome')}
          </Button>
        }
      />
    );
  }

  if (loading) {
    return (
      <div style={{ padding: 48, textAlign: 'center' }}>
        <Spin />
      </div>
    );
  }

  if (error || !collection) {
    return (
      <Result
        status="404"
        title={t('detail.notFoundCollection')}
        subTitle={error ?? t('detail.goneCollection')}
        extra={
          <Button type="primary" onClick={() => navigate('/movies')}>
            {t('detail.backMovieList')}
          </Button>
        }
      />
    );
  }

  const items = collection.items ?? [];

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Space>
        <Button onClick={() => navigate('/movies')}>{t('detail.backMovies')}</Button>
      </Space>

      <Card styles={{ body: { padding: 0 } }}>
        <div style={{ display: 'flex', flexWrap: 'wrap' }}>
          <div style={{ flex: '0 0 320px', minWidth: 240 }}>
            <ContentCover
              url={collection.coverUrl}
              title={collection.title}
              height={200}
              style={{ borderRadius: 0 }}
            />
          </div>
          <div style={{ flex: '1 1 320px', padding: 20 }}>
            <Typography.Title level={4} style={{ marginTop: 0 }}>
              {collection.title}
            </Typography.Title>
            <Space wrap size={6}>
              <Tag color={collection.publishState === 'PUBLISHED' ? 'green' : 'default'}>
                {t('common.moviesCount', { count: collection.itemCount })}
              </Tag>
              <Typography.Text type="secondary">
                {t('common.listedAt')}
                {formatDateTime(collection.publishedAt)}
              </Typography.Text>
            </Space>
            {collection.description ? (
              <Typography.Paragraph style={{ marginTop: 12 }}>
                {collection.description}
              </Typography.Paragraph>
            ) : null}
          </div>
        </div>
      </Card>

      <Card
        title={t('detail.collectionMovies')}
        size="small"
        extra={<Typography.Text type="secondary">{t('detail.onlyVisibleMovies')}</Typography.Text>}
      >
        {items.length === 0 ? (
          <Empty description={t('detail.noVisibleMovies')} image={Empty.PRESENTED_IMAGE_SIMPLE} />
        ) : (
          <Row gutter={[16, 16]}>
            {items.map((item) => (
              <Col key={item.id} xs={24} sm={12} md={8} lg={6}>
                <Card
                  size="small"
                  hoverable
                  onClick={() => navigate(`/movies/${item.id}`)}
                  styles={{ body: { padding: 0 } }}
                >
                  <ContentCover url={item.posterUrl} title={item.title} height={190} />
                  <div style={{ padding: '10px 12px' }}>
                    <Typography.Text strong ellipsis style={{ display: 'block' }}>
                      {item.title}
                    </Typography.Text>
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      {[
                        item.region,
                        formatDuration(item.durationMs),
                        t('common.playsCount', { count: formatCount(item.playCount) }),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Typography.Text>
                    <Space size={4} wrap style={{ marginTop: 6 }}>
                      {item.rating ? (
                        <Tag color="gold">
                          {item.rating} {t('common.scoreUnit')}
                        </Tag>
                      ) : null}
                      <Tag color={item.playable ? 'green' : 'default'}>
                        {item.playable ? t('common.playable') : t('common.notPlayable')}
                      </Tag>
                    </Space>
                  </div>
                </Card>
              </Col>
            ))}
          </Row>
        )}
      </Card>
    </Space>
  );
}
