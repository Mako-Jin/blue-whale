// 视频首页：聚合最新短视频 / 视频 / 电影 + 分类入口（M2 起接入真实数据）

import { Alert, App, Button, Card, Col, Empty, Result, Row, Space, Tag, Typography } from 'antd';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  fetchHome,
  fetchMeta,
  type HomeView,
  type PublicContentView,
  type VideoMeta,
} from '../api/video';
import { hasPermission } from '../api/client';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';
import { formatCount, formatDuration } from '../utils/videoDisplay';

export default function HomePage() {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const { t } = useI18n();
  const canBrowse = hasPermission('sys:video:browse');

  const [home, setHome] = useState<HomeView | null>(null);
  const [meta, setMeta] = useState<VideoMeta | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!canBrowse) {
      return;
    }
    fetchHome()
      .then((data) => {
        setHome(data);
        setError(null);
      })
      .catch((reason: unknown) => {
        const text = reason instanceof Error ? reason.message : tt('runtime.homeLoadFailed');
        setError(text);
        message.error(text);
      });
    fetchMeta()
      .then(setMeta)
      .catch(() => message.error(tt('runtime.metaLoadFailed')));
  }, [canBrowse, message]);

  if (!canBrowse) {
    return (
      <Result
        status="403"
        title={t('shell.noBrowsePermission')}
        subTitle={t('shell.browsePermissionHint', { section: t('home.platform') })}
      />
    );
  }

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Typography.Title level={3} style={{ margin: 0 }}>
        {t('home.platform')}
      </Typography.Title>
      {error ? <Alert type="warning" showIcon message={error} /> : null}
      <Alert
        type="info"
        showIcon
        message={t('home.introMessage')}
        description={t('home.introDesc')}
        action={<Button onClick={() => navigate('/shorts')}>{t('home.goShorts')}</Button>}
      />

      {home?.categories?.length ? (
        <Card title={t('home.categories')} size="small">
          <Space wrap>
            {home.categories.map((category) => (
              <Tag
                key={category.id}
                color="blue"
                style={{ cursor: category.contentTypeScope === 'MOVIE' ? 'default' : 'pointer' }}
                onClick={() => {
                  if (category.contentTypeScope !== 'MOVIE') {
                    navigate('/shorts');
                  }
                }}
              >
                {category.name}
              </Tag>
            ))}
          </Space>
        </Card>
      ) : null}

      <ContentSection
        title={t('home.latestShorts')}
        records={home?.shorts}
        emptyText={t('home.shortsEmpty')}
        onOpen={(record) => navigate(`/shorts/${record.id}`)}
        extra={
          <Button type="link" onClick={() => navigate('/shorts')}>
            {t('home.allShorts')}
          </Button>
        }
      />
      <ContentSection
        title={t('home.videos')}
        records={home?.videos}
        emptyText={t('home.videosEmpty')}
        onOpen={() => navigate('/videos')}
        extra={
          <Button type="link" onClick={() => navigate('/videos')}>
            {t('home.allVideos')}
          </Button>
        }
      />
      <ContentSection
        title={t('home.movies')}
        records={home?.movies}
        emptyText={t('home.moviesEmpty')}
        onOpen={() => navigate('/movies')}
        extra={
          <Button type="link" onClick={() => navigate('/movies')}>
            {t('home.allMovies')}
          </Button>
        }
      />

      {meta ? (
        <Card title={t('home.capabilities')} size="small">
          <Space wrap size={24}>
            <Typography.Text type="secondary">
              {t('home.service', { service: meta.service })}
            </Typography.Text>
            <Typography.Text type="secondary">
              {t('home.declarationVersion', { version: meta.declarationVersion })}
            </Typography.Text>
            <Typography.Text type="secondary">
              {t('home.ticketTtl', {
                ttl: meta.playTicketTtlSeconds,
                refresh: meta.playTicketRefreshSeconds,
              })}
            </Typography.Text>
            <Typography.Text type="secondary">
              {t('home.commentPreAudit', {
                value: meta.commentPreAudit ? t('common.yes') : t('common.no'),
              })}
            </Typography.Text>
          </Space>
        </Card>
      ) : null}
    </Space>
  );
}

function ContentSection({
  title,
  records,
  emptyText,
  onOpen,
  extra,
}: {
  title: string;
  records?: PublicContentView[];
  emptyText: string;
  onOpen: (record: PublicContentView) => void;
  extra?: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <Card title={title} size="small" extra={extra}>
      {records?.length ? (
        <Row gutter={[16, 16]}>
          {records.map((record) => (
            <Col key={record.id} xs={24} sm={12} md={8} lg={6}>
              <Card size="small" hoverable onClick={() => onOpen(record)}>
                <Space direction="vertical" size={4} style={{ width: '100%' }}>
                  <Typography.Text strong ellipsis>
                    {record.title}
                  </Typography.Text>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {record.creatorName || t('common.creator')} ·{' '}
                    {formatDuration(record.durationMs)} ·{' '}
                    {t('common.playsCount', { count: formatCount(record.playCount) })}
                  </Typography.Text>
                  <Space size={4}>
                    <Tag color={record.playable ? 'green' : 'default'}>
                      {record.playable ? t('common.playable') : t('common.notPlayable')}
                    </Tag>
                    {record.tags?.slice(0, 1).map((tag) => (
                      <Tag key={tag}>{tag}</Tag>
                    ))}
                  </Space>
                </Space>
              </Card>
            </Col>
          ))}
        </Row>
      ) : (
        <Empty description={emptyText} image={Empty.PRESENTED_IMAGE_SIMPLE} />
      )}
    </Card>
  );
}
