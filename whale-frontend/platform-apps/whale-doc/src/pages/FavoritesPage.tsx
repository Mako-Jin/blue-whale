// 我的收藏：分页展示收藏页面，支持取消收藏与跳转

import { useCallback, useEffect, useState } from 'react';
import { App, Button, Card, Empty, List, Pagination, Space, Spin, Tag, Typography } from 'antd';
import { FileTextOutlined, StarFilled } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import { starApi } from '../api/star';
import type { DocStarItem } from '../api/types';
import { formatTime } from '../utils/docContent';
import { useI18n } from '../i18n';
import { STATUS_COLOR, statusLabel } from '../utils/docLabels';

const { Text } = Typography;

/** 每页条数 */
const PAGE_SIZE = 10;

export default function FavoritesPage() {
  const { message } = App.useApp();
  const { t } = useI18n();
  const [items, setItems] = useState<DocStarItem[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await starApi.page(current, PAGE_SIZE);
      setItems(result.records);
      setTotal(Number(result.total));
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoading(false);
    }
  }, [current, message]);

  useEffect(() => {
    void load();
  }, [load]);

  const unstar = async (item: DocStarItem) => {
    try {
      const result = await starApi.toggle(item.pageId);
      if (!result.starred) {
        message.success(t('favorite.unstarred'));
      }
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  return (
    <Card>
      <Space align="center" style={{ marginBottom: 16 }}>
        <StarFilled style={{ color: '#faad14' }} />
        <Typography.Title level={5} style={{ margin: 0 }}>
          {t('favorite.title')}
        </Typography.Title>
        <Text type="secondary">{t('favorite.count', { count: total })}</Text>
      </Space>

      <Spin spinning={loading}>
        <List
          dataSource={items}
          locale={{
            emptyText: <Empty description={t('favorite.empty')} />,
          }}
          renderItem={(item) => (
            <List.Item
              className="doc-result-item"
              actions={[
                <Button key="unstar" type="link" size="small" onClick={() => void unstar(item)}>
                  {t('favorite.unstar')}
                </Button>,
              ]}
            >
              <List.Item.Meta
                avatar={<FileTextOutlined />}
                title={
                  <Space size={8} wrap>
                    <Link to={`/space/${item.spaceId}?pageId=${item.pageId}`}>{item.title}</Link>
                    <Tag color={STATUS_COLOR[item.status]}>{statusLabel(item.status)}</Tag>
                    <Text type="secondary">{item.spaceName}</Text>
                  </Space>
                }
                description={
                  <Text type="secondary">
                    {t('favorite.metaLine', {
                      starredAt: formatTime(item.starredAt),
                      updatedAt: formatTime(item.updateTime),
                      slug: item.slug,
                    })}
                  </Text>
                }
              />
            </List.Item>
          )}
        />
      </Spin>

      {total > PAGE_SIZE && (
        <div style={{ marginTop: 16, textAlign: 'right' }}>
          <Pagination
            current={current}
            pageSize={PAGE_SIZE}
            total={total}
            showSizeChanger={false}
            onChange={setCurrent}
          />
        </div>
      )}
    </Card>
  );
}
