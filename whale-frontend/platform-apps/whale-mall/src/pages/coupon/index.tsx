// 优惠券：券模板（运营）与我的券（买家）两个视角
//
// 模板与用户券分两张表、两套页面，是因为它们回答的问题不同：
// 模板回答「能发什么券」，我的券回答「我手上有哪些、还能不能用」。
// 我的券必须显示不可用原因——券包里看得见、下单页找不到，是最典型的客服工单。
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs from 'dayjs';
import {
  changeCouponStatus,
  claimCoupon,
  createCoupon,
  pageCoupon,
  pageMyCoupons,
  updateCoupon,
  type CouponSaveBody,
  type CouponUserView,
  type CouponView,
} from '../../api/mall';
import { hasPermission } from '../../utils/permission';
import {
  COUPON_USER_STATUS_COLOR,
  ENABLE_STATUS_COLOR,
  couponTypeLabel,
  couponTypeOptions,
  couponUserStatusLabel,
  couponUserStatusOptions,
  enableStatusLabel,
  formatCouponValue,
  formatDateTime,
  formatMoney,
} from '../../utils/dict';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';

/** 表单里日期字段的结构（提交前转成字符串） */
interface CouponFormValues extends Omit<CouponSaveBody, 'validFrom' | 'validTo'> {
  validRange: [dayjs.Dayjs, dayjs.Dayjs];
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

export default function CouponPage() {
  const { t } = useI18n();
  return (
    <Card title={t('coupon.title')}>
      <Tabs
        defaultActiveKey="template"
        items={[
          { key: 'template', label: t('coupon.tabTemplate'), children: <CouponTemplateTab /> },
          { key: 'mine', label: t('coupon.tabMine'), children: <MyCouponTab /> },
        ]}
      />
    </Card>
  );
}

/** 券模板管理 */
function CouponTemplateTab() {
  const { t } = useI18n();
  const [rows, setRows] = useState<CouponView[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState({ current: 1, size: 10 });
  const [filter, setFilter] = useState<{ keyword?: string; couponType?: string; status?: string }>(
    {},
  );
  const [editing, setEditing] = useState<CouponView | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<CouponFormValues>();
  const couponType = Form.useWatch('couponType', form);

  const canManage = hasPermission('sys:mall:coupon:manage');
  const canClaim = hasPermission('sys:mall:coupon:claim');

  /** 分页查询 */
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageCoupon({
        keyword: filter.keyword?.trim() || undefined,
        couponType: filter.couponType,
        status: filter.status,
        current: page.current,
        size: page.size,
      });
      setRows(result.records ?? []);
      setTotal(Number(result.total ?? 0));
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setLoading(false);
    }
  }, [filter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  /** 打开新建 */
  const openCreate = () => {
    setEditing(null);
    form.setFieldsValue({
      couponCode: '',
      couponName: '',
      couponType: 'FULL_REDUCTION',
      thresholdAmount: 100,
      faceAmount: 20,
      perUserLimit: 1,
      totalQty: 100,
      validRange: [dayjs(), dayjs().add(30, 'day')],
      remark: '',
    });
    setModalOpen(true);
  };

  /** 打开编辑 */
  const openEdit = (row: CouponView) => {
    setEditing(row);
    form.setFieldsValue({
      couponCode: row.couponCode,
      couponName: row.couponName,
      couponType: row.couponType,
      thresholdAmount: row.thresholdAmount,
      faceAmount: row.faceAmount,
      discountRate: row.discountRate,
      maxDiscountAmount: row.maxDiscountAmount,
      channelId: row.channelId,
      totalQty: row.totalQty,
      perUserLimit: row.perUserLimit,
      validRange: [dayjs(row.validFrom), dayjs(row.validTo)],
      status: row.status,
      remark: row.remark,
    });
    setModalOpen(true);
  };

  /** 提交 */
  const submit = async () => {
    const values = await form.validateFields();
    const body: CouponSaveBody = {
      ...values,
      validFrom: values.validRange[0].format('YYYY-MM-DD HH:mm:ss'),
      validTo: values.validRange[1].format('YYYY-MM-DD HH:mm:ss'),
    };
    setSaving(true);
    try {
      if (editing) {
        await updateCoupon(editing.id, body);
        message.success(t('coupon.updated'));
      } else {
        await createCoupon(body);
        message.success(t('coupon.created'));
      }
      setModalOpen(false);
      await load();
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setSaving(false);
    }
  };

  /** 启停 */
  const toggleStatus = async (row: CouponView) => {
    const target = row.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
    try {
      await changeCouponStatus(row.id, target);
      message.success(target === 'ACTIVE' ? t('coupon.enabled') : t('coupon.disabled'));
      await load();
    } catch (error) {
      message.error(errorText(error));
    }
  };

  /** 领取 */
  const claim = async (row: CouponView) => {
    try {
      await claimCoupon(row.id);
      message.success(t('coupon.claimed'));
      await load();
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const columns: TableProps<CouponView>['columns'] = [
    { title: t('coupon.colCode'), dataIndex: 'couponCode', width: 140 },
    { title: t('coupon.colName'), dataIndex: 'couponName' },
    {
      title: t('coupon.colType'),
      dataIndex: 'couponType',
      width: 100,
      render: (value: string) => couponTypeLabel(value),
    },
    {
      title: t('coupon.colFaceValue'),
      width: 190,
      render: (_, row) => formatCouponValue(row),
    },
    {
      title: t('coupon.colThreshold'),
      dataIndex: 'thresholdAmount',
      width: 120,
      render: (value?: number) =>
        value ? t('format.threshold', { amount: formatMoney(value) }) : t('format.noThreshold'),
    },
    {
      title: t('coupon.colIssued'),
      width: 120,
      render: (_, row) =>
        row.totalQty
          ? `${row.issuedQty ?? 0} / ${row.totalQty}`
          : `${row.issuedQty ?? 0} / ${t('format.unlimited')}`,
    },
    { title: t('coupon.colPerUserLimit'), dataIndex: 'perUserLimit', width: 80 },
    {
      title: t('coupon.colValidRange'),
      width: 210,
      render: (_, row) => `${formatDateTime(row.validFrom)} ~ ${formatDateTime(row.validTo)}`,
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
      title: t('common.operation'),
      width: 200,
      render: (_, row) => (
        <Space size="small">
          {canClaim && row.status === 'ACTIVE' && (
            <Button type="link" size="small" onClick={() => void claim(row)}>
              {t('coupon.claim')}
            </Button>
          )}
          {canManage && (
            <>
              <Button type="link" size="small" onClick={() => openEdit(row)}>
                {t('common.edit')}
              </Button>
              <Button type="link" size="small" onClick={() => void toggleStatus(row)}>
                {row.status === 'ACTIVE' ? t('coupon.disabled') : t('coupon.enabled')}
              </Button>
            </>
          )}
        </Space>
      ),
    },
  ];

  return (
    <>
      <Space wrap style={{ marginBottom: 16 }}>
        <Input.Search
          allowClear
          placeholder={t('coupon.searchPlaceholder')}
          style={{ width: 200 }}
          onSearch={(value) => {
            setFilter((prev) => ({ ...prev, keyword: value }));
            setPage((prev) => ({ ...prev, current: 1 }));
          }}
        />
        <Select
          allowClear
          placeholder={t('coupon.typePlaceholder')}
          style={{ width: 140 }}
          options={couponTypeOptions()}
          onChange={(value?: string) => {
            setFilter((prev) => ({ ...prev, couponType: value }));
            setPage((prev) => ({ ...prev, current: 1 }));
          }}
        />
        <Select
          allowClear
          placeholder={t('common.statusPlaceholder')}
          style={{ width: 110 }}
          options={[
            { value: 'ACTIVE', label: t('coupon.enabled') },
            { value: 'DISABLED', label: t('coupon.disabled') },
          ]}
          onChange={(value?: string) => {
            setFilter((prev) => ({ ...prev, status: value }));
            setPage((prev) => ({ ...prev, current: 1 }));
          }}
        />
        {canManage && (
          <Button type="primary" onClick={openCreate}>
            {t('coupon.create')}
          </Button>
        )}
      </Space>

      <Table<CouponView>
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
        title={editing ? t('coupon.editTitle') : t('coupon.createTitle')}
        open={modalOpen}
        confirmLoading={saving}
        onCancel={() => setModalOpen(false)}
        onOk={submit}
        width={560}
        destroyOnClose
      >
        <Typography.Paragraph type="secondary">{t('coupon.hint')}</Typography.Paragraph>
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item
            label={t('coupon.codeLabel')}
            name="couponCode"
            rules={[{ required: true, message: t('coupon.codeRequired') }]}
          >
            <Input maxLength={64} placeholder={t('coupon.codePlaceholder')} />
          </Form.Item>
          <Form.Item
            label={t('coupon.nameLabel')}
            name="couponName"
            rules={[{ required: true, message: t('coupon.nameRequired') }]}
          >
            <Input maxLength={128} placeholder={t('coupon.namePlaceholder')} />
          </Form.Item>
          <Form.Item
            label={t('coupon.typeLabel')}
            name="couponType"
            rules={[{ required: true, message: t('coupon.typeRequired') }]}
          >
            <Select options={couponTypeOptions()} />
          </Form.Item>
          <Form.Item label={t('coupon.thresholdLabel')} name="thresholdAmount">
            <InputNumber min={0} precision={2} style={{ width: '100%' }} />
          </Form.Item>
          {couponType === 'DISCOUNT' ? (
            <>
              <Form.Item
                label={t('coupon.rateLabel')}
                name="discountRate"
                rules={[{ required: true, message: t('coupon.rateRequired') }]}
              >
                <InputNumber
                  min={0.01}
                  max={0.99}
                  step={0.05}
                  precision={4}
                  style={{ width: '100%' }}
                />
              </Form.Item>
              <Form.Item
                label={t('coupon.maxDiscountLabel')}
                name="maxDiscountAmount"
                rules={[{ required: true, message: t('coupon.maxDiscountRequired') }]}
              >
                <InputNumber min={0.01} precision={2} style={{ width: '100%' }} />
              </Form.Item>
            </>
          ) : (
            <Form.Item
              label={t('coupon.faceLabel')}
              name="faceAmount"
              rules={[{ required: true, message: t('coupon.faceRequired') }]}
            >
              <InputNumber min={0.01} precision={2} style={{ width: '100%' }} />
            </Form.Item>
          )}
          <Form.Item label={t('coupon.totalQtyLabel')} name="totalQty">
            <InputNumber min={0} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label={t('coupon.perUserLimitLabel')} name="perUserLimit">
            <InputNumber min={1} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            label={t('coupon.validRangeLabel')}
            name="validRange"
            rules={[{ required: true, message: t('coupon.validRangeRequired') }]}
          >
            <DatePicker.RangePicker showTime style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label={t('common.remark')} name="remark">
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}

/** 我的券 */
function MyCouponTab() {
  const { t } = useI18n();
  const [rows, setRows] = useState<CouponUserView[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState({ current: 1, size: 10 });
  const [status, setStatus] = useState<string | undefined>();

  /** 分页查询 */
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageMyCoupons({ status, current: page.current, size: page.size });
      setRows(result.records ?? []);
      setTotal(Number(result.total ?? 0));
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setLoading(false);
    }
  }, [status, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const columns: TableProps<CouponUserView>['columns'] = [
    { title: t('coupon.colName'), dataIndex: 'couponName' },
    {
      title: t('coupon.colFaceValue'),
      width: 190,
      render: (_, row) => formatCouponValue(row),
    },
    {
      title: t('coupon.colThreshold'),
      dataIndex: 'thresholdAmount',
      width: 120,
      render: (value?: number) =>
        value ? t('format.threshold', { amount: formatMoney(value) }) : t('format.noThreshold'),
    },
    {
      title: t('coupon.colValidRange'),
      width: 210,
      render: (_, row) => `${formatDateTime(row.validFrom)} ~ ${formatDateTime(row.validTo)}`,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 100,
      render: (value: string) => (
        <Tag color={COUPON_USER_STATUS_COLOR[value]}>{couponUserStatusLabel(value)}</Tag>
      ),
    },
    {
      title: t('coupon.colOrderNo'),
      dataIndex: 'orderNo',
      width: 180,
      render: (value?: string) => value ?? '—',
    },
  ];

  return (
    <>
      <Space wrap style={{ marginBottom: 16 }}>
        <Select
          allowClear
          placeholder={t('common.statusPlaceholder')}
          style={{ width: 130 }}
          options={couponUserStatusOptions()}
          onChange={(value?: string) => {
            setStatus(value);
            setPage((prev) => ({ ...prev, current: 1 }));
          }}
        />
      </Space>

      <Table<CouponUserView>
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
    </>
  );
}
