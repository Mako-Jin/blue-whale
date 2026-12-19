// 商城订单：我的订单 / 全部订单两个口径，取消、发货、确认收货
//
// 支付不在本页发起：支付单归 whale-pay，支付结果由它回调 `/mall/internal/order/paid`。
// 页面只展示状态，不伪造"支付成功"按钮——没有支付渠道的假按钮只会制造脏数据。
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import { useNavigate } from 'react-router-dom';
import {
  cancelOrder,
  completeOrder,
  pageMyOrders,
  pageOrders,
  type OrderView,
} from '../../api/mall';
import { hasPermission } from '../../utils/permission';
import {
  ORDER_STATUS_COLOR,
  formatDateTime,
  formatMoney,
  modeLabel,
  orderStatusLabel,
  orderStatusOptions,
} from '../../utils/dict';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';

/** 列表口径：我的 / 全部 */
type Scope = 'mine' | 'all';

/**
 * 读取错误文案。
 *
 * @param error 异常对象
 * @returns 文案
 */
function errorText(error: unknown): string {
  return error instanceof Error ? error.message : tt('common.actionFailed');
}

export default function OrderPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [scope, setScope] = useState<Scope>('mine');
  const [rows, setRows] = useState<OrderView[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState({ current: 1, size: 10 });
  const [filter, setFilter] = useState<{ status?: string; keyword?: string }>({});
  const [cancelTarget, setCancelTarget] = useState<OrderView | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [busy, setBusy] = useState(false);

  // 运营能力（全部订单 / 去发货）与后端发货单接口一致：POST /mall/v1/shipment 校验 sys:mall:shipment:manage
  // （原 sys:mall:order:manage 为已退役死码，V87 已清理，不再有接口绑定）
  const canManage = hasPermission('sys:mall:shipment:manage');
  const canCancel = hasPermission('sys:mall:order:cancel');

  /** 分页查询 */
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const query = {
        status: filter.status,
        current: page.current,
        size: page.size,
      };
      const result =
        scope === 'mine'
          ? await pageMyOrders(query)
          : await pageOrders({ ...query, keyword: filter.keyword?.trim() || undefined });
      setRows(result.records ?? []);
      setTotal(Number(result.total ?? 0));
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setLoading(false);
    }
  }, [scope, filter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  /** 取消订单 */
  const submitCancel = async () => {
    if (!cancelTarget) {
      return;
    }
    setBusy(true);
    try {
      await cancelOrder(cancelTarget.id, cancelReason.trim() || undefined);
      message.success(t('order.cancelled'));
      setCancelTarget(null);
      setCancelReason('');
      await load();
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  /** 确认收货 */
  const handleComplete = async (row: OrderView) => {
    try {
      await completeOrder(row.id);
      message.success(t('order.completed'));
      await load();
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const baseColumns: NonNullable<TableProps<OrderView>['columns']> = [
    {
      title: t('order.colOrderNo'),
      dataIndex: 'orderNo',
      width: 190,
      render: (value: string, row) => (
        <Typography.Link onClick={() => navigate(`/order/${row.id}`)}>{value}</Typography.Link>
      ),
    },
    {
      title: t('order.colChannel'),
      dataIndex: 'channelCode',
      width: 150,
      render: (value?: string) => value || '-',
    },
    {
      title: t('order.colMode'),
      dataIndex: 'mode',
      width: 100,
      render: (value: string) => modeLabel(value),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 100,
      render: (value: string) => (
        <Tag color={ORDER_STATUS_COLOR[value]}>{orderStatusLabel(value)}</Tag>
      ),
    },
    {
      title: t('order.colAmount'),
      dataIndex: 'totalAmount',
      width: 140,
      render: (value: number, row) => formatMoney(value, row.currencyType),
    },
    { title: t('common.itemCount'), dataIndex: 'totalQuantity', width: 80 },
    {
      title: t('order.colCreateTime'),
      dataIndex: 'createTime',
      width: 170,
      render: (value?: string) => formatDateTime(value),
    },
    {
      title: t('common.operation'),
      width: 200,
      render: (_, row) => (
        <Space size="small">
          <Button type="link" size="small" onClick={() => navigate(`/order/${row.id}`)}>
            {t('common.details')}
          </Button>
          {canCancel && row.status === 'PENDING_PAYMENT' && (
            <Button type="link" size="small" danger onClick={() => setCancelTarget(row)}>
              {t('order.cancel')}
            </Button>
          )}
          {/* 发货不是「点一下就发」：要选本次发哪几件、填承运商与运单号，一个订单可拆多个包裹。
              完整流程在订单详情页（打开发货弹窗按可发数量预填），列表页只做入口。 */}
          {canManage && row.status === 'PAID' && (
            <Button type="link" size="small" onClick={() => navigate(`/order/${row.id}`)}>
              {t('order.goShip')}
            </Button>
          )}
          {row.status === 'SHIPPED' && (
            <Popconfirm
              title={t('order.confirmReceiveTitle')}
              onConfirm={() => handleComplete(row)}
            >
              <Button type="link" size="small">
                {t('order.confirmReceive')}
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  /** 买家列只在「全部订单」出现：我的订单里买家恒为当前登录人，占一列没有信息量 */
  const buyerColumn: NonNullable<TableProps<OrderView>['columns']>[number] = {
    title: t('order.colBuyer'),
    dataIndex: 'buyerName',
    width: 130,
    render: (value?: string, row?: OrderView) => value || row?.buyerUserId || '-',
  };
  const columns: TableProps<OrderView>['columns'] =
    scope === 'all'
      ? [...baseColumns.slice(0, 6), buyerColumn, ...baseColumns.slice(6)]
      : baseColumns;

  return (
    <Card
      title={t('order.title')}
      extra={
        <Space wrap>
          {scope === 'all' && (
            <Input.Search
              allowClear
              placeholder={t('order.searchPlaceholder')}
              style={{ width: 200 }}
              onSearch={(value) => {
                setFilter((prev) => ({ ...prev, keyword: value }));
                setPage((prev) => ({ ...prev, current: 1 }));
              }}
            />
          )}
          <Select
            allowClear
            placeholder={t('common.statusPlaceholder')}
            style={{ width: 130 }}
            options={orderStatusOptions()}
            onChange={(value?: string) => {
              setFilter((prev) => ({ ...prev, status: value }));
              setPage((prev) => ({ ...prev, current: 1 }));
            }}
          />
          <Tooltip title={t('order.payHint')}>
            <Typography.Text type="secondary">{t('order.payTip')}</Typography.Text>
          </Tooltip>
        </Space>
      }
    >
      <Tabs
        activeKey={scope}
        onChange={(key) => {
          setScope(key as Scope);
          setPage((prev) => ({ ...prev, current: 1 }));
        }}
        items={[
          { key: 'mine', label: t('order.tabMine') },
          ...(canManage ? [{ key: 'all', label: t('order.tabAll') }] : []),
        ]}
      />

      <Table<OrderView>
        rowKey="id"
        size="middle"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={{
          current: page.current,
          pageSize: page.size,
          total,
          showSizeChanger: true,
          showTotal: (value) => t('common.totalCount', { count: value }),
          onChange: (current, size) => setPage({ current, size }),
        }}
      />

      <Modal
        title={
          cancelTarget
            ? t('order.cancelTitleWithNo', { orderNo: cancelTarget.orderNo })
            : t('order.cancelTitle')
        }
        open={cancelTarget !== null}
        confirmLoading={busy}
        onCancel={() => setCancelTarget(null)}
        onOk={submitCancel}
      >
        <Typography.Paragraph type="secondary">{t('order.cancelHint')}</Typography.Paragraph>
        <Input.TextArea
          rows={2}
          maxLength={255}
          placeholder={t('order.cancelReasonPlaceholder')}
          value={cancelReason}
          onChange={(event) => setCancelReason(event.target.value)}
        />
      </Modal>
    </Card>
  );
}
