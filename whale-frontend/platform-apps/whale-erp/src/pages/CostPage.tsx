// ERP 成本核算页：成本归集（期间/成本中心/类型）与按完工数量分摊
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs from 'dayjs';
import {
  listCostAllocations,
  pageCostCollections,
  runCostAllocation,
  saveCostCollection,
  type CostAllocation,
  type CostAllocationInput,
  type CostCollection,
  type CostCollectionInput,
} from '../api/finance';
import { hasPermission } from '../utils/permission';
import { useI18n } from '../i18n';

/** 归集表单值 */
interface CollectionFormValues {
  periodCode: string;
  costCenter: string;
  costType: string;
  amount: number;
  remark?: string;
}

/** 分摊产品行表单值 */
interface AllocationLineValues {
  productCode: string;
  productName: string;
  quantity: number;
  standardUnitCost?: number;
}

/** 分摊运行表单值 */
interface AllocationFormValues {
  periodCode: string;
  lines: AllocationLineValues[];
}

/** 当前期间 yyyyMM */
function currentPeriod(): string {
  return dayjs().format('YYYYMM');
}

/** 金额展示（两位小数） */
function money(value?: number): string {
  return value == null ? '-' : Number(value).toFixed(2);
}

/** 权重展示（百分比） */
function percent(value?: number): string {
  return value == null ? '-' : `${(Number(value) * 100).toFixed(2)}%`;
}

/** 成本核算页 */
export default function CostPage() {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState('collection');
  const [collections, setCollections] = useState<CostCollection[]>([]);
  const [collectionLoading, setCollectionLoading] = useState(false);
  const [periodFilter, setPeriodFilter] = useState(currentPeriod());
  const [centerFilter, setCenterFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState<string | undefined>();
  const [refreshKey, setRefreshKey] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CostCollection | null>(null);
  const [allocations, setAllocations] = useState<CostAllocation[]>([]);
  const [allocationLoading, setAllocationLoading] = useState(false);
  const [allocationPeriod, setAllocationPeriod] = useState(currentPeriod());
  const [allocationRefreshKey, setAllocationRefreshKey] = useState(0);
  const [allocateOpen, setAllocateOpen] = useState(false);
  const [collectionForm] = Form.useForm<CollectionFormValues>();
  const [allocationForm] = Form.useForm<AllocationFormValues>();

  const loadCollections = useCallback(async () => {
    setCollectionLoading(true);
    try {
      const page = await pageCostCollections({
        periodCode: periodFilter || undefined,
        costCenter: centerFilter || undefined,
        costType: typeFilter,
        pageSize: 100,
      });
      setCollections(page.records);
    } finally {
      setCollectionLoading(false);
    }
  }, [periodFilter, centerFilter, typeFilter]);

  useEffect(() => {
    void loadCollections();
  }, [loadCollections, refreshKey]);

  const loadAllocations = useCallback(async () => {
    if (!allocationPeriod) {
      setAllocations([]);
      return;
    }
    setAllocationLoading(true);
    try {
      setAllocations(await listCostAllocations(allocationPeriod));
    } finally {
      setAllocationLoading(false);
    }
  }, [allocationPeriod]);

  useEffect(() => {
    void loadAllocations();
  }, [loadAllocations, allocationRefreshKey]);

  const openCreate = () => {
    setEditing(null);
    collectionForm.resetFields();
    collectionForm.setFieldsValue({
      periodCode: periodFilter || currentPeriod(),
      costType: 'MATERIAL',
      amount: 0,
    });
    setFormOpen(true);
  };

  const openEdit = (record: CostCollection) => {
    setEditing(record);
    collectionForm.setFieldsValue({
      periodCode: record.periodCode,
      costCenter: record.costCenter,
      costType: record.costType,
      amount: record.amount,
      remark: record.remark,
    });
    setFormOpen(true);
  };

  const handleSaveCollection = async () => {
    const values = await collectionForm.validateFields().catch(() => null);
    if (!values) return;
    const input: CostCollectionInput = {
      periodCode: values.periodCode,
      costCenter: values.costCenter,
      costType: values.costType,
      amount: Number(values.amount),
      remark: values.remark,
    };
    await saveCostCollection(input);
    message.success(t('fin.cost.collectionSaved'));
    setFormOpen(false);
    setRefreshKey((value) => value + 1);
  };

  const handleRunAllocation = async () => {
    const values = await allocationForm.validateFields().catch(() => null);
    if (!values) return;
    const input: CostAllocationInput = {
      periodCode: values.periodCode,
      lines: values.lines.map((line) => ({
        productCode: line.productCode,
        productName: line.productName,
        quantity: Number(line.quantity),
        standardUnitCost: Number(line.standardUnitCost ?? 0),
      })),
    };
    const result = await runCostAllocation(input);
    message.success(t('fin.cost.allocated', { count: String(result.length) }));
    setAllocateOpen(false);
    setAllocationPeriod(values.periodCode);
    setAllocationRefreshKey((value) => value + 1);
  };

  const collectionColumns: TableProps<CostCollection>['columns'] = [
    { title: t('fin.cost.period'), dataIndex: 'periodCode', key: 'periodCode', width: 110 },
    { title: t('fin.cost.center'), dataIndex: 'costCenter', key: 'costCenter' },
    {
      title: t('fin.cost.type'),
      dataIndex: 'costType',
      key: 'costType',
      width: 130,
      render: (value) => {
        const type = String(value);
        const label =
          type === 'MATERIAL'
            ? t('fin.cost.type.MATERIAL')
            : type === 'LABOR'
              ? t('fin.cost.type.LABOR')
              : t('fin.cost.type.OVERHEAD');
        return <Tag>{label}</Tag>;
      },
    },
    {
      title: t('fin.cost.amount'),
      dataIndex: 'amount',
      key: 'amount',
      width: 150,
      render: (value) => money(value as number),
    },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
    {
      title: t('common.actions'),
      key: 'action',
      width: 100,
      render: (_, record) =>
        hasPermission('sys:erp:cost:collect') ? (
          <Button type="link" size="small" onClick={() => openEdit(record)}>
            {t('common.edit')}
          </Button>
        ) : null,
    },
  ];

  const allocationColumns: TableProps<CostAllocation>['columns'] = [
    { title: t('fin.cost.productCode'), dataIndex: 'productCode', key: 'productCode', width: 120 },
    { title: t('fin.cost.productName'), dataIndex: 'productName', key: 'productName' },
    { title: t('fin.cost.quantity'), dataIndex: 'quantity', key: 'quantity', width: 110 },
    {
      title: t('fin.cost.weightRatio'),
      dataIndex: 'weightRatio',
      key: 'weightRatio',
      width: 110,
      render: (value) => percent(value as number),
    },
    {
      title: t('fin.cost.material'),
      dataIndex: 'materialCost',
      key: 'materialCost',
      width: 120,
      render: (value) => money(value as number),
    },
    {
      title: t('fin.cost.labor'),
      dataIndex: 'laborCost',
      key: 'laborCost',
      width: 120,
      render: (value) => money(value as number),
    },
    {
      title: t('fin.cost.overhead'),
      dataIndex: 'overheadCost',
      key: 'overheadCost',
      width: 120,
      render: (value) => money(value as number),
    },
    {
      title: t('fin.cost.total'),
      dataIndex: 'totalCost',
      key: 'totalCost',
      width: 130,
      render: (value) => money(value as number),
    },
    {
      title: t('fin.cost.unitCost'),
      dataIndex: 'unitCost',
      key: 'unitCost',
      width: 120,
      render: (value) => money(value as number),
    },
    {
      title: t('fin.cost.standardUnitCost'),
      dataIndex: 'standardUnitCost',
      key: 'standardUnitCost',
      width: 120,
      render: (value) => money(value as number),
    },
    {
      title: t('fin.cost.variance'),
      dataIndex: 'variance',
      key: 'variance',
      width: 120,
      render: (value) => {
        const amount = Number(value);
        const color = amount > 0 ? '#cf1322' : amount < 0 ? '#389e0d' : undefined;
        return <span style={{ color }}>{money(amount)}</span>;
      },
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: 'collection',
            label: t('fin.cost.collectionTab'),
            children: (
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                <Space wrap>
                  <Input
                    placeholder={t('fin.cost.period')}
                    maxLength={6}
                    style={{ width: 120 }}
                    value={periodFilter}
                    onChange={(event) => setPeriodFilter(event.target.value)}
                  />
                  <Input
                    allowClear
                    placeholder={t('fin.cost.center')}
                    style={{ width: 180 }}
                    value={centerFilter}
                    onChange={(event) => setCenterFilter(event.target.value)}
                  />
                  <Select
                    allowClear
                    placeholder={t('fin.cost.type')}
                    style={{ width: 150 }}
                    value={typeFilter}
                    onChange={(value) => setTypeFilter(value)}
                    options={[
                      { value: 'MATERIAL', label: t('fin.cost.type.MATERIAL') },
                      { value: 'LABOR', label: t('fin.cost.type.LABOR') },
                      { value: 'OVERHEAD', label: t('fin.cost.type.OVERHEAD') },
                    ]}
                  />
                  {hasPermission('sys:erp:cost:collect') ? (
                    <Button type="primary" onClick={openCreate}>
                      {t('fin.cost.collect')}
                    </Button>
                  ) : null}
                </Space>
                <Table<CostCollection>
                  rowKey="id"
                  loading={collectionLoading}
                  columns={collectionColumns}
                  dataSource={collections}
                />
              </Space>
            ),
          },
          {
            key: 'allocation',
            label: t('fin.cost.allocationTab'),
            children: (
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                <Space wrap>
                  <Input
                    placeholder={t('fin.cost.period')}
                    maxLength={6}
                    style={{ width: 120 }}
                    value={allocationPeriod}
                    onChange={(event) => setAllocationPeriod(event.target.value)}
                  />
                  <Button onClick={() => setAllocationRefreshKey((value) => value + 1)}>
                    {t('common.search')}
                  </Button>
                  {hasPermission('sys:erp:cost:allocate') ? (
                    <Button
                      type="primary"
                      onClick={() => {
                        allocationForm.resetFields();
                        allocationForm.setFieldsValue({
                          periodCode: allocationPeriod || currentPeriod(),
                          lines: [
                            {
                              productCode: '',
                              productName: '',
                              quantity: 1,
                              standardUnitCost: 0,
                            },
                          ],
                        });
                        setAllocateOpen(true);
                      }}
                    >
                      {t('fin.cost.allocate')}
                    </Button>
                  ) : null}
                </Space>
                <Table<CostAllocation>
                  rowKey="id"
                  loading={allocationLoading}
                  columns={allocationColumns}
                  dataSource={allocations}
                  scroll={{ x: 1300 }}
                />
              </Space>
            ),
          },
        ]}
      />
      <Modal
        open={formOpen}
        title={editing ? t('fin.cost.editCollection') : t('fin.cost.collect')}
        onOk={handleSaveCollection}
        onCancel={() => setFormOpen(false)}
        destroyOnHidden
        width={560}
      >
        <Form form={collectionForm} layout="vertical">
          <Space size="large" wrap>
            <Form.Item
              name="periodCode"
              label={t('fin.cost.period')}
              rules={[{ required: true, message: t('fin.cost.periodRequired') }]}
            >
              <Input
                placeholder="yyyyMM"
                maxLength={6}
                disabled={Boolean(editing)}
                style={{ width: 140 }}
              />
            </Form.Item>
            <Form.Item
              name="costCenter"
              label={t('fin.cost.center')}
              rules={[{ required: true, message: t('fin.cost.centerRequired') }]}
            >
              <Input disabled={Boolean(editing)} style={{ width: 220 }} />
            </Form.Item>
          </Space>
          <Space size="large" wrap>
            <Form.Item
              name="costType"
              label={t('fin.cost.type')}
              rules={[{ required: true, message: t('fin.cost.typeRequired') }]}
            >
              <Select
                disabled={Boolean(editing)}
                style={{ width: 180 }}
                options={[
                  { value: 'MATERIAL', label: t('fin.cost.type.MATERIAL') },
                  { value: 'LABOR', label: t('fin.cost.type.LABOR') },
                  { value: 'OVERHEAD', label: t('fin.cost.type.OVERHEAD') },
                ]}
              />
            </Form.Item>
            <Form.Item
              name="amount"
              label={t('fin.cost.amount')}
              rules={[{ required: true, message: t('fin.cost.amountRequired') }]}
            >
              <InputNumber min={0} precision={2} style={{ width: 180 }} />
            </Form.Item>
          </Space>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={allocateOpen}
        title={t('fin.cost.allocateTitle')}
        onOk={handleRunAllocation}
        onCancel={() => setAllocateOpen(false)}
        destroyOnHidden
        width={780}
      >
        <Form form={allocationForm} layout="vertical">
          <Form.Item
            name="periodCode"
            label={t('fin.cost.period')}
            rules={[{ required: true, message: t('fin.cost.periodRequired') }]}
          >
            <Input placeholder="yyyyMM" maxLength={6} style={{ width: 140 }} />
          </Form.Item>
          <Form.List name="lines">
            {(fields, { add, remove }) => (
              <Space direction="vertical" size="small" style={{ width: '100%' }}>
                {fields.map((field) => (
                  <Space key={field.key} align="baseline" wrap>
                    <Form.Item
                      name={[field.name, 'productCode']}
                      rules={[{ required: true, message: t('fin.cost.productCodeRequired') }]}
                    >
                      <Input placeholder={t('fin.cost.productCode')} style={{ width: 130 }} />
                    </Form.Item>
                    <Form.Item
                      name={[field.name, 'productName']}
                      rules={[{ required: true, message: t('fin.cost.productNameRequired') }]}
                    >
                      <Input placeholder={t('fin.cost.productName')} style={{ width: 180 }} />
                    </Form.Item>
                    <Form.Item
                      name={[field.name, 'quantity']}
                      rules={[{ required: true, message: t('fin.cost.quantityRequired') }]}
                    >
                      <InputNumber
                        min={0.0001}
                        precision={4}
                        placeholder={t('fin.cost.quantity')}
                        style={{ width: 130 }}
                      />
                    </Form.Item>
                    <Form.Item name={[field.name, 'standardUnitCost']}>
                      <InputNumber
                        min={0}
                        precision={2}
                        placeholder={t('fin.cost.standardUnitCost')}
                        style={{ width: 160 }}
                      />
                    </Form.Item>
                    <Button type="link" danger onClick={() => remove(field.name)}>
                      {t('common.delete')}
                    </Button>
                  </Space>
                ))}
                <Button type="dashed" onClick={() => add({ quantity: 1, standardUnitCost: 0 })}>
                  {t('fin.cost.addLine')}
                </Button>
              </Space>
            )}
          </Form.List>
        </Form>
      </Modal>
    </Space>
  );
}
