// ERP 安全库存页：配置维护 / 缺料预警 / 呆滞分析三个页签
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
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
import {
  createSafetyStock,
  deleteSafetyStock,
  pageIdleStocks,
  pageSafetyStocks,
  pageShortages,
  updateSafetyStock,
  type IdleStockView,
  type SafetyStockView,
  type ShortageView,
} from '../api/scm';
import { listErpItems, type ErpItem } from '../api/erp';
import { pageWarehouses, type ErpWarehouse } from '../api/masterdata';
import { useI18n } from '../i18n';
import { hasPermission } from '../utils/permission';
import { money, quantity } from '../utils/scm';

/** 安全库存表单值 */
interface SafetyStockFormValues {
  warehouseId: number;
  itemCode: string;
  safetyQty: number;
  maxQty?: number;
  remark?: string;
}

/** 仓库选项 */
interface WarehouseOption {
  value: number;
  label: string;
}

/** 仓库名称映射 */
function warehouseName(options: WarehouseOption[], id: number | undefined): string {
  return options.find((option) => option.value === id)?.label ?? String(id ?? '-');
}

/** 安全库存配置页签 */
function SafetyStockConfigTab() {
  const { t } = useI18n();
  const [data, setData] = useState<SafetyStockView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [warehouseId, setWarehouseId] = useState<number | undefined>();
  const [warehouses, setWarehouses] = useState<WarehouseOption[]>([]);
  const [items, setItems] = useState<ErpItem[]>([]);
  const [version, setVersion] = useState(0);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<SafetyStockView | null>(null);
  const [form] = Form.useForm<SafetyStockFormValues>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageSafetyStocks({ keyword, warehouseId, size: 50 });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, warehouseId]);

  useEffect(() => {
    void load();
  }, [load, version]);

  useEffect(() => {
    void pageWarehouses({ size: 100 }).then((page) => {
      setWarehouses(
        page.records.map((warehouse: ErpWarehouse) => ({
          value: warehouse.id,
          label: `${warehouse.code} ${warehouse.name}`,
        })),
      );
    });
    void listErpItems().then(setItems);
  }, []);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      form.setFieldsValue({
        warehouseId: editing.warehouseId,
        itemCode: editing.itemCode,
        safetyQty: editing.safetyQty,
        maxQty: editing.maxQty,
        remark: editing.remark,
      });
    } else {
      form.resetFields();
    }
  }, [open, editing, form]);

  const openCreate = () => {
    setEditing(null);
    setOpen(true);
  };

  const openEdit = (record: SafetyStockView) => {
    setEditing(record);
    setOpen(true);
  };

  const handleSave = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    if (editing) {
      await updateSafetyStock(editing.id, {
        safetyQty: Number(values.safetyQty),
        maxQty: values.maxQty === undefined ? undefined : Number(values.maxQty),
        remark: values.remark,
      });
      message.success(t('scm.safety.updated'));
    } else {
      await createSafetyStock({
        warehouseId: values.warehouseId,
        itemCode: values.itemCode,
        safetyQty: Number(values.safetyQty),
        maxQty: values.maxQty === undefined ? undefined : Number(values.maxQty),
        remark: values.remark,
      });
      message.success(t('scm.safety.created'));
    }
    setOpen(false);
    setVersion((value) => value + 1);
  };

  const handleDelete = async (record: SafetyStockView) => {
    await deleteSafetyStock(record.id);
    message.success(t('scm.safety.deleted'));
    setVersion((value) => value + 1);
  };

  const columns: TableProps<SafetyStockView>['columns'] = [
    {
      title: t('scm.common.warehouse'),
      key: 'warehouse',
      render: (_, record) => warehouseName(warehouses, record.warehouseId),
    },
    { title: t('scm.common.itemCode'), dataIndex: 'itemCode', key: 'itemCode', width: 130 },
    { title: t('scm.common.itemName'), dataIndex: 'itemName', key: 'itemName' },
    {
      title: t('scm.safety.safetyQty'),
      dataIndex: 'safetyQty',
      key: 'safetyQty',
      width: 110,
      render: quantity,
    },
    {
      title: t('scm.safety.maxQty'),
      dataIndex: 'maxQty',
      key: 'maxQty',
      width: 110,
      render: (value: number | undefined) =>
        value === undefined ? t('scm.safety.unlimited') : quantity(value),
    },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
    {
      title: t('common.actions'),
      key: 'action',
      width: 150,
      render: (_, record) => (
        <Space size="small">
          {hasPermission('sys:erp:safety-stock:update') ? (
            <Button type="link" size="small" onClick={() => openEdit(record)}>
              {t('common.edit')}
            </Button>
          ) : null}
          {hasPermission('sys:erp:safety-stock:delete') ? (
            <Popconfirm
              title={t('scm.safety.deleteConfirm')}
              onConfirm={() => handleDelete(record)}
            >
              <Button type="link" size="small" danger>
                {t('common.delete')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('scm.safety.searchPlaceholder')}
          style={{ width: 240 }}
          onSearch={(value) => setKeyword(value)}
        />
        <Select
          allowClear
          placeholder={t('scm.safety.allWarehouses')}
          style={{ width: 200 }}
          options={warehouses}
          value={warehouseId}
          onChange={(value) => setWarehouseId(value)}
        />
        {hasPermission('sys:erp:safety-stock:create') ? (
          <Button type="primary" onClick={openCreate}>
            {t('scm.safety.createTitle')}
          </Button>
        ) : null}
      </Space>
      <Table<SafetyStockView> rowKey="id" loading={loading} columns={columns} dataSource={data} />
      <Modal
        open={open}
        title={editing ? t('scm.safety.editTitle') : t('scm.safety.createTitle')}
        width={640}
        onOk={handleSave}
        onCancel={() => setOpen(false)}
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Space size="large" wrap>
            <Form.Item
              name="warehouseId"
              label={t('scm.common.warehouse')}
              rules={[{ required: true, message: t('scm.common.warehouseRequired') }]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                style={{ width: 220 }}
                options={warehouses}
                disabled={Boolean(editing)}
              />
            </Form.Item>
            <Form.Item
              name="itemCode"
              label={t('scm.common.item')}
              rules={[{ required: true, message: t('scm.common.itemRequired') }]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                style={{ width: 220 }}
                disabled={Boolean(editing)}
                options={items.map((item) => ({
                  value: item.code,
                  label: `${item.code} ${item.name}`,
                }))}
              />
            </Form.Item>
            <Form.Item
              name="safetyQty"
              label={t('scm.safety.safetyQty')}
              rules={[{ required: true, message: t('scm.safety.safetyQtyRequired') }]}
            >
              <InputNumber min={0} precision={4} style={{ width: 140 }} />
            </Form.Item>
            <Form.Item name="maxQty" label={t('scm.safety.maxQtyLabel')}>
              <InputNumber min={0} precision={4} style={{ width: 160 }} />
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

/** 缺料预警页签 */
function ShortageTab() {
  const { t } = useI18n();
  const [data, setData] = useState<ShortageView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [warehouseId, setWarehouseId] = useState<number | undefined>();
  const [warehouses, setWarehouses] = useState<WarehouseOption[]>([]);
  const [version, setVersion] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageShortages({ keyword, warehouseId, size: 100 });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, warehouseId]);

  useEffect(() => {
    void load();
  }, [load, version]);

  useEffect(() => {
    void pageWarehouses({ size: 100 }).then((page) => {
      setWarehouses(
        page.records.map((warehouse: ErpWarehouse) => ({
          value: warehouse.id,
          label: `${warehouse.code} ${warehouse.name}`,
        })),
      );
    });
  }, []);

  const columns: TableProps<ShortageView>['columns'] = [
    {
      title: t('scm.common.warehouse'),
      key: 'warehouse',
      render: (_, record) => warehouseName(warehouses, record.warehouseId),
    },
    { title: t('scm.common.itemCode'), dataIndex: 'itemCode', key: 'itemCode', width: 130 },
    { title: t('scm.common.itemName'), dataIndex: 'itemName', key: 'itemName' },
    {
      title: t('scm.safety.onHandQty'),
      dataIndex: 'onHandQty',
      key: 'onHandQty',
      width: 110,
      render: quantity,
    },
    {
      title: t('scm.safety.safetyQty'),
      dataIndex: 'safetyQty',
      key: 'safetyQty',
      width: 110,
      render: quantity,
    },
    {
      title: t('scm.safety.shortageQty'),
      dataIndex: 'shortageQty',
      key: 'shortageQty',
      width: 110,
      render: (value: number) => <Tag color="red">{quantity(value)}</Tag>,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('scm.safety.searchPlaceholder')}
          style={{ width: 240 }}
          onSearch={(value) => setKeyword(value)}
        />
        <Select
          allowClear
          placeholder={t('scm.safety.allWarehouses')}
          style={{ width: 200 }}
          options={warehouses}
          value={warehouseId}
          onChange={(value) => setWarehouseId(value)}
        />
        <Button onClick={() => setVersion((value) => value + 1)}>{t('common.refresh')}</Button>
        <Tag color="orange">{t('scm.safety.shortageNote')}</Tag>
      </Space>
      <Table<ShortageView>
        rowKey={(record) => `${record.warehouseId}-${record.itemId}`}
        loading={loading}
        columns={columns}
        dataSource={data}
      />
    </Space>
  );
}

/** 呆滞分析页签 */
function IdleTab() {
  const { t } = useI18n();
  const [data, setData] = useState<IdleStockView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [warehouseId, setWarehouseId] = useState<number | undefined>();
  const [idleDays, setIdleDays] = useState(90);
  const [warehouses, setWarehouses] = useState<WarehouseOption[]>([]);
  const [version, setVersion] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageIdleStocks({ keyword, warehouseId, idleDays, size: 100 });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, warehouseId, idleDays]);

  useEffect(() => {
    void load();
  }, [load, version]);

  useEffect(() => {
    void pageWarehouses({ size: 100 }).then((page) => {
      setWarehouses(
        page.records.map((warehouse: ErpWarehouse) => ({
          value: warehouse.id,
          label: `${warehouse.code} ${warehouse.name}`,
        })),
      );
    });
  }, []);

  const columns: TableProps<IdleStockView>['columns'] = [
    {
      title: t('scm.common.warehouse'),
      key: 'warehouse',
      render: (_, record) => warehouseName(warehouses, record.warehouseId),
    },
    { title: t('scm.common.itemCode'), dataIndex: 'itemCode', key: 'itemCode', width: 130 },
    { title: t('scm.common.itemName'), dataIndex: 'itemName', key: 'itemName' },
    {
      title: t('scm.common.balanceQty'),
      dataIndex: 'quantity',
      key: 'quantity',
      width: 110,
      render: quantity,
    },
    {
      title: t('scm.common.balanceAmount'),
      dataIndex: 'amount',
      key: 'amount',
      width: 120,
      render: money,
    },
    {
      title: t('scm.safety.lastOutbound'),
      dataIndex: 'lastOutboundAt',
      key: 'lastOutboundAt',
      width: 170,
      render: (value: string | undefined) => value ?? t('scm.safety.neverOutbound'),
    },
    {
      title: t('scm.safety.idleDays'),
      dataIndex: 'idleDays',
      key: 'idleDays',
      width: 110,
      render: (value: number | undefined) => (value === undefined ? '—' : value),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('scm.safety.searchPlaceholder')}
          style={{ width: 240 }}
          onSearch={(value) => setKeyword(value)}
        />
        <Select
          allowClear
          placeholder={t('scm.safety.allWarehouses')}
          style={{ width: 200 }}
          options={warehouses}
          value={warehouseId}
          onChange={(value) => setWarehouseId(value)}
        />
        <InputNumber
          min={1}
          style={{ width: 140 }}
          value={idleDays}
          onChange={(value) => setIdleDays(Number(value ?? 90))}
          addonBefore={t('scm.safety.idleDaysBefore')}
          addonAfter={t('scm.safety.daysAfter')}
        />
        <Button onClick={() => setVersion((value) => value + 1)}>{t('common.refresh')}</Button>
      </Space>
      <Table<IdleStockView>
        rowKey={(record) => `${record.warehouseId}-${record.itemId}`}
        loading={loading}
        columns={columns}
        dataSource={data}
      />
    </Space>
  );
}

/** 安全库存页 */
export default function SafetyStockPage() {
  const { t } = useI18n();
  return (
    <Tabs
      defaultActiveKey="config"
      items={[
        { key: 'config', label: t('scm.safety.tabConfig'), children: <SafetyStockConfigTab /> },
        { key: 'shortage', label: t('scm.safety.tabShortage'), children: <ShortageTab /> },
        { key: 'idle', label: t('scm.safety.tabIdle'), children: <IdleTab /> },
      ]}
    />
  );
}
