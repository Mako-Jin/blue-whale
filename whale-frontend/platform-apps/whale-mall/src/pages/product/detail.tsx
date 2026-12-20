// 商品详情：主信息 + 规格（价目与库存）一览
import { parseEntityId } from '@bluewhale/whale-common-tools';
import { useCallback, useEffect, useState } from 'react';
import { Button, Card, Descriptions, Space, Spin, Table, Tag, Typography, message } from 'antd';
import type { TableProps } from 'antd';
import { useNavigate, useParams } from 'react-router-dom';
import { getProduct, type SkuView, type SpuDetailView } from '../../api/mall';
import {
  ENABLE_STATUS_COLOR,
  SPU_STATUS_COLOR,
  enableStatusLabel,
  formatDateTime,
  formatMoney,
  formatSpec,
  priceTypeLabel,
  spuStatusLabel,
} from '../../utils/dict';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';

/**
 * 读取错误文案。
 *
 * @param error 异常对象
 * @returns 文案
 */
function errorText(error: unknown): string {
  return error instanceof Error ? error.message : tt('common.loadFailed');
}

export default function ProductDetailPage() {
  const { t } = useI18n();
  const { id: idParam } = useParams<{ id: string }>();
  const id = parseEntityId(idParam);
  const navigate = useNavigate();
  const [detail, setDetail] = useState<SpuDetailView | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!id) {
      return;
    }
    setLoading(true);
    try {
      setDetail(await getProduct(id));
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const columns: TableProps<SkuView>['columns'] = [
    { title: t('common.skuCode'), dataIndex: 'skuCode', width: 180 },
    {
      title: t('common.spec'),
      dataIndex: 'specJson',
      render: (value?: string) => formatSpec(value),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 90,
      render: (value: string) => (
        <Tag color={ENABLE_STATUS_COLOR[value]}>{enableStatusLabel(value)}</Tag>
      ),
    },
    {
      title: t('product.priceList'),
      dataIndex: 'prices',
      width: 240,
      render: (_, row) =>
        row.prices && row.prices.length > 0 ? (
          <Space direction="vertical" size={0}>
            {row.prices.map((price) => (
              <Typography.Text key={price.priceType} type="secondary">
                {priceTypeLabel(price.priceType)}：
                {formatMoney(price.price, price.priceType === 'POINTS' ? 'POINTS' : 'CASH')}
              </Typography.Text>
            ))}
          </Space>
        ) : (
          <Typography.Text type="danger">{t('product.noPrice')}</Typography.Text>
        ),
    },
    {
      title: t('product.available'),
      dataIndex: 'availableQty',
      width: 90,
      render: (value?: number) => (value === undefined ? '-' : value),
    },
    {
      title: t('product.reserved'),
      dataIndex: 'reservedQty',
      width: 100,
      render: (value?: number) => (value === undefined ? '-' : value),
    },
  ];

  return (
    <Card
      title={t('product.detailTitle')}
      extra={
        <Space>
          <Button onClick={() => navigate('/product')}>{t('order.backToList')}</Button>
          <Button type="primary" onClick={() => void load()}>
            {t('common.refresh')}
          </Button>
        </Space>
      }
    >
      <Spin spinning={loading}>
        {detail ? (
          <>
            <Descriptions column={3} size="small" bordered>
              <Descriptions.Item label={t('product.code')}>{detail.spuCode}</Descriptions.Item>
              <Descriptions.Item label={t('product.name')}>{detail.spuName}</Descriptions.Item>
              <Descriptions.Item label={t('common.status')}>
                <Tag color={SPU_STATUS_COLOR[detail.status]}>{spuStatusLabel(detail.status)}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label={t('product.category')}>
                {detail.categoryName || detail.categoryId}
              </Descriptions.Item>
              <Descriptions.Item label={t('product.brand')}>
                {detail.brand || '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('common.updateTime')}>
                {formatDateTime(detail.updateTime)}
              </Descriptions.Item>
              <Descriptions.Item label={t('product.mainImageLabel')} span={3}>
                {detail.mainImage ? (
                  <Typography.Link href={detail.mainImage} target="_blank">
                    {detail.mainImage}
                  </Typography.Link>
                ) : (
                  '-'
                )}
              </Descriptions.Item>
              <Descriptions.Item label={t('product.detailLabel')} span={3}>
                <Typography.Paragraph style={{ marginBottom: 0, whiteSpace: 'pre-wrap' }}>
                  {detail.detail || '-'}
                </Typography.Paragraph>
              </Descriptions.Item>
            </Descriptions>

            <Typography.Title level={5} style={{ marginTop: 20 }}>
              {t('product.specStock')}
            </Typography.Title>
            <Table<SkuView>
              rowKey="id"
              size="small"
              columns={columns}
              dataSource={detail.skus ?? []}
              pagination={false}
            />
          </>
        ) : (
          <Typography.Text type="secondary">{t('common.noData')}</Typography.Text>
        )}
      </Spin>
    </Card>
  );
}
