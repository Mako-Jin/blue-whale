// ERP 价格表页：销售价 / 采购价两个页签，维护往来方 + 物料唯一价目、有效期与启停
import type { EntityId } from '@bluewhale/whale-common-tools';
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import {
  compareSupplierPrices,
  createPriceList,
  pagePriceLists,
  priceTrend,
  togglePriceList,
  updatePriceList,
  type PriceListView,
  type PriceTrendView,
  type PriceType,
  type SupplierPriceCompareView,
} from '../api/scm';
import { listErpItems, listErpSuppliers, type ErpItem } from '../api/erp';
import { pageCustomers } from '../api/masterdata';
import { tt } from '../i18n/t';
import { useI18n } from '../i18n';
import { hasPermission } from '../utils/permission';
import { money } from '../utils/scm';

/** 价目表单值 */
interface PriceListFormValues {
  partnerId: number;
  itemId: string;
  price?: number;
  currency?: string;
  validFrom?: Dayjs;
  validTo?: Dayjs;
  remark?: string;
}

/** 有效期展示 */
function validity(record: PriceListView): string {
  if (!record.validFrom && !record.validTo) return tt('scm.price.validityLong');
  return `${record.validFrom ?? '-'} ~ ${record.validTo ?? '-'}`;
}

/** 价格表页签 */
function PriceListTab({ priceType }: { priceType: PriceType }) {
  const { t } = useI18n();
  const [data, setData] = useState<PriceListView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PriceListView | null>(null);
  const [partners, setPartners] = useState<{ value: EntityId; label: string }[]>([]);
  const [items, setItems] = useState<ErpItem[]>([]);
  const [form] = Form.useForm<PriceListFormValues>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pagePriceLists({ priceType, pageSize: 50, keyword, status });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [priceType, keyword, status]);

  useEffect(() => {
    void load();
  }, [load, version]);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      form.setFieldsValue({
        partnerId: editing.partnerId,
        itemId: String(editing.itemId),
        price: editing.price,
        currency: editing.currency,
        validFrom: editing.validFrom ? dayjs(editing.validFrom) : undefined,
        validTo: editing.validTo ? dayjs(editing.validTo) : undefined,
        remark: editing.remark,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        currency: 'CNY',
        validFrom: dayjs(),
        validTo: dayjs().add(1, 'year'),
      });
    }
  }, [open, editing, form]);

  /** 打开弹窗时加载往来方（销售取客户、采购取供应商）与物料 */
  const loadOptions = async () => {
    const [itemList, partnerOptions] = await Promise.all([
      listErpItems(),
      priceType === 'SALES'
        ? pageCustomers({ size: 100 }).then((page) =>
            page.records.map((item) => ({
              value: item.id,
              label: `${item.code} ${item.name}`,
            })),
          )
        : listErpSuppliers().then((list) =>
            list.map((item) => ({
              value: item.id,
              label: `${item.code} ${item.name}`,
            })),
          ),
    ]);
    setItems(itemList);
    setPartners(partnerOptions);
  };

  const openCreate = () => {
    setEditing(null);
    setOpen(true);
    void loadOptions();
  };

  const openEdit = (record: PriceListView) => {
    setEditing(record);
    setOpen(true);
    void loadOptions();
  };

  const handleSave = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    const item = items.find((candidate) => candidate.id === values.itemId);
    const input = {
      priceType,
      partnerId: values.partnerId,
      itemId: values.itemId,
      itemCode: item?.code,
      price: Number(values.price ?? 0),
      currency: values.currency,
      validFrom: values.validFrom?.format('YYYY-MM-DD'),
      validTo: values.validTo?.format('YYYY-MM-DD'),
      remark: values.remark,
    };
    if (editing) {
      await updatePriceList(editing.id, input);
      message.success(t('scm.price.updated'));
    } else {
      await createPriceList(input);
      message.success(t('scm.price.created'));
    }
    setOpen(false);
    setVersion((value) => value + 1);
  };

  const handleToggle = async (record: PriceListView) => {
    await togglePriceList(record.id);
    message.success(
      record.status === 'ENABLED' ? t('scm.price.disabledMsg') : t('scm.price.enabledMsg'),
    );
    setVersion((value) => value + 1);
  };

  const columns: TableProps<PriceListView>['columns'] = [
    { title: t('scm.price.partner'), dataIndex: 'partnerName', key: 'partnerName' },
    { title: t('scm.common.itemCode'), dataIndex: 'itemCode', key: 'itemCode', width: 130 },
    { title: t('scm.common.itemName'), dataIndex: 'itemName', key: 'itemName' },
    {
      title: t('scm.common.unitPrice'),
      dataIndex: 'price',
      key: 'price',
      width: 110,
      render: money,
    },
    { title: t('scm.common.currency'), dataIndex: 'currency', key: 'currency', width: 80 },
    {
      title: t('scm.price.validity'),
      key: 'validity',
      width: 220,
      render: (_, record) => validity(record),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value) => (
        <Tag color={value === 'ENABLED' ? 'green' : 'default'}>
          {value === 'ENABLED' ? t('common.enabled') : t('common.disabled')}
        </Tag>
      ),
    },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
    {
      title: t('common.actions'),
      key: 'action',
      width: 160,
      render: (_, record) => (
        <Space size="small">
          {hasPermission('sys:erp:price-list:update') ? (
            <Button type="link" size="small" onClick={() => openEdit(record)}>
              {t('common.edit')}
            </Button>
          ) : null}
          {hasPermission('sys:erp:price-list:toggle') ? (
            <Popconfirm
              title={
                record.status === 'ENABLED'
                  ? t('scm.price.disableConfirm')
                  : t('scm.price.enableConfirm')
              }
              onConfirm={() => handleToggle(record)}
            >
              <Button type="link" size="small" danger={record.status === 'ENABLED'}>
                {record.status === 'ENABLED' ? t('scm.price.disable') : t('scm.price.enable')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  const partnerLabel = priceType === 'SALES' ? t('scm.common.customer') : t('scm.common.supplier');
  const createTitle =
    priceType === 'SALES' ? t('scm.price.createSales') : t('scm.price.createPurchase');
  const editTitle = priceType === 'SALES' ? t('scm.price.editSales') : t('scm.price.editPurchase');

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={`${partnerLabel} / ${t('scm.common.itemCode')} / ${t('scm.common.itemName')}`}
          style={{ width: 260 }}
          onSearch={(value) => setKeyword(value)}
        />
        <Button onClick={() => setStatus(undefined)} type={status ? 'default' : 'primary'}>
          {t('common.all')}
        </Button>
        <Button
          onClick={() => setStatus('ENABLED')}
          type={status === 'ENABLED' ? 'primary' : 'default'}
        >
          {t('common.enabled')}
        </Button>
        <Button
          onClick={() => setStatus('DISABLED')}
          type={status === 'DISABLED' ? 'primary' : 'default'}
        >
          {t('common.disabled')}
        </Button>
        {hasPermission('sys:erp:price-list:create') ? (
          <Button type="primary" onClick={openCreate}>
            {createTitle}
          </Button>
        ) : null}
      </Space>
      <Table<PriceListView> rowKey="id" loading={loading} columns={columns} dataSource={data} />
      <Modal
        open={open}
        title={editing ? editTitle : createTitle}
        width={720}
        onOk={handleSave}
        onCancel={() => setOpen(false)}
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Space size="large" wrap>
            <Form.Item
              name="partnerId"
              label={partnerLabel}
              rules={[
                {
                  required: true,
                  message: t('scm.price.partnerRequired', { partner: partnerLabel }),
                },
              ]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                style={{ width: 240 }}
                options={partners}
              />
            </Form.Item>
            <Form.Item
              name="itemId"
              label={t('scm.common.itemCode')}
              rules={[{ required: true, message: t('scm.common.itemRequired') }]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                style={{ width: 240 }}
                options={items.map((item) => ({
                  value: item.id,
                  label: `${item.code} ${item.name}`,
                }))}
              />
            </Form.Item>
            <Form.Item
              name="price"
              label={t('scm.common.unitPrice')}
              rules={[{ required: true, message: t('scm.price.priceRequired') }]}
            >
              <InputNumber min={0.0001} precision={4} style={{ width: 140 }} />
            </Form.Item>
            <Form.Item name="currency" label={t('scm.common.currency')}>
              <Input style={{ width: 100 }} maxLength={8} />
            </Form.Item>
            <Form.Item name="validFrom" label={t('scm.price.validFrom')}>
              <DatePicker />
            </Form.Item>
            <Form.Item name="validTo" label={t('scm.sq.validUntil')}>
              <DatePicker />
            </Form.Item>
          </Space>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

/** 供应商比价页签 */
function PriceCompareTab() {
  const { t } = useI18n();
  const [items, setItems] = useState<ErpItem[]>([]);
  const [itemId, setItemId] = useState<number>();
  const [date, setDate] = useState<Dayjs>(dayjs());
  const [data, setData] = useState<SupplierPriceCompareView[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    void listErpItems().then(setItems);
  }, []);

  const load = async () => {
    if (!itemId) {
      message.warning(t('scm.common.itemRequired'));
      return;
    }
    setLoading(true);
    try {
      setData(await compareSupplierPrices(itemId, date.format('YYYY-MM-DD')));
    } finally {
      setLoading(false);
    }
  };

  const columns: TableProps<SupplierPriceCompareView>['columns'] = [
    {
      title: t('scm.common.supplier'),
      key: 'supplier',
      render: (_, record) => record.supplierName ?? record.supplierId,
    },
    {
      title: t('scm.price.currentPrice'),
      dataIndex: 'price',
      key: 'price',
      width: 120,
      render: (value: number | undefined) =>
        value === undefined ? t('scm.price.notConfigured') : money(value),
    },
    {
      title: t('scm.price.validityRange'),
      key: 'validity',
      render: (_, record) =>
        record.validFrom || record.validTo
          ? `${record.validFrom ?? '-'} ~ ${record.validTo ?? '-'}`
          : '-',
    },
    {
      title: t('scm.price.lastPrice'),
      dataIndex: 'lastPurchasePrice',
      key: 'lastPurchasePrice',
      width: 120,
      render: (value: number | undefined) => (value === undefined ? '-' : money(value)),
    },
    {
      title: t('scm.price.lastDate'),
      dataIndex: 'lastPurchaseDate',
      key: 'lastPurchaseDate',
      width: 130,
      render: (value: string | undefined) => value ?? '-',
    },
    {
      title: t('scm.price.gap'),
      dataIndex: 'gap',
      key: 'gap',
      width: 120,
      render: (value: number | undefined) => (value === undefined ? '-' : money(value)),
    },
    {
      title: t('scm.price.mark'),
      key: 'lowest',
      width: 90,
      render: (_, record) =>
        record.lowest ? <Tag color="green">{t('scm.price.lowest')}</Tag> : null,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Select
          showSearch
          optionFilterProp="label"
          placeholder={t('scm.price.selectItem')}
          style={{ width: 240 }}
          value={itemId}
          onChange={(value) => setItemId(value)}
          options={items.map((item) => ({ value: item.id, label: `${item.code} ${item.name}` }))}
        />
        <DatePicker value={date} onChange={(value) => setDate(value ?? dayjs())} />
        <Button type="primary" loading={loading} onClick={load}>
          {t('scm.price.compareBtn')}
        </Button>
        <Tag color="blue">{t('scm.price.compareNote')}</Tag>
      </Space>
      <Table<SupplierPriceCompareView>
        rowKey="supplierId"
        loading={loading}
        columns={columns}
        dataSource={data}
      />
    </Space>
  );
}

/** 价格趋势页签 */
function PriceTrendTab() {
  const { t } = useI18n();
  const [items, setItems] = useState<ErpItem[]>([]);
  const [itemId, setItemId] = useState<number>();
  const [months, setMonths] = useState(6);
  const [data, setData] = useState<PriceTrendView[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    void listErpItems().then(setItems);
  }, []);

  const load = async () => {
    if (!itemId) {
      message.warning(t('scm.common.itemRequired'));
      return;
    }
    setLoading(true);
    try {
      setData(await priceTrend(itemId, months));
    } finally {
      setLoading(false);
    }
  };

  const columns: TableProps<PriceTrendView>['columns'] = [
    { title: t('scm.price.month'), dataIndex: 'month', key: 'month', width: 110 },
    {
      title: t('scm.price.avgPrice'),
      dataIndex: 'avgPrice',
      key: 'avgPrice',
      width: 120,
      render: (value: number | undefined) => (value === undefined ? '-' : money(value)),
    },
    {
      title: t('scm.price.lowest'),
      dataIndex: 'minPrice',
      key: 'minPrice',
      width: 120,
      render: (value: number | undefined) => (value === undefined ? '-' : money(value)),
    },
    {
      title: t('scm.price.maxPrice'),
      dataIndex: 'maxPrice',
      key: 'maxPrice',
      width: 120,
      render: (value: number | undefined) => (value === undefined ? '-' : money(value)),
    },
    { title: t('scm.price.orderCount'), dataIndex: 'orderCount', key: 'orderCount', width: 100 },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Select
          showSearch
          optionFilterProp="label"
          placeholder={t('scm.price.selectItem')}
          style={{ width: 240 }}
          value={itemId}
          onChange={(value) => setItemId(value)}
          options={items.map((item) => ({ value: item.id, label: `${item.code} ${item.name}` }))}
        />
        <InputNumber
          min={1}
          max={24}
          addonBefore={t('scm.price.monthsBefore')}
          addonAfter={t('scm.price.monthsAfter')}
          style={{ width: 160 }}
          value={months}
          onChange={(value) => setMonths(Number(value ?? 6))}
        />
        <Button type="primary" loading={loading} onClick={load}>
          {t('scm.price.trendBtn')}
        </Button>
        <Tag color="blue">{t('scm.price.trendNote')}</Tag>
      </Space>
      <Table<PriceTrendView> rowKey="month" loading={loading} columns={columns} dataSource={data} />
    </Space>
  );
}

/** 价格表页 */
export default function PriceListPage() {
  const { t } = useI18n();
  const [tab, setTab] = useState('SALES');

  return (
    <Tabs
      activeKey={tab}
      onChange={setTab}
      items={[
        {
          key: 'SALES',
          label: t('scm.price.salesPrice'),
          children: <PriceListTab priceType="SALES" />,
        },
        {
          key: 'PURCHASE',
          label: t('scm.price.purchasePrice'),
          children: <PriceListTab priceType="PURCHASE" />,
        },
        {
          key: 'COMPARE',
          label: t('scm.price.compareTab'),
          children: hasPermission('sys:erp:price-compare:compare') ? <PriceCompareTab /> : null,
        },
        {
          key: 'TREND',
          label: t('scm.price.trendTab'),
          children: hasPermission('sys:erp:price-compare:trend') ? <PriceTrendTab /> : null,
        },
      ]}
    />
  );
}
