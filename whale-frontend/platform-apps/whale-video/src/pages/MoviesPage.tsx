// 电影页（M4）：热门 / 新片榜单 + 已上架片单 + 分类筛选与关键词搜索的电影库

import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Input,
  Pagination,
  Result,
  Row,
  Select,
  Space,
  Spin,
  Tag,
  Typography,
} from 'antd';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  fetchCategories,
  fetchCollectionPage,
  fetchMoviePage,
  fetchRankings,
  type CategoryView,
  type FeedSort,
  type MovieCollectionView,
  type MovieView,
  type PublicContentView,
} from '../api/video';
import { hasPermission } from '../api/client';
import ContentCover from '../components/ContentCover';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';
import { formatCount, formatDuration } from '../utils/videoDisplay';

/** 电影每页条数 */
const PAGE_SIZE = 12;

/** 榜单条数 */
const RANKING_SIZE = 10;

/** 片单展示数量 */
const COLLECTION_LIMIT = 8;

/** 榜单标签文案 */
function rankingTitle(label: string) {
  return <Typography.Text strong>{label}</Typography.Text>;
}

export default function MoviesPage() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const canBrowse = hasPermission('sys:video:browse');

  const [categories, setCategories] = useState<CategoryView[]>([]);
  const [collections, setCollections] = useState<MovieCollectionView[]>([]);
  const [hot, setHot] = useState<PublicContentView[]>([]);
  const [latest, setLatest] = useState<PublicContentView[]>([]);
  const [records, setRecords] = useState<MovieView[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [categoryId, setCategoryId] = useState<number | undefined>(undefined);
  const [sortBy, setSortBy] = useState<FeedSort>('LATEST');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!canBrowse) {
      return;
    }
    fetchCategories()
      .then((list) =>
        setCategories(
          list.filter(
            (item) => item.contentTypeScope === 'ALL' || item.contentTypeScope === 'MOVIE',
          ),
        ),
      )
      .catch(() => setCategories([]));
    fetchCollectionPage({ size: COLLECTION_LIMIT })
      .then((page) => setCollections(page.records))
      .catch(() => setCollections([]));
    fetchRankings({ type: 'MOVIE', size: RANKING_SIZE })
      .then((view) => {
        setHot(view.hot ?? []);
        setLatest(view.latest ?? []);
      })
      .catch(() => {
        setHot([]);
        setLatest([]);
      });
  }, [canBrowse]);

  useEffect(() => {
    if (!canBrowse) {
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetchMoviePage({
      current,
      size: PAGE_SIZE,
      keyword: keyword || undefined,
      categoryId,
      sortBy,
    })
      .then((page) => {
        if (cancelled) {
          return;
        }
        setRecords(page.records);
        setTotal(page.total);
        setError(null);
      })
      .catch((reason: unknown) => {
        if (cancelled) {
          return;
        }
        const text = reason instanceof Error ? reason.message : tt('runtime.movieListLoadFailed');
        setError(text);
        setRecords([]);
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [canBrowse, current, keyword, categoryId, sortBy]);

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

  const renderRanking = (title: string, items: PublicContentView[]) => (
    <Card title={rankingTitle(title)} size="small" style={{ flex: '1 1 420px', minWidth: 320 }}>
      {items.length === 0 ? (
        <Empty description={t('videos.rankingEmpty')} image={Empty.PRESENTED_IMAGE_SIMPLE} />
      ) : (
        <Space direction="vertical" size={6} style={{ width: '100%' }}>
          {items.map((item, index) => (
            <div
              key={item.id}
              style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}
              onClick={() => navigate(`/movies/${item.id}`)}
            >
              <Typography.Text type={index < 3 ? 'danger' : 'secondary'} style={{ width: 22 }}>
                {index + 1}
              </Typography.Text>
              <Typography.Text ellipsis style={{ flex: 1 }}>
                {item.title}
              </Typography.Text>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {t('common.playsCount', { count: formatCount(item.playCount) })}
              </Typography.Text>
            </div>
          ))}
        </Space>
      )}
    </Card>
  );

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Typography.Title level={3} style={{ margin: 0 }}>
        {t('videos.movies')}
      </Typography.Title>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
        {renderRanking(t('videos.rankingHot'), hot)}
        {renderRanking(t('videos.rankingNew'), latest)}
      </div>

      <Card
        title={t('videos.collections')}
        size="small"
        extra={
          <Typography.Text type="secondary">
            {t('videos.collectionCount', { count: collections.length })}
          </Typography.Text>
        }
      >
        {collections.length === 0 ? (
          <Empty description={t('videos.collectionEmpty')} image={Empty.PRESENTED_IMAGE_SIMPLE} />
        ) : (
          <Row gutter={[16, 16]}>
            {collections.map((item) => (
              <Col key={item.id} xs={24} sm={12} md={8} lg={6}>
                <Card
                  size="small"
                  hoverable
                  onClick={() => navigate(`/collections/${item.id}`)}
                  styles={{ body: { padding: 0 } }}
                >
                  <ContentCover url={item.coverUrl} title={item.title} height={120} />
                  <div style={{ padding: '10px 12px' }}>
                    <Typography.Text strong ellipsis style={{ display: 'block' }}>
                      {item.title}
                    </Typography.Text>
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      {t('common.moviesCount', { count: item.itemCount })}
                    </Typography.Text>
                  </div>
                </Card>
              </Col>
            ))}
          </Row>
        )}
      </Card>

      <Card
        title={t('videos.library')}
        size="small"
        extra={
          <Space wrap>
            <Select<FeedSort>
              value={sortBy}
              style={{ width: 120 }}
              options={[
                { value: 'LATEST', label: t('enum.latestListed') },
                { value: 'HOT', label: t('enum.hotPlayed') },
              ]}
              onChange={(value) => {
                setSortBy(value);
                setCurrent(1);
              }}
            />
            <Select<number>
              value={categoryId}
              allowClear
              placeholder={t('common.allCategories')}
              style={{ width: 150 }}
              options={categories.map((category) => ({ value: category.id, label: category.name }))}
              onChange={(value) => {
                setCategoryId(value);
                setCurrent(1);
              }}
            />
            <Input.Search
              value={keyword}
              allowClear
              placeholder={t('videos.searchMoviePlaceholder')}
              style={{ width: 260 }}
              onChange={(event) => {
                setKeyword(event.target.value);
                if (!event.target.value) {
                  setCurrent(1);
                }
              }}
              onSearch={(value) => {
                setKeyword(value.trim());
                setCurrent(1);
              }}
            />
          </Space>
        }
      >
        {error ? (
          <Alert style={{ marginBottom: 12 }} type="warning" showIcon message={error} />
        ) : null}
        {loading && records.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center' }}>
            <Spin />
          </div>
        ) : records.length === 0 ? (
          <Empty
            description={keyword ? t('videos.emptyMovieMatch') : t('videos.emptyMovieListed')}
            image={Empty.PRESENTED_IMAGE_SIMPLE}
          />
        ) : (
          <Row gutter={[16, 16]}>
            {records.map((record) => (
              <Col key={record.id} xs={24} sm={12} md={8} lg={6}>
                <Card
                  size="small"
                  hoverable
                  onClick={() => navigate(`/movies/${record.id}`)}
                  styles={{ body: { padding: 0 } }}
                >
                  <ContentCover url={record.posterUrl} title={record.title} height={190} />
                  <div style={{ padding: '10px 12px' }}>
                    <Typography.Text strong ellipsis style={{ display: 'block' }}>
                      {record.title}
                    </Typography.Text>
                    {record.originalTitle ? (
                      <Typography.Text
                        type="secondary"
                        ellipsis
                        style={{ display: 'block', fontSize: 12 }}
                      >
                        {record.originalTitle}
                      </Typography.Text>
                    ) : null}
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      {[record.region, record.releaseDate, formatDuration(record.durationMs)]
                        .filter(Boolean)
                        .join(' · ') || t('videos.movies')}
                    </Typography.Text>
                    <Space size={4} wrap style={{ marginTop: 6 }}>
                      {record.rating ? (
                        <Tag color="gold">
                          {record.rating} {t('common.scoreUnit')}
                        </Tag>
                      ) : null}
                      <Tag color={record.playable ? 'green' : 'default'}>
                        {record.playable ? t('common.playable') : t('common.notPlayable')}
                      </Tag>
                    </Space>
                  </div>
                </Card>
              </Col>
            ))}
          </Row>
        )}

        {total > 0 ? (
          <div style={{ marginTop: 16, textAlign: 'right' }}>
            <Pagination
              current={current}
              pageSize={PAGE_SIZE}
              total={total}
              showSizeChanger={false}
              showTotal={(count) => t('common.totalMovies', { count })}
              onChange={(page) => setCurrent(page)}
            />
          </div>
        ) : null}
      </Card>
    </Space>
  );
}
