// 售后单：买家看自己的，运营看全量并可审核
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Descriptions,
  Image,
  Input,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import {
  approveAfterSale,
  cancelAfterSale,
  getAfterSale,
  pageAfterSaleAdmin,
  pageMyAfterSale,
  rejectAfterSale,
  type AfterSaleLineView,
  type AfterSaleView,
} from '../../api/mall';
import { hasPermission } from '../../utils/permission';
import {
  AFTER_SALE_STATUS_COLOR,
  afterSaleStatusLabel,
  afterSaleStatusOptions,
  afterSaleTypeLabel,
  formatDateTime,
  formatMoney,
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
  return error instanceof Error ? error.message : tt('common.actionFailed');
}

export default function AfterSalePage() {
  const { t } = useI18n();
  const [rows, setRows] = useState<AfterSaleView[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [status, setStatus] = useState<string | undefined>();
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState<AfterSaleView | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [auditRemark, setAuditRemark] = useState('');

  const canList = hasPermission('sys:mall:aftersale:list');
  const canAudit = hasPermission('sys:mall:aftersale:audit');

  /** 加载列表：有运营权限走全量，否则只看自己 */
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const query = { status, keyword: keyword.trim() || undefined, current: page, size };
      const result = canList ? await pageAfterSaleAdmin(query) : await pageMyAfterSale(query);
      setRows(result.records ?? []);
      setTotal(Number(result.total ?? 0));
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setLoading(false);
    }
  }, [canList, keyword, page, size, status]);

  useEffect(() => {
    void load();
  }, [load]);

  /** 打开详情 */
  const openDetail = async (id: number) => {
    try {
      setDetail(await getAfterSale(id));
      setAuditRemark('');
      setDetailOpen(true);
    } catch (error) {
      message.error(errorText(error));
    }
  };

  /** 审核：通过会立即发起退款 */
  const audit = async (action: 'approve' | 'reject') => {
    if (!detail) {
      return;
    }
    setBusy(true);
    try {
      if (action === 'approve') {
        await approveAfterSale(detail.id, auditRemark.trim() || undefined);
        message.success(t('aftersale.approved'));
      } else {
        await rejectAfterSale(detail.id, auditRemark.trim() || undefined);
        message.success(t('aftersale.rejected'));
      }
      setDetailOpen(false);
      await load();
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  /** 撤销售后（仅待审核） */
  const cancel = async (id: number) => {
    setBusy(true);
    try {
      await cancelAfterSale(id);
      message.success(t('aftersale.cancelled'));
      setDetailOpen(false);
      await load();
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  const columns: TableProps<AfterSaleView>['columns'] = [
    {
      title: t('aftersale.colNo'),
      dataIndex: 'afterSaleNo',
      width: 200,
      render: (value: string, row) => <a onClick={() => void openDetail(row.id)}>{value}</a>,
    },
    { title: t('aftersale.colOrderNo'), dataIndex: 'orderNo', width: 200 },
    {
      title: t('aftersale.colType'),
      dataIndex: 'type',
      width: 110,
      render: (value: string) => afterSaleTypeLabel(value),
    },
    {
      title: t('aftersale.colRefundAmount'),
      dataIndex: 'refundAmount',
      width: 120,
      render: (value: number) => formatMoney(value),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 110,
      render: (value: string) => (
        <Tag color={AFTER_SALE_STATUS_COLOR[value]}>{afterSaleStatusLabel(value)}</Tag>
      ),
    },
    { title: t('aftersale.colReason'), dataIndex: 'reason', width: 140 },
    {
      title: t('aftersale.colCreateTime'),
      dataIndex: 'createTime',
      width: 170,
      render: (value?: string) => formatDateTime(value),
    },
    {
      title: t('aftersale.colAuditor'),
      dataIndex: 'auditUserName',
      width: 120,
      render: (value?: string) => value || '-',
    },
    {
      title: t('common.operation'),
      width: 150,
      render: (_: unknown, row) => (
        <Space>
          <a onClick={() => void openDetail(row.id)}>{t('common.details')}</a>
          {canAudit && row.status === 'CREATED' && (
            <a onClick={() => void openDetail(row.id)}>{t('aftersale.audit')}</a>
          )}
        </Space>
      ),
    },
  ];

  const lineColumns: TableProps<AfterSaleLineView>['columns'] = [
    { title: t('common.product'), dataIndex: 'spuName' },
    { title: t('common.sku'), dataIndex: 'skuCode', width: 160 },
    {
      title: t('aftersale.colUnitPrice'),
      dataIndex: 'unitPrice',
      width: 110,
      render: (value: number) => formatMoney(value),
    },
    { title: t('aftersale.colRefundQty'), dataIndex: 'quantity', width: 110 },
    {
      title: t('aftersale.colRefundAmountLine'),
      dataIndex: 'amount',
      width: 110,
      render: (value: number) => formatMoney(value),
    },
  ];

  return (
    <Card
      title={t('aftersale.title')}
      extra={
        <Space>
          <Select
            allowClear
            placeholder={t('common.statusPlaceholder')}
            style={{ width: 140 }}
            value={status}
            options={afterSaleStatusOptions()}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          />
          <Input.Search
            allowClear
            placeholder={t('aftersale.searchPlaceholder')}
            style={{ width: 220 }}
            onSearch={(value) => {
              setKeyword(value);
              setPage(1);
            }}
          />
          <Button onClick={() => void load()}>{t('common.refresh')}</Button>
        </Space>
      }
    >
      <Table<AfterSaleView>
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1400 }}
        pagination={{
          current: page,
          pageSize: size,
          total,
          showSizeChanger: true,
          onChange: (nextPage, nextSize) => {
            setPage(nextPage);
            setSize(nextSize);
          },
        }}
      />

      <Modal
        title={
          detail
            ? t('aftersale.detailTitleWithNo', { afterSaleNo: detail.afterSaleNo })
            : t('aftersale.detailTitle')
        }
        open={detailOpen}
        width={720}
        confirmLoading={busy}
        onCancel={() => setDetailOpen(false)}
        footer={
          detail ? (
            <Space>
              <Button onClick={() => setDetailOpen(false)}>{t('common.close')}</Button>
              {detail.status === 'CREATED' && (
                <Button danger onClick={() => void cancel(detail.id)}>
                  {t('aftersale.cancel')}
                </Button>
              )}
              {canAudit && detail.status === 'CREATED' && (
                <>
                  <Button danger onClick={() => void audit('reject')}>
                    {t('aftersale.reject')}
                  </Button>
                  <Button type="primary" onClick={() => void audit('approve')}>
                    {t('aftersale.approve')}
                  </Button>
                </>
              )}
            </Space>
          ) : null
        }
      >
        {detail ? (
          <>
            <Descriptions column={2} size="small" bordered>
              <Descriptions.Item label={t('aftersale.colNo')}>
                {detail.afterSaleNo}
              </Descriptions.Item>
              <Descriptions.Item label={t('aftersale.colOrderNo')}>
                {detail.orderNo}
              </Descriptions.Item>
              <Descriptions.Item label={t('aftersale.labelType')}>
                {afterSaleTypeLabel(detail.type)}
              </Descriptions.Item>
              <Descriptions.Item label={t('aftersale.labelStatus')}>
                <Tag color={AFTER_SALE_STATUS_COLOR[detail.status]}>
                  {afterSaleStatusLabel(detail.status)}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label={t('aftersale.labelRefundAmount')}>
                <Typography.Text strong>{formatMoney(detail.refundAmount)}</Typography.Text>
              </Descriptions.Item>
              <Descriptions.Item label={t('aftersale.labelApplyTime')}>
                {formatDateTime(detail.createTime)}
              </Descriptions.Item>
              <Descriptions.Item label={t('aftersale.labelReason')}>
                {detail.reason || '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('aftersale.labelAuditor')}>
                {detail.auditUserName || '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('aftersale.labelAuditTime')}>
                {formatDateTime(detail.auditTime)}
              </Descriptions.Item>
              <Descriptions.Item label={t('aftersale.labelRefundTime')}>
                {formatDateTime(detail.refundTime)}
              </Descriptions.Item>
              <Descriptions.Item label={t('aftersale.labelDescription')} span={2}>
                {detail.description || '-'}
              </Descriptions.Item>
              {(detail.images ?? '').trim() !== '' && (
                <Descriptions.Item label={t('aftersale.labelImages')} span={2}>
                  <Image.PreviewGroup>
                    <Space wrap>
                      {(detail.images ?? '')
                        .split(',')
                        .map((url) => url.trim())
                        .filter(Boolean)
                        .map((url) => (
                          <Image
                            key={url}
                            src={url}
                            width={64}
                            height={64}
                            style={{ objectFit: 'cover' }}
                          />
                        ))}
                    </Space>
                  </Image.PreviewGroup>
                </Descriptions.Item>
              )}
              <Descriptions.Item label={t('aftersale.labelAuditRemark')} span={2}>
                {detail.auditRemark || '-'}
              </Descriptions.Item>
            </Descriptions>

            <Typography.Title level={5} style={{ marginTop: 16 }}>
              {t('aftersale.items')}
            </Typography.Title>
            <Table<AfterSaleLineView>
              rowKey="id"
              size="small"
              pagination={false}
              columns={lineColumns}
              dataSource={detail.items ?? []}
            />

            {canAudit && detail.status === 'CREATED' && (
              <Input.TextArea
                style={{ marginTop: 16 }}
                rows={2}
                maxLength={255}
                placeholder={t('aftersale.auditPlaceholder')}
                value={auditRemark}
                onChange={(event) => setAuditRemark(event.target.value)}
              />
            )}
          </>
        ) : (
          <Typography.Text type="secondary">{t('common.noData')}</Typography.Text>
        )}
      </Modal>
    </Card>
  );
}
