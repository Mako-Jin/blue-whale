// 购物车：按渠道隔离的车内条目，改量 / 删除 / 选中、结算预览与提交
//
// 结算前必须先 preview：预览与下单之间库存可能被别人买走，预览能看到"当前这一版"金额，
// 下单时后端会再校验一次并可能拒绝——不是前端算错了。
// 幂等键在同一次结算流程内固定，用户连点两次只会得到一张单。
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Empty,
  Form,
  InputNumber,
  Modal,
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
  addCartItem,
  createOrder,
  fetchCart,
  getProduct,
  pageChannels,
  pageProducts,
  previewOrder,
  removeCartItem,
  selectCartItems,
  updateCartQuantity,
  type CartItemView,
  type CartView,
  type ChannelView,
  type OrderPreviewView,
  type PriceView,
  type SkuView,
  type SpuView,
} from '../../api/mall';
import {
  formatCouponValue,
  formatMoney,
  formatSpec,
  modeLabel,
  priceTypeLabel,
} from '../../utils/dict';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';

/** 加购表单值 */
interface AddFormValues {
  spuId: number;
  skuId: number;
  quantity: number;
}

/**
 * 读取错误文案。
 *
 * @param error 异常对象
 * @returns 文案
 */
function errorText(error: unknown): string {
  return error instanceof Error ? error.message : tt('common.actionFailed');
}

/**
 * 生成幂等键（同一次结算流程复用）。
 *
 * @returns 幂等键
 */
function newIdempotencyKey(): string {
  const uuid = globalThis.crypto?.randomUUID?.();
  return uuid ?? `mall-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
}

/**
 * 取 SKU 在指定渠道下的成交价（与后端解析规则一致：优先形态价，经销回落零售）。
 *
 * @param sku SKU
 * @param mode 渠道形态
 * @returns 价目；缺失时 undefined
 */
function pickPrice(sku: SkuView, mode: string): PriceView | undefined {
  const preferred = mode === 'WELFARE' ? 'POINTS' : mode === 'B2B' ? 'B2B' : 'RETAIL';
  const hit = sku.prices?.find((item) => item.priceType === preferred);
  if (hit) {
    return hit;
  }
  return mode === 'B2B' ? sku.prices?.find((item) => item.priceType === 'RETAIL') : undefined;
}

export default function CartPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [channels, setChannels] = useState<ChannelView[]>([]);
  const [channelId, setChannelId] = useState<number | undefined>(undefined);
  const [cart, setCart] = useState<CartView | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<OrderPreviewView | null>(null);
  const [checkoutItemIds, setCheckoutItemIds] = useState<number[]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [couponId, setCouponId] = useState<number | undefined>(undefined);
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [products, setProducts] = useState<SpuView[]>([]);
  const [skus, setSkus] = useState<SkuView[]>([]);
  const [addForm] = Form.useForm<AddFormValues>();
  const [selectedSpuId, setSelectedSpuId] = useState<number | undefined>(undefined);

  const channel = useMemo(
    () => channels.find((item) => item.id === channelId),
    [channels, channelId],
  );

  /** 渠道列表（只列启用渠道：停业渠道无法加购） */
  useEffect(() => {
    pageChannels({ status: 'ACTIVE', current: 1, size: 100 })
      .then((page) => {
        const list = page.records ?? [];
        setChannels(list);
        if (list.length > 0) {
          setChannelId((prev) => prev ?? list[0].id);
        }
      })
      .catch((error: unknown) => message.error(errorText(error)));
  }, []);

  /** 拉取购物车 */
  const load = useCallback(async () => {
    if (!channelId) {
      setCart(null);
      return;
    }
    setLoading(true);
    try {
      setCart(await fetchCart(channelId));
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setLoading(false);
    }
  }, [channelId]);

  useEffect(() => {
    void load();
  }, [load]);

  /** 改数量 */
  const changeQuantity = async (row: CartItemView, quantity: number) => {
    if (!channelId || quantity < 1 || quantity === row.quantity) {
      return;
    }
    setBusy(true);
    try {
      setCart(await updateCartQuantity(row.id, quantity));
    } catch (error) {
      message.error(errorText(error));
      await load();
    } finally {
      setBusy(false);
    }
  };

  /** 删除行 */
  const removeRow = async (row: CartItemView) => {
    setBusy(true);
    try {
      setCart(await removeCartItem(row.id));
      message.success(t('cart.removed'));
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  /** 切换选中 */
  const toggleSelected = async (row: CartItemView, selected: boolean) => {
    if (!channelId) {
      return;
    }
    setBusy(true);
    try {
      setCart(await selectCartItems({ channelId, itemIds: [row.id], selected }));
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  /** 打开结算预览 */
  const openPreview = async () => {
    if (!channelId) {
      return;
    }
    const itemIds = (cart?.items ?? []).filter((item) => item.selected).map((item) => item.id);
    if (itemIds.length === 0) {
      message.warning(t('cart.selectFirst'));
      return;
    }
    setPreviewLoading(true);
    try {
      const data = await previewOrder({ channelId, itemIds });
      setPreview(data);
      // 下单接口的 itemIds 是**购物车行 ID**（后端据此取数量与 SKU），不是 SKU ID
      setCheckoutItemIds(itemIds);
      setCouponId(undefined);
      setIdempotencyKey(newIdempotencyKey());
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setPreviewLoading(false);
    }
  };

  /**
   * 换券后重新试算。
   *
   * <p>券的可减金额由后端算：一张折扣券封顶后到底减多少、够不够门槛，
   * 前端复算一遍必然与服务端不一致，所以每次换券都重新走一次预览。</p>
   *
   * @param nextCouponId 新的用户券 ID；undefined 表示不使用优惠券
   */
  const applyCoupon = async (nextCouponId?: number) => {
    if (!channelId || checkoutItemIds.length === 0) {
      return;
    }
    setPreviewLoading(true);
    try {
      const data = await previewOrder({
        channelId,
        itemIds: checkoutItemIds,
        couponId: nextCouponId,
      });
      setPreview(data);
      // 以后端返回的券为准：试算可能因为门槛变化悄悄退回了这张券
      setCouponId(data.couponId);
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setPreviewLoading(false);
    }
  };

  /** 关闭预览并清掉这一轮结算的临时状态 */
  const closePreview = () => {
    setPreview(null);
    setCheckoutItemIds([]);
    setCouponId(undefined);
  };

  /** 提交订单 */
  const submitOrder = async () => {
    if (!channelId || !preview) {
      return;
    }
    setBusy(true);
    try {
      const order = await createOrder(
        {
          channelId,
          itemIds: checkoutItemIds,
          remark: '',
          couponId,
        },
        idempotencyKey,
      );
      message.success(t('cart.orderCreated', { orderNo: order.orderNo }));
      closePreview();
      navigate(`/order/${order.id}`);
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  /** 打开加购弹窗（商品从商城商品中心取，SKU 按商品详情展开） */
  const openAdd = async () => {
    setAddOpen(true);
    setSkus([]);
    setSelectedSpuId(undefined);
    addForm.setFieldsValue({ quantity: 1 });
    try {
      const page = await pageProducts({ current: 1, size: 100, status: 'ON_SALE' });
      setProducts(page.records ?? []);
    } catch (error) {
      message.error(errorText(error));
    }
  };

  /** 选商品后加载 SKU */
  const loadSkus = async (spuId: number) => {
    setSelectedSpuId(spuId);
    addForm.setFieldValue('skuId', undefined);
    try {
      const detail = await getProduct(spuId);
      setSkus(detail.skus ?? []);
    } catch (error) {
      message.error(errorText(error));
    }
  };

  /** 加购提交 */
  const submitAdd = async () => {
    if (!channelId) {
      return;
    }
    const values = await addForm.validateFields();
    setBusy(true);
    try {
      setCart(await addCartItem({ channelId, skuId: values.skuId, quantity: values.quantity }));
      message.success(t('cart.added'));
      setAddOpen(false);
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  const currencyType = cart?.currencyType ?? channel?.currencyType ?? 'CASH';

  /** 积分商城不参与优惠与运费，直接不展示选券入口 */
  const couponEnabled = preview !== null && preview.currencyType !== 'POINTS';

  /** 券下拉项：不可用的一律置灰并写明原因，免得用户点了才被后端拒 */
  const couponOptions = (preview?.availableCoupons ?? []).map((item) => {
    const usable = (item.usability ?? 'USABLE') === 'USABLE';
    const value = formatCouponValue({ ...item, currencyType: preview?.currencyType });
    return {
      value: item.id,
      disabled: !usable,
      label: usable
        ? t('cart.couponOption', {
            name: item.couponName,
            value,
            discount: formatMoney(item.discountAmount ?? 0, preview?.currencyType),
          })
        : t('cart.couponOptionUnusable', {
            name: item.couponName,
            value,
            reason: item.usabilityLabel ?? t('cart.couponUnusable'),
          }),
    };
  });

  const columns: TableProps<CartItemView>['columns'] = [
    {
      title: '',
      dataIndex: 'selected',
      width: 50,
      render: (_, row) => (
        <input
          type="checkbox"
          aria-label={t('cart.selectAria')}
          checked={row.selected}
          disabled={!row.available || busy}
          onChange={(event) => void toggleSelected(row, event.target.checked)}
        />
      ),
    },
    { title: t('common.product'), dataIndex: 'spuName' },
    {
      title: t('common.spec'),
      dataIndex: 'specJson',
      width: 160,
      render: (value?: string) => formatSpec(value),
    },
    {
      title: t('common.unitPrice'),
      dataIndex: 'unitPrice',
      width: 160,
      render: (value: number, row) => (
        <Space direction="vertical" size={0}>
          <Typography.Text>{formatMoney(value, currencyType)}</Typography.Text>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {priceTypeLabel(row.priceType)}
          </Typography.Text>
        </Space>
      ),
    },
    {
      title: t('common.quantity'),
      dataIndex: 'quantity',
      width: 120,
      render: (value: number, row) => (
        <InputNumber
          min={1}
          max={999}
          value={value}
          disabled={busy}
          onChange={(next) => next && void changeQuantity(row, Number(next))}
        />
      ),
    },
    {
      title: t('common.subtotal'),
      dataIndex: 'amount',
      width: 140,
      render: (value: number) => formatMoney(value, currencyType),
    },
    {
      title: t('cart.colAvailability'),
      width: 160,
      render: (_, row) =>
        row.available ? (
          <Tag color="green">{t('cart.availableCount', { count: row.availableQty ?? 0 })}</Tag>
        ) : (
          <Tag color="red">{row.unavailableReason ?? t('cart.unavailable')}</Tag>
        ),
    },
    {
      title: t('common.operation'),
      width: 90,
      render: (_, row) => (
        <Button type="link" size="small" danger disabled={busy} onClick={() => void removeRow(row)}>
          {t('common.delete')}
        </Button>
      ),
    },
  ];

  return (
    <Card
      title={t('cart.title')}
      extra={
        <Space wrap>
          <Select
            style={{ width: 240 }}
            placeholder={t('cart.channelPlaceholder')}
            value={channelId}
            options={channels.map((item) => ({
              value: item.id,
              label: t('cart.channelOption', {
                name: item.channelName,
                mode: modeLabel(item.mode),
              }),
            }))}
            onChange={(value: number) => setChannelId(value)}
          />
          <Button onClick={() => void openAdd()} disabled={!channelId}>
            {t('cart.add')}
          </Button>
          <Button
            type="primary"
            loading={previewLoading}
            disabled={!channelId}
            onClick={openPreview}
          >
            {t('cart.checkout')}
          </Button>
        </Space>
      }
    >
      {channels.length === 0 ? (
        <Empty description={t('cart.noChannel')} />
      ) : (
        <>
          <Table<CartItemView>
            rowKey="id"
            size="middle"
            loading={loading}
            columns={columns}
            dataSource={cart?.items ?? []}
            pagination={false}
            locale={{ emptyText: <Empty description={t('cart.empty')} /> }}
          />
          <Space style={{ marginTop: 16 }} size="large">
            <Typography.Text>
              {t('cart.totalQuantity', { count: cart?.totalQuantity ?? 0 })}
            </Typography.Text>
            <Typography.Text>
              {t('cart.selectedQuantity', { count: cart?.selectedQuantity ?? 0 })}
            </Typography.Text>
            <Typography.Text strong>
              {t('cart.selectedAmount', {
                amount: formatMoney(cart?.selectedAmount ?? 0, currencyType),
              })}
            </Typography.Text>
          </Space>
        </>
      )}

      <Modal
        title={t('cart.previewTitle')}
        open={preview !== null}
        width={720}
        confirmLoading={busy}
        okText={t('cart.submitOrder')}
        onCancel={closePreview}
        onOk={submitOrder}
      >
        {preview ? (
          <>
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 12 }}
              message={t('cart.previewSummary', {
                mode: modeLabel(preview.mode),
                settlement: preview.settlementType,
                count: preview.totalQuantity,
              })}
            />
            <Descriptions column={1} size="small" bordered>
              {preview.lines.map((line) => (
                <Descriptions.Item
                  key={`${line.skuId}-${line.id ?? ''}`}
                  label={`${line.spuName} ${formatSpec(line.specJson)}`}
                >
                  {formatMoney(line.unitPrice, preview.currencyType)} × {line.quantity} ={' '}
                  {formatMoney(line.amount, preview.currencyType)}
                  {line.netAmount !== undefined && line.netAmount !== line.amount ? (
                    <Typography.Text type="secondary" style={{ marginLeft: 8 }}>
                      {t('format.netShare', {
                        amount: formatMoney(line.netAmount, preview.currencyType),
                      })}
                    </Typography.Text>
                  ) : null}
                </Descriptions.Item>
              ))}
            </Descriptions>

            {couponEnabled ? (
              <Space style={{ marginTop: 16, width: '100%' }} align="center">
                <Typography.Text strong>{t('cart.coupon')}</Typography.Text>
                <Select
                  style={{ width: 420 }}
                  placeholder={
                    couponOptions.length === 0 ? t('cart.noCoupon') : t('cart.noCouponChosen')
                  }
                  loading={previewLoading}
                  allowClear
                  disabled={couponOptions.length === 0}
                  value={couponId}
                  options={couponOptions}
                  onChange={(value?: number) => void applyCoupon(value)}
                />
              </Space>
            ) : null}

            <Descriptions column={1} size="small" bordered style={{ marginTop: 16 }}>
              <Descriptions.Item label={t('cart.goodsAmount')}>
                {formatMoney(preview.goodsAmount, preview.currencyType)}
              </Descriptions.Item>
              <Descriptions.Item
                label={
                  preview.couponName
                    ? t('cart.discountWithName', { name: preview.couponName })
                    : t('cart.discount')
                }
              >
                -{formatMoney(preview.discountAmount, preview.currencyType)}
              </Descriptions.Item>
              <Descriptions.Item label={t('cart.freight')}>
                {preview.freightAmount > 0
                  ? formatMoney(preview.freightAmount, preview.currencyType)
                  : t('format.freeShipping')}
              </Descriptions.Item>
              <Descriptions.Item label={t('cart.payable')}>
                <Typography.Text strong>
                  {formatMoney(preview.totalAmount, preview.currencyType)}
                </Typography.Text>
              </Descriptions.Item>
            </Descriptions>

            {preview.currencyType === 'POINTS' ? (
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {t('cart.pointsHint')}
              </Typography.Text>
            ) : null}
          </>
        ) : null}
      </Modal>

      <Modal
        title={t('cart.addTitle')}
        open={addOpen}
        confirmLoading={busy}
        onCancel={() => setAddOpen(false)}
        onOk={submitAdd}
        destroyOnClose
      >
        <Form form={addForm} layout="vertical" preserve={false}>
          <Form.Item
            label={t('common.product')}
            name="spuId"
            rules={[{ required: true, message: t('cart.productRequired') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder={t('cart.productPlaceholder')}
              options={products.map((item) => ({ value: item.id, label: item.spuName }))}
              onChange={(value: number) => void loadSkus(value)}
            />
          </Form.Item>
          <Form.Item
            label={t('common.spec')}
            name="skuId"
            rules={[{ required: true, message: t('cart.skuRequired') }]}
          >
            <Select
              placeholder={
                selectedSpuId ? t('cart.skuPlaceholder') : t('cart.skuDisabledPlaceholder')
              }
              disabled={!selectedSpuId}
              options={skus.map((sku) => {
                const price = pickPrice(sku, channel?.mode ?? 'RETAIL');
                return {
                  value: sku.id,
                  label: `${formatSpec(sku.specJson)} ${
                    price ? formatMoney(price.price, currencyType) : t('format.noPrice')
                  }`,
                  disabled: !price,
                };
              })}
            />
          </Form.Item>
          <Form.Item
            label={t('common.quantity')}
            name="quantity"
            rules={[{ required: true, message: t('cart.quantityRequired') }]}
          >
            <InputNumber min={1} max={999} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
