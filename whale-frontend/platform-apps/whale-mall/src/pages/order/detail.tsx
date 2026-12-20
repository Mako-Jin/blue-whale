// 订单详情：单据信息、金额构成、行明细与状态动作
import { parseEntityId } from '@bluewhale/whale-common-tools';
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Descriptions,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  Typography,
  Upload,
  message,
} from 'antd';
import type { TableProps, UploadFile } from 'antd';
import { useNavigate, useParams } from 'react-router-dom';
import {
  applyAfterSale,
  cancelOrder,
  completeOrder,
  getOrder,
  payOrder,
  refundOrder,
  createShipment,
  listShipmentsByOrder,
  uploadAfterSaleImage,
  type OrderLineView,
  type OrderView,
  type ShipmentView,
} from '../../api/mall';
import { hasPermission } from '../../utils/permission';
import {
  DEFAULT_AFTER_SALE_REASON,
  ORDER_STATUS_COLOR,
  SHIPMENT_STATUS_COLOR,
  afterSaleReasonOptions,
  afterSaleTypeOptions,
  carrierOptions,
  formatDateTime,
  formatMoney,
  formatShipProgress,
  formatSpec,
  modeLabel,
  orderStatusLabel,
  priceTypeLabel,
  settlementLabel,
  shipmentStatusLabel,
} from '../../utils/dict';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';

/** 可发起售后的订单状态（已收款才谈得上退款） */
const AFTER_SALE_ALLOWED_STATUS = ['PAID', 'SHIPPED', 'COMPLETED'];

/**
 * 读取错误文案。
 *
 * @param error 异常对象
 * @returns 文案
 */
function errorText(error: unknown): string {
  return error instanceof Error ? error.message : tt('common.loadFailed');
}

/**
 * 本次退数量对应的可退金额（与后端同一口径）。
 *
 * <p>基数用行实付额（小计 − 分摊优惠 + 分摊运费）而不是快照价：
 * 一张 8 折券的订单按原价退，等于把两成优惠折现送给买家。</p>
 *
 * <p>分次退同一行时最后一次取剩余，不再按比例算一遍——
 * 逐次四舍五入的合计常常差一分钱，对账时这一分钱最难查。前端拿不到
 * 已退金额，这里按「实付 × 已退占比」估算，最终数字以售后单为准。</p>
 *
 * @param row 订单行
 * @param quantity 本次退数量
 * @returns 预估可退金额
 */
function refundableShare(row: OrderLineView, quantity: number): number {
  const total = row.quantity ?? 0;
  if (total <= 0 || quantity <= 0) {
    return 0;
  }
  const net = row.netAmount ?? row.amount ?? 0;
  const refunded = row.refundedQuantity ?? 0;
  const raw =
    refunded + quantity >= total
      ? Math.max(0, net - (net * refunded) / total)
      : (net * quantity) / total;
  return Math.round(raw * 100) / 100;
}

/**
 * 行实付额（老订单没有分摊字段时回落到小计）。
 *
 * @param row 订单行
 * @returns 实付金额
 */
function netOf(row: OrderLineView): number {
  return row.netAmount ?? row.amount ?? 0;
}

export default function OrderDetailPage() {
  const { t } = useI18n();
  const { id: idParam } = useParams<{ id: string }>();
  const id = parseEntityId(idParam);
  const navigate = useNavigate();
  const [order, setOrder] = useState<OrderView | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundReason, setRefundReason] = useState('');
  const [afterSaleOpen, setAfterSaleOpen] = useState(false);
  const [afterSaleType, setAfterSaleType] = useState('REFUND_ONLY');
  const [afterSaleReason, setAfterSaleReason] = useState(DEFAULT_AFTER_SALE_REASON);
  const [afterSaleDescription, setAfterSaleDescription] = useState('');
  const [afterSaleQty, setAfterSaleQty] = useState<Record<number, number>>({});
  const [afterSaleFiles, setAfterSaleFiles] = useState<UploadFile[]>([]);
  const [afterSaleImageUrls, setAfterSaleImageUrls] = useState<string[]>([]);
  const [shipments, setShipments] = useState<ShipmentView[]>([]);
  const [shipOpen, setShipOpen] = useState(false);
  const [carrierCode, setCarrierCode] = useState('SF');
  const [carrierName, setCarrierName] = useState('');
  const [trackingNo, setTrackingNo] = useState('');
  const [shipRemark, setShipRemark] = useState('');
  const [shipQty, setShipQty] = useState<Record<number, number>>({});

  // 发货入口与后端发货单接口一致：POST /mall/v1/shipment 校验 sys:mall:shipment:manage
  // （原 sys:mall:order:manage 为已退役死码，V87 已清理，不再有接口绑定）
  const canManage = hasPermission('sys:mall:shipment:manage');
  const canCancel = hasPermission('sys:mall:order:cancel');
  const canRefund = hasPermission('sys:mall:order:refund');
  const canApplyAfterSale = hasPermission('sys:mall:aftersale:apply');

  /** 还有可发数量、且订单处于已支付/已发货时才允许继续发货（拆包） */
  const canShipNow =
    (order?.status === 'PAID' || order?.status === 'SHIPPED') &&
    (order?.items ?? []).some((row) => (row.shippableQuantity ?? 0) > 0);

  /** 加载详情 */
  const load = useCallback(async () => {
    if (!id) {
      return;
    }
    setLoading(true);
    try {
      const data = await getOrder(id);
      setOrder(data);
      // 发货单单独查：列表视图不带明细，详情页要看到每个包裹发了哪几件
      setShipments(await listShipmentsByOrder(data.orderNo).catch(() => []));
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  /** 取消 */
  const submitCancel = async () => {
    if (!order) {
      return;
    }
    setBusy(true);
    try {
      await cancelOrder(order.id, cancelReason.trim() || undefined);
      message.success(t('order.cancelled'));
      setCancelOpen(false);
      setCancelReason('');
      await load();
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  /** 发起支付（MOCK 即时成功，随后 whale-pay 回调推进订单状态） */
  const submitPay = async () => {
    if (!order) {
      return;
    }
    setBusy(true);
    try {
      const payNo = await payOrder(order.id);
      message.success(t('order.payStarted', { payNo }));
      await load();
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  /** 整单退款 */
  const submitRefund = async () => {
    if (!order) {
      return;
    }
    setBusy(true);
    try {
      await refundOrder(order.id, refundReason.trim() || undefined);
      message.success(t('order.refundStarted'));
      setRefundOpen(false);
      setRefundReason('');
      await load();
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  /**
   * 打开售后弹窗：默认按每行可退数量预填。
   *
   * <p>预填成 0 会让用户每次都要手动选，预填满额又容易误退整单，
   * 折中为「预填 0、点行才计数」，提交时只收大于 0 的行。</p>
   */
  const openAfterSale = () => {
    setAfterSaleQty({});
    setAfterSaleType('REFUND_ONLY');
    setAfterSaleReason(DEFAULT_AFTER_SALE_REASON);
    setAfterSaleDescription('');
    setAfterSaleFiles([]);
    setAfterSaleImageUrls([]);
    setAfterSaleOpen(true);
  };

  /** 提交售后申请（金额由后端按行快照价计算） */
  const submitAfterSale = async () => {
    if (!order) {
      return;
    }
    const lines = (order.items ?? [])
      .filter((row) => typeof row.id === 'number' && (afterSaleQty[row.id] ?? 0) > 0)
      .map((row) => ({ orderItemId: row.id as number, quantity: afterSaleQty[row.id as number] }));
    if (lines.length === 0) {
      message.warning(t('order.afterSaleQtyRequired'));
      return;
    }
    setBusy(true);
    try {
      await applyAfterSale({
        orderId: order.id,
        type: afterSaleType,
        reason: afterSaleReason,
        description: afterSaleDescription.trim() || undefined,
        images: afterSaleImageUrls.length > 0 ? afterSaleImageUrls.join(',') : undefined,
        lines,
      });
      message.success(t('order.afterSaleSubmitted'));
      setAfterSaleOpen(false);
      setAfterSaleFiles([]);
      setAfterSaleImageUrls([]);
      await load();
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  /** 本次申请退款金额预估（与后端同一算法：行实付额 × 数量占比） */
  const afterSalePreview = (order?.items ?? []).reduce((sum, row) => {
    const qty = typeof row.id === 'number' ? (afterSaleQty[row.id] ?? 0) : 0;
    return sum + refundableShare(row, qty);
  }, 0);

  /** 确认收货（买家动作；发货由发货单承载） */
  const runComplete = async () => {
    if (!order) {
      return;
    }
    try {
      await completeOrder(order.id);
      message.success(t('order.completed'));
      await load();
    } catch (error) {
      message.error(errorText(error));
    }
  };

  /** 打开发货弹窗：默认按每行可发数量预填，运营只改要拆出去的 */
  const openShip = () => {
    const preset: Record<number, number> = {};
    (order?.items ?? []).forEach((row) => {
      if (typeof row.id === 'number') {
        preset[row.id] = row.shippableQuantity ?? 0;
      }
    });
    setShipQty(preset);
    setCarrierCode('SF');
    setCarrierName('');
    setTrackingNo('');
    setShipRemark('');
    setShipOpen(true);
  };

  /** 提交发货：一次发货对应一个运单号，一个订单可发多次 */
  const submitShip = async () => {
    if (!order) {
      return;
    }
    const items = (order.items ?? [])
      .filter((row) => typeof row.id === 'number' && (shipQty[row.id] ?? 0) > 0)
      .map((row) => ({ orderItemId: row.id as number, quantity: shipQty[row.id as number] }));
    if (items.length === 0) {
      message.warning(t('order.shipQtyRequired'));
      return;
    }
    if (!trackingNo.trim()) {
      message.warning(t('order.trackingRequired'));
      return;
    }
    setBusy(true);
    try {
      await createShipment({
        orderId: order.id,
        carrierCode,
        carrierName: carrierName.trim() || undefined,
        trackingNo: trackingNo.trim(),
        remark: shipRemark.trim() || undefined,
        items,
      });
      message.success(t('order.shipped'));
      setShipOpen(false);
      await load();
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  const columns: TableProps<OrderLineView>['columns'] = [
    { title: t('common.product'), dataIndex: 'spuName' },
    { title: t('common.sku'), dataIndex: 'skuCode', width: 180 },
    {
      title: t('common.spec'),
      dataIndex: 'specJson',
      width: 160,
      render: (value?: string) => formatSpec(value),
    },
    {
      title: t('order.colPriceType'),
      dataIndex: 'priceType',
      width: 110,
      render: (value: string) => priceTypeLabel(value),
    },
    {
      title: t('common.unitPrice'),
      dataIndex: 'unitPrice',
      width: 140,
      render: (value: number, row) =>
        formatMoney(value, row.priceType === 'POINTS' ? 'POINTS' : 'CASH'),
    },
    { title: t('common.quantity'), dataIndex: 'quantity', width: 80 },
    {
      title: t('order.colShipped'),
      dataIndex: 'shippedQuantity',
      width: 80,
      render: (value?: number) => value ?? 0,
    },
    {
      title: t('order.colShippable'),
      dataIndex: 'shippableQuantity',
      width: 80,
      render: (value: number | undefined, row) => value ?? row.quantity,
    },
    {
      title: t('order.colRefunded'),
      dataIndex: 'refundedQuantity',
      width: 80,
      render: (value?: number) => value ?? 0,
    },
    {
      title: t('order.colRefundable'),
      dataIndex: 'refundableQuantity',
      width: 80,
      render: (value: number | undefined, row) =>
        value === undefined ? (row.quantity ?? 0) - (row.refundedQuantity ?? 0) : value,
    },
    {
      title: t('common.subtotal'),
      dataIndex: 'amount',
      width: 140,
      render: (value: number, row) =>
        formatMoney(value, row.priceType === 'POINTS' ? 'POINTS' : 'CASH'),
    },
    {
      title: t('order.colNet'),
      dataIndex: 'netAmount',
      width: 160,
      render: (_: unknown, row) => {
        const discount = row.shareDiscount ?? 0;
        const freight = row.shareFreight ?? 0;
        return (
          <Space direction="vertical" size={0}>
            <Typography.Text>
              {formatMoney(netOf(row), row.priceType === 'POINTS' ? 'POINTS' : 'CASH')}
            </Typography.Text>
            {discount !== 0 || freight !== 0 ? (
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {t('format.discountShare', {
                  discount: formatMoney(discount),
                  freight: formatMoney(freight),
                })}
              </Typography.Text>
            ) : null}
          </Space>
        );
      },
    },
  ];

  return (
    <Card
      title={
        order ? t('order.detailTitleWithNo', { orderNo: order.orderNo }) : t('order.detailTitle')
      }
      extra={
        <Space>
          <Button onClick={() => navigate('/order')}>{t('order.backToList')}</Button>
          <Button onClick={() => void load()}>{t('common.refresh')}</Button>
          {order?.status === 'PENDING_PAYMENT' && (
            <Popconfirm title={t('order.payConfirm')} onConfirm={() => void submitPay()}>
              <Button type="primary">{t('order.pay')}</Button>
            </Popconfirm>
          )}
          {canRefund && AFTER_SALE_ALLOWED_STATUS.includes(order?.status ?? '') && (
            <Button danger onClick={() => setRefundOpen(true)}>
              {t('order.refundFull')}
            </Button>
          )}
          {canApplyAfterSale && AFTER_SALE_ALLOWED_STATUS.includes(order?.status ?? '') && (
            <Button onClick={openAfterSale}>{t('order.applyAfterSale')}</Button>
          )}
          <Button onClick={() => navigate('/aftersale')}>{t('order.afterSaleList')}</Button>
          {canCancel && order?.status === 'PENDING_PAYMENT' && (
            <Button danger onClick={() => setCancelOpen(true)}>
              {t('order.cancelTitle')}
            </Button>
          )}
          {canManage && canShipNow && (
            <Button type="primary" onClick={openShip}>
              {t('order.shipTitle')}
            </Button>
          )}
          {order?.status === 'SHIPPED' && (
            <Popconfirm title={t('order.confirmReceiveTitle')} onConfirm={() => void runComplete()}>
              <Button type="primary">{t('order.confirmReceive')}</Button>
            </Popconfirm>
          )}
        </Space>
      }
    >
      <Spin spinning={loading}>
        {order ? (
          <>
            <Descriptions column={3} size="small" bordered>
              <Descriptions.Item label={t('order.colOrderNo')}>{order.orderNo}</Descriptions.Item>
              <Descriptions.Item label={t('common.status')}>
                <Tag color={ORDER_STATUS_COLOR[order.status]}>{orderStatusLabel(order.status)}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label={t('order.labelPayable')}>
                <Typography.Text strong>
                  {formatMoney(order.totalAmount, order.currencyType)}
                </Typography.Text>
              </Descriptions.Item>
              <Descriptions.Item label={t('order.labelChannel')}>
                {order.channelCode || order.channelId}
              </Descriptions.Item>
              <Descriptions.Item label={t('order.labelMode')}>
                {modeLabel(order.mode)}
              </Descriptions.Item>
              <Descriptions.Item label={t('order.labelSettlement')}>
                {settlementLabel(order.settlementType)}
              </Descriptions.Item>
              <Descriptions.Item label={t('order.labelBuyer')}>
                {order.buyerName || order.buyerUserId}
              </Descriptions.Item>
              <Descriptions.Item label={t('order.labelQuantity')}>
                {order.totalQuantity}
              </Descriptions.Item>
              <Descriptions.Item label={t('order.labelPayNo')}>
                {order.payNo || '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('order.labelCreateTime')}>
                {formatDateTime(order.createTime)}
              </Descriptions.Item>
              <Descriptions.Item label={t('order.labelPayTime')}>
                {formatDateTime(order.payTime)}
              </Descriptions.Item>
              <Descriptions.Item label={t('order.labelShipTime')}>
                {formatDateTime(order.shipTime)}
              </Descriptions.Item>
              <Descriptions.Item label={t('order.labelCompleteTime')}>
                {formatDateTime(order.completeTime)}
              </Descriptions.Item>
              <Descriptions.Item label={t('order.labelCancelTime')}>
                {formatDateTime(order.cancelTime)}
              </Descriptions.Item>
              <Descriptions.Item label={t('order.labelCancelReason')}>
                {order.cancelReason || '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('common.remark')} span={3}>
                {order.remark || '-'}
              </Descriptions.Item>
            </Descriptions>

            <Typography.Title level={5} style={{ marginTop: 20 }}>
              {t('order.amountBreakdown')}
            </Typography.Title>
            <Descriptions column={4} size="small" bordered>
              <Descriptions.Item label={t('order.goodsAmount')}>
                {formatMoney(order.goodsAmount ?? order.totalAmount, order.currencyType)}
              </Descriptions.Item>
              <Descriptions.Item label={t('order.discount')}>
                {order.discountAmount ? (
                  <Typography.Text type="danger">
                    -{formatMoney(order.discountAmount, order.currencyType)}
                    {order.couponCode ? `（${order.couponCode}）` : ''}
                  </Typography.Text>
                ) : (
                  '-'
                )}
              </Descriptions.Item>
              <Descriptions.Item label={t('order.freight')}>
                {order.freightAmount
                  ? formatMoney(order.freightAmount, order.currencyType)
                  : t('format.freeShipping')}
              </Descriptions.Item>
              <Descriptions.Item label={t('order.payable')}>
                <Typography.Text strong>
                  {formatMoney(order.totalAmount, order.currencyType)}
                </Typography.Text>
              </Descriptions.Item>
            </Descriptions>

            <Typography.Title level={5} style={{ marginTop: 20 }}>
              {t('order.logistics')}
              <Typography.Text type="secondary" style={{ marginLeft: 12, fontSize: 13 }}>
                {formatShipProgress(order.shippedQuantity, order.totalQuantity)}
              </Typography.Text>
            </Typography.Title>
            <Table<ShipmentView>
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={shipments}
              locale={{
                emptyText: (
                  <Typography.Text type="secondary">{t('order.noShipment')}</Typography.Text>
                ),
              }}
              columns={[
                { title: t('order.colShipmentNo'), dataIndex: 'shipmentNo', width: 190 },
                { title: t('order.colCarrier'), dataIndex: 'carrierName', width: 130 },
                { title: t('order.colTrackingNo'), dataIndex: 'trackingNo', width: 180 },
                {
                  title: t('common.itemCount'),
                  dataIndex: 'totalQuantity',
                  width: 80,
                  render: (value: number) => t('format.pieces', { count: value }),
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
                  title: t('order.colShipTime'),
                  dataIndex: 'shippedTime',
                  width: 170,
                  render: (value?: string) => formatDateTime(value),
                },
                {
                  title: t('order.colDeliverTime'),
                  dataIndex: 'deliveredTime',
                  width: 170,
                  render: (value?: string) => formatDateTime(value),
                },
              ]}
            />

            <Typography.Title level={5} style={{ marginTop: 20 }}>
              {t('order.itemsSection')}
            </Typography.Title>
            <Table<OrderLineView>
              rowKey={(row) => String(row.id ?? `${row.skuId}-${row.quantity}`)}
              size="small"
              columns={columns}
              dataSource={order.items ?? []}
              pagination={false}
            />
          </>
        ) : (
          <Typography.Text type="secondary">{t('common.noData')}</Typography.Text>
        )}
      </Spin>

      <Modal
        title={t('order.cancelTitle')}
        open={cancelOpen}
        confirmLoading={busy}
        onCancel={() => setCancelOpen(false)}
        onOk={submitCancel}
      >
        <Typography.Paragraph type="secondary">{t('order.cancelHintPaid')}</Typography.Paragraph>
        <Input.TextArea
          rows={2}
          maxLength={255}
          placeholder={t('order.cancelReasonPlaceholder')}
          value={cancelReason}
          onChange={(event) => setCancelReason(event.target.value)}
        />
      </Modal>

      <Modal
        title={t('order.refundTitle')}
        open={refundOpen}
        confirmLoading={busy}
        onCancel={() => setRefundOpen(false)}
        onOk={submitRefund}
      >
        <Typography.Paragraph type="secondary">{t('order.refundHint')}</Typography.Paragraph>
        <Input.TextArea
          rows={2}
          maxLength={255}
          placeholder={t('order.refundReasonPlaceholder')}
          value={refundReason}
          onChange={(event) => setRefundReason(event.target.value)}
        />
      </Modal>

      <Modal
        title={t('order.afterSaleTitle')}
        open={afterSaleOpen}
        confirmLoading={busy}
        onCancel={() => setAfterSaleOpen(false)}
        onOk={submitAfterSale}
        width={640}
      >
        <Typography.Paragraph type="secondary">{t('order.afterSaleHint')}</Typography.Paragraph>
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          <Space>
            <Typography.Text>{t('order.afterSaleType')}</Typography.Text>
            <Select
              style={{ width: 140 }}
              value={afterSaleType}
              options={afterSaleTypeOptions()}
              onChange={setAfterSaleType}
            />
            <Typography.Text>{t('order.afterSaleReason')}</Typography.Text>
            <Select
              style={{ width: 180 }}
              value={afterSaleReason}
              options={afterSaleReasonOptions()}
              onChange={setAfterSaleReason}
            />
          </Space>
          <Input.TextArea
            rows={2}
            maxLength={500}
            placeholder={t('order.afterSaleDescPlaceholder')}
            value={afterSaleDescription}
            onChange={(event) => setAfterSaleDescription(event.target.value)}
          />
          <div>
            <Typography.Text style={{ display: 'block', marginBottom: 8 }}>
              {t('order.evidence')}
            </Typography.Text>
            <Upload
              accept="image/*"
              listType="picture-card"
              maxCount={9}
              fileList={afterSaleFiles}
              onChange={({ fileList }) => setAfterSaleFiles(fileList)}
              customRequest={async ({ file, onSuccess, onError }) => {
                try {
                  const url = await uploadAfterSaleImage(file as File);
                  setAfterSaleImageUrls((prev) => [...prev, url]);
                  onSuccess?.(url);
                } catch (error) {
                  message.error(errorText(error));
                  onError?.(error as Error);
                }
              }}
              onRemove={(file) => {
                setAfterSaleImageUrls((prev) => prev.filter((url) => url !== file.response));
              }}
            >
              {afterSaleFiles.length < 9 && <span>{t('order.uploadImage')}</span>}
            </Upload>
          </div>
          <Table<OrderLineView>
            rowKey={(row) => String(row.id ?? `${row.skuId}-${row.quantity}`)}
            size="small"
            pagination={false}
            dataSource={order?.items ?? []}
            columns={[
              { title: t('common.product'), dataIndex: 'spuName' },
              {
                title: t('order.colRefundAmount'),
                width: 120,
                render: (_: unknown, row) => formatMoney(netOf(row)),
              },
              {
                title: t('order.colRefundable'),
                width: 80,
                render: (_: unknown, row) =>
                  row.refundableQuantity ?? (row.quantity ?? 0) - (row.refundedQuantity ?? 0),
              },
              {
                title: t('order.colRefundQty'),
                width: 140,
                render: (_: unknown, row) => {
                  const refundable =
                    row.refundableQuantity ?? (row.quantity ?? 0) - (row.refundedQuantity ?? 0);
                  if (typeof row.id !== 'number' || refundable <= 0) {
                    return (
                      <Typography.Text type="secondary">{t('order.notRefundable')}</Typography.Text>
                    );
                  }
                  return (
                    <InputNumber
                      min={0}
                      max={refundable}
                      precision={0}
                      value={afterSaleQty[row.id] ?? 0}
                      onChange={(value) =>
                        setAfterSaleQty((prev) => ({
                          ...prev,
                          [row.id as number]: Number(value ?? 0),
                        }))
                      }
                    />
                  );
                },
              },
              {
                title: t('order.colRefundThis'),
                width: 110,
                render: (_: unknown, row) => {
                  const qty = typeof row.id === 'number' ? (afterSaleQty[row.id] ?? 0) : 0;
                  return formatMoney(refundableShare(row, qty));
                },
              },
            ]}
          />
          <Typography.Text>
            {t('order.estimatedRefund', { amount: formatMoney(afterSalePreview) })}
          </Typography.Text>
        </Space>
      </Modal>

      <Modal
        title={t('order.shipTitle')}
        open={shipOpen}
        width={720}
        confirmLoading={busy}
        okText={t('order.shipConfirm')}
        onCancel={() => setShipOpen(false)}
        onOk={submitShip}
      >
        <Typography.Paragraph type="secondary">{t('order.shipHint')}</Typography.Paragraph>
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          <Space wrap>
            <Typography.Text>{t('order.carrier')}</Typography.Text>
            <Select
              style={{ width: 160 }}
              value={carrierCode}
              options={carrierOptions()}
              onChange={setCarrierCode}
            />
            {carrierCode === 'OTHER' ? (
              <Input
                style={{ width: 180 }}
                maxLength={64}
                placeholder={t('order.carrierNamePlaceholder')}
                value={carrierName}
                onChange={(event) => setCarrierName(event.target.value)}
              />
            ) : null}
            <Typography.Text>{t('order.trackingNo')}</Typography.Text>
            <Input
              style={{ width: 220 }}
              maxLength={64}
              placeholder={t('order.trackingPlaceholder')}
              value={trackingNo}
              onChange={(event) => setTrackingNo(event.target.value)}
            />
          </Space>
          <Input
            maxLength={255}
            placeholder={t('order.shipRemarkPlaceholder')}
            value={shipRemark}
            onChange={(event) => setShipRemark(event.target.value)}
          />
          <Table<OrderLineView>
            rowKey={(row) => String(row.id ?? `${row.skuId}-${row.quantity}`)}
            size="small"
            pagination={false}
            dataSource={order?.items ?? []}
            columns={[
              { title: t('common.product'), dataIndex: 'spuName' },
              {
                title: t('order.colShipped'),
                dataIndex: 'shippedQuantity',
                width: 80,
                render: (value?: number) => value ?? 0,
              },
              {
                title: t('order.colShippable'),
                width: 80,
                render: (_: unknown, row) => row.shippableQuantity ?? row.quantity,
              },
              {
                title: t('order.colShipQty'),
                width: 140,
                render: (_: unknown, row) => {
                  const shippable = row.shippableQuantity ?? row.quantity;
                  if (typeof row.id !== 'number' || shippable <= 0) {
                    return (
                      <Typography.Text type="secondary">{t('order.notShippable')}</Typography.Text>
                    );
                  }
                  return (
                    <InputNumber
                      min={0}
                      max={shippable}
                      precision={0}
                      value={shipQty[row.id] ?? 0}
                      onChange={(value) =>
                        setShipQty((prev) => ({ ...prev, [row.id as number]: Number(value ?? 0) }))
                      }
                    />
                  );
                },
              },
            ]}
          />
        </Space>
      </Modal>
    </Card>
  );
}
