// 发货管理：发货单列表、详情、手工签收与作废
//
// 发货是履约的入口：一个订单可以拆成多个包裹（多张发货单），每张单对应一个运单号。
// 签收是「完成订单」的触发条件，但只有全部发满且全部签收才算完单——
// 只签一个包裹就完结，剩下的货永远发不出去。
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Drawer,
  Empty,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import { useNavigate } from 'react-router-dom';
import {
  cancelShipment,
  deliverShipment,
  getShipment,
  pageShipments,
  type ShipmentView,
} from '../../api/mall';
import { hasPermission } from '../../utils/permission';
import {
  SHIPMENT_STATUS_COLOR,
  carrierLabel,
  formatDateTime,
  formatSpec,
  shipmentStatusLabel,
  shipmentStatusOptions,
} from '../../utils/dict';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';

/** 每页条数 */
const PAGE_SIZE = 10;

/**
 * 读取错误文案。
 *
 * @param error 异常对象
 * @returns 文案
 */
function errorText(error: unknown): string {
  return error instanceof Error ? error.message : tt('common.actionFailed');
}

export default function ShipmentPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [rows, setRows] = useState<ShipmentView[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>(undefined);
  const [detail, setDetail] = useState<ShipmentView | null>(null);
  const [cancelTarget, setCancelTarget] = useState<ShipmentView | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const canManage = hasPermission('sys:mall:shipment:manage');

  /** 加载列表 */
  const load = useCallback(
    async (page: number) => {
      setLoading(true);
      try {
        const result = await pageShipments({
          keyword: keyword.trim() || undefined,
          status,
          current: page,
          size: PAGE_SIZE,
        });
        setRows(result.records ?? []);
        setTotal(Number(result.total ?? 0));
        setCurrent(page);
      } catch (error) {
        message.error(errorText(error));
      } finally {
        setLoading(false);
      }
    },
    [keyword, status],
  );

  useEffect(() => {
    void load(1);
  }, [load]);

  /** 打开详情（列表行不带明细，详情要重新拉一次） */
  const openDetail = async (row: ShipmentView) => {
    try {
      setDetail(await getShipment(row.id));
    } catch (error) {
      message.error(errorText(error));
    }
  };

  /** 手工签收 */
  const runDeliver = async (row: ShipmentView) => {
    setBusy(true);
    try {
      await deliverShipment(row.id);
      message.success(t('shipment.delivered'));
      await load(current);
      if (detail?.id === row.id) {
        setDetail(await getShipment(row.id));
      }
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  /** 作废 */
  const runCancel = async () => {
    if (!cancelTarget) {
      return;
    }
    setBusy(true);
    try {
      await cancelShipment(cancelTarget.id, cancelReason.trim() || undefined);
      message.success(t('shipment.voided'));
      setCancelTarget(null);
      setCancelReason('');
      setDetail(null);
      await load(current);
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  const columns: TableProps<ShipmentView>['columns'] = [
    {
      title: t('shipment.colNo'),
      dataIndex: 'shipmentNo',
      width: 190,
      render: (value: string, row) => (
        <Button
          type="link"
          size="small"
          style={{ padding: 0 }}
          onClick={() => void openDetail(row)}
        >
          {value}
        </Button>
      ),
    },
    {
      title: t('shipment.colOrderNo'),
      dataIndex: 'orderNo',
      width: 180,
      render: (value: string, row) => (
        <Button
          type="link"
          size="small"
          style={{ padding: 0 }}
          onClick={() => navigate(`/order/${row.orderId}`)}
        >
          {value}
        </Button>
      ),
    },
    {
      title: t('shipment.colCarrier'),
      dataIndex: 'carrierName',
      width: 130,
      render: (value: string, row) => value || carrierLabel(row.carrierCode) || row.carrierCode,
    },
    { title: t('shipment.colTrackingNo'), dataIndex: 'trackingNo', width: 180 },
    {
      title: t('common.itemCount'),
      dataIndex: 'totalQuantity',
      width: 90,
      render: (value: number, row) =>
        t('format.piecesAndLines', { count: value, lines: row.itemCount }),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 100,
      render: (value: string) => (
        <Tag color={SHIPMENT_STATUS_COLOR[value]}>{shipmentStatusLabel(value)}</Tag>
      ),
    },
    {
      title: t('shipment.colShipTime'),
      dataIndex: 'shippedTime',
      width: 170,
      render: (value?: string) => formatDateTime(value),
    },
    {
      title: t('common.operation'),
      width: 160,
      render: (_, row) => (
        <Space size="small">
          <Button type="link" size="small" onClick={() => void openDetail(row)}>
            {t('common.details')}
          </Button>
          {canManage && row.status === 'SHIPPED' ? (
            <Popconfirm title={t('shipment.confirmSign')} onConfirm={() => void runDeliver(row)}>
              <Button type="link" size="small">
                {t('shipment.sign')}
              </Button>
            </Popconfirm>
          ) : null}
          {canManage && row.status === 'SHIPPED' ? (
            <Button
              type="link"
              size="small"
              danger
              onClick={() => {
                setCancelTarget(row);
                setCancelReason('');
              }}
            >
              {t('shipment.void')}
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <Card
      title={t('shipment.title')}
      extra={
        <Space wrap>
          <Input.Search
            allowClear
            style={{ width: 260 }}
            placeholder={t('shipment.searchPlaceholder')}
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            onSearch={() => void load(1)}
          />
          <Select
            allowClear
            style={{ width: 140 }}
            placeholder={t('common.statusPlaceholder')}
            value={status}
            options={shipmentStatusOptions()}
            onChange={(value?: string) => setStatus(value)}
          />
          <Button onClick={() => void load(current)}>{t('common.refresh')}</Button>
        </Space>
      }
    >
      <Alert type="info" showIcon style={{ marginBottom: 12 }} message={t('shipment.notice')} />
      <Table<ShipmentView>
        rowKey="id"
        size="middle"
        loading={loading}
        columns={columns}
        dataSource={rows}
        locale={{ emptyText: <Empty description={t('shipment.empty')} /> }}
        pagination={{
          current,
          pageSize: PAGE_SIZE,
          total,
          showSizeChanger: false,
          onChange: (page) => void load(page),
        }}
      />

      <Drawer
        title={
          detail
            ? t('shipment.detailTitleWithNo', { shipmentNo: detail.shipmentNo })
            : t('shipment.detailTitle')
        }
        width={720}
        open={detail !== null}
        onClose={() => setDetail(null)}
      >
        {detail ? (
          <>
            <Descriptions column={2} size="small" bordered>
              <Descriptions.Item label={t('shipment.labelStatus')}>
                <Tag color={SHIPMENT_STATUS_COLOR[detail.status]}>
                  {shipmentStatusLabel(detail.status)}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label={t('shipment.labelOrderNo')}>
                {detail.orderNo}
              </Descriptions.Item>
              <Descriptions.Item label={t('shipment.labelCarrier')}>
                {detail.carrierName}
              </Descriptions.Item>
              <Descriptions.Item label={t('shipment.labelTrackingNo')}>
                {detail.trackingNo}
              </Descriptions.Item>
              <Descriptions.Item label={t('shipment.labelShipTime')}>
                {formatDateTime(detail.shippedTime)}
              </Descriptions.Item>
              <Descriptions.Item label={t('shipment.labelDeliverTime')}>
                {formatDateTime(detail.deliveredTime)}
              </Descriptions.Item>
              {detail.cancelTime ? (
                <Descriptions.Item label={t('shipment.labelCancelTime')}>
                  {formatDateTime(detail.cancelTime)}
                </Descriptions.Item>
              ) : null}
              {detail.cancelReason ? (
                <Descriptions.Item label={t('shipment.labelCancelReason')}>
                  {detail.cancelReason}
                </Descriptions.Item>
              ) : null}
              <Descriptions.Item label={t('common.remark')} span={2}>
                {detail.remark || '-'}
              </Descriptions.Item>
            </Descriptions>

            <Typography.Title level={5} style={{ marginTop: 20 }}>
              {t('shipment.items')}
            </Typography.Title>
            <Table
              rowKey={(row) => String(row.orderItemId)}
              size="small"
              pagination={false}
              dataSource={detail.items ?? []}
              columns={[
                { title: t('common.product'), dataIndex: 'spuName' },
                { title: t('common.sku'), dataIndex: 'skuCode', width: 160 },
                {
                  title: t('common.spec'),
                  dataIndex: 'specJson',
                  width: 140,
                  render: (value?: string) => formatSpec(value),
                },
                { title: t('shipment.colShipQty'), dataIndex: 'quantity', width: 100 },
              ]}
            />

            {canManage && detail.status === 'SHIPPED' ? (
              <Space style={{ marginTop: 20 }}>
                <Popconfirm
                  title={t('shipment.confirmSign')}
                  onConfirm={() => void runDeliver(detail)}
                >
                  <Button type="primary" loading={busy}>
                    {t('shipment.markSigned')}
                  </Button>
                </Popconfirm>
                <Button
                  danger
                  onClick={() => {
                    setCancelTarget(detail);
                    setCancelReason('');
                  }}
                >
                  {t('shipment.voidShipment')}
                </Button>
              </Space>
            ) : null}
          </>
        ) : null}
      </Drawer>

      <Modal
        title={t('shipment.voidTitle')}
        open={cancelTarget !== null}
        confirmLoading={busy}
        onCancel={() => setCancelTarget(null)}
        onOk={runCancel}
      >
        <Typography.Paragraph type="secondary">{t('shipment.voidHint')}</Typography.Paragraph>
        <Input.TextArea
          rows={2}
          maxLength={255}
          placeholder={t('shipment.voidReasonPlaceholder')}
          value={cancelReason}
          onChange={(event) => setCancelReason(event.target.value)}
        />
      </Modal>
    </Card>
  );
}
