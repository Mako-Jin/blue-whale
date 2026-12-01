// MES 物料与追溯页：条码 / 批次 / 正反追溯 / 线边库存 / 叫料补货 / 扫码防错
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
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
  Typography,
  message,
} from 'antd';
import type { TableProps, TabsProps } from 'antd';
import dayjs from 'dayjs';
import {
  closeMesBatch,
  createMesBatch,
  fetchMesTrace,
  generateMesBarcodes,
  inboundMesLineSide,
  issueMesLineSide,
  linkMesBatches,
  listMesMasterDataOptions,
  pageMesBarcodeRules,
  pageMesBarcodes,
  pageMesBatches,
  pageMesLineSideMovements,
  pageMesLineSideStock,
  pageMesReplenishments,
  pageMesScanRules,
  requestMesReplenishment,
  saveMesBarcodeRule,
  saveMesScanRule,
  validateMesScan,
  voidMesBarcode,
  type MesBarcode,
  type MesBarcodeRule,
  type MesBatch,
  type MesBatchInput,
  type MesLineSideStock,
  type MesLineSideMovement,
  type MesMasterData,
  type MesReplenishment,
  type MesScanResult,
  type MesScanRule,
  type MesTraceNode,
} from '../api/mes';
import { hasPermission } from '../utils/permission';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';

/** 页签键 */
export type TraceTab = 'barcode' | 'batch' | 'query' | 'stock' | 'replenish' | 'scan';

/** 批次类型文案：只存词条键，渲染期现翻 */
const BATCH_TYPE_LABEL_KEYS: Record<string, MessageKey> = {
  RAW: 'trace.batchType.RAW',
  SEMI: 'trace.batchType.SEMI',
  FINISHED: 'trace.batchType.FINISHED',
};

/** 批次状态颜色 */
const BATCH_STATUS_COLOR: Record<string, string> = {
  ACTIVE: 'green',
  CLOSED: 'default',
  VOID: 'red',
  REQUESTED: 'processing',
  CONFIRMED: 'green',
  CANCELLED: 'default',
};

/** 数量展示 */
function formatQuantity(value?: number | string): string {
  return value === undefined || value === null || value === '' ? '-' : String(value);
}

/** 条码管理面板 */
function BarcodePanel() {
  const { t } = useI18n();
  const [rules, setRules] = useState<MesBarcodeRule[]>([]);
  const [barcodes, setBarcodes] = useState<MesBarcode[]>([]);
  const [batches, setBatches] = useState<MesBatch[]>([]);
  const [ruleCode, setRuleCode] = useState<string>();
  const [barcodeValue, setBarcodeValue] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [ruleOpen, setRuleOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<MesBarcodeRule | null>(null);
  const [generateForm] = Form.useForm<{
    ruleId: string;
    batchId: string;
    quantity: number;
    remark?: string;
  }>();
  const [ruleForm] = Form.useForm<{
    ruleCode: string;
    ruleName: string;
    prefix: string;
    codeType: 'CODE128' | 'QR';
    serialLength: number;
    status: 'ENABLED' | 'DISABLED';
    remark?: string;
  }>();

  const loadRules = useCallback(async () => {
    const page = await pageMesBarcodeRules({ ruleCode });
    setRules(page.records);
  }, [ruleCode]);

  const loadBarcodes = useCallback(async () => {
    const page = await pageMesBarcodes({ barcodeValue });
    setBarcodes(page.records);
  }, [barcodeValue]);

  const loadBatches = useCallback(async () => {
    const page = await pageMesBatches({ status: 'ACTIVE' });
    setBatches(page.records);
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([loadRules(), loadBarcodes(), loadBatches()]);
    } finally {
      setLoading(false);
    }
  }, [loadRules, loadBarcodes, loadBatches]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const openGenerate = () => {
    generateForm.resetFields();
    generateForm.setFieldsValue({ quantity: 10 });
    setGenerateOpen(true);
  };

  const submitGenerate = async () => {
    const values = await generateForm.validateFields().catch(() => null);
    if (!values) return;
    try {
      const created = await generateMesBarcodes(values);
      message.success(t('trace.generated', { count: created.length }));
      setGenerateOpen(false);
      await reload();
    } catch {
      message.error(t('trace.generateFailed'));
    }
  };

  const openRule = (rule: MesBarcodeRule | null) => {
    setEditingRule(rule);
    ruleForm.resetFields();
    ruleForm.setFieldsValue(
      rule
        ? {
            ruleCode: rule.ruleCode,
            ruleName: rule.ruleName,
            prefix: rule.prefix,
            codeType: rule.codeType,
            serialLength: rule.serialLength,
            status: rule.status,
            remark: rule.remark,
          }
        : {
            prefix: 'BW',
            codeType: 'CODE128',
            serialLength: 6,
            status: 'ENABLED',
          },
    );
    setRuleOpen(true);
  };

  const submitRule = async () => {
    const values = await ruleForm.validateFields().catch(() => null);
    if (!values) return;
    try {
      await saveMesBarcodeRule({ ...values, id: editingRule?.id });
      message.success(t('trace.ruleSaved'));
      setRuleOpen(false);
      await reload();
    } catch {
      message.error(t('trace.saveFailedUnique'));
    }
  };

  const ruleColumns: TableProps<MesBarcodeRule>['columns'] = [
    { title: t('trace.ruleCode'), dataIndex: 'ruleCode', key: 'ruleCode', width: 140 },
    { title: t('trace.ruleName'), dataIndex: 'ruleName', key: 'ruleName', width: 160 },
    { title: t('trace.prefix'), dataIndex: 'prefix', key: 'prefix', width: 100 },
    { title: t('trace.codeType'), dataIndex: 'codeType', key: 'codeType', width: 100 },
    { title: t('trace.serialLength'), dataIndex: 'serialLength', key: 'serialLength', width: 110 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value: string) => (
        <Tag color={value === 'ENABLED' ? 'green' : 'default'}>
          {value === 'ENABLED' ? t('trace.enabled') : t('trace.disabled')}
        </Tag>
      ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 100,
      render: (_, record) =>
        hasPermission('sys:mes:trace:barcode') ? (
          <Button type="link" size="small" onClick={() => openRule(record)}>
            {t('common.edit')}
          </Button>
        ) : null,
    },
  ];

  const barcodeColumns: TableProps<MesBarcode>['columns'] = [
    { title: t('trace.barcode'), dataIndex: 'barcodeValue', key: 'barcodeValue', width: 220 },
    { title: t('trace.batchNo'), dataIndex: 'batchNo', key: 'batchNo', width: 170 },
    { title: t('trace.itemCode'), dataIndex: 'itemCode', key: 'itemCode', width: 130 },
    { title: t('trace.codeType'), dataIndex: 'codeType', key: 'codeType', width: 90 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value: string) => (
        <Tag color={value === 'ACTIVE' ? 'green' : 'red'}>
          {value === 'ACTIVE' ? t('trace.active') : t('trace.voided')}
        </Tag>
      ),
    },
    { title: t('trace.scanCount'), dataIndex: 'scanCount', key: 'scanCount', width: 90 },
    {
      title: t('common.actions'),
      key: 'action',
      width: 90,
      render: (_, record) =>
        record.status === 'ACTIVE' && hasPermission('sys:mes:trace:barcode') ? (
          <Popconfirm
            title={t('trace.confirmVoid')}
            okText={t('trace.void')}
            cancelText={t('common.cancel')}
            onConfirm={async () => {
              await voidMesBarcode(record.id);
              message.success(t('trace.voidedOk'));
              await reload();
            }}
          >
            <Button type="link" size="small" danger>
              {t('trace.void')}
            </Button>
          </Popconfirm>
        ) : null,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Typography.Title level={5} style={{ margin: 0 }}>
          {t('trace.barcodeRule')}
        </Typography.Title>
        <Input
          allowClear
          placeholder={t('trace.ruleCode')}
          style={{ width: 160 }}
          onChange={(event) => setRuleCode(event.target.value || undefined)}
        />
        {hasPermission('sys:mes:trace:barcode') ? (
          <Button onClick={() => openRule(null)}>{t('trace.newRule')}</Button>
        ) : null}
        <Button
          type="primary"
          onClick={openGenerate}
          disabled={!hasPermission('sys:mes:trace:barcode')}
        >
          {t('trace.generate')}
        </Button>
      </Space>
      <Table<MesBarcodeRule>
        rowKey="id"
        size="small"
        loading={loading}
        columns={ruleColumns}
        dataSource={rules}
        pagination={false}
      />
      <Space wrap>
        <Typography.Title level={5} style={{ margin: 0 }}>
          {t('trace.barcodeList')}
        </Typography.Title>
        <Input.Search
          allowClear
          placeholder={t('trace.barcodeValue')}
          style={{ width: 240 }}
          onSearch={(value) => setBarcodeValue(value || undefined)}
        />
      </Space>
      <Table<MesBarcode>
        rowKey="id"
        loading={loading}
        columns={barcodeColumns}
        dataSource={barcodes}
        scroll={{ x: 900 }}
      />
      <Modal
        open={generateOpen}
        title={t('trace.generate')}
        onOk={submitGenerate}
        onCancel={() => setGenerateOpen(false)}
        okText={t('trace.generate')}
        cancelText={t('common.cancel')}
        destroyOnClose
      >
        <Form form={generateForm} layout="vertical">
          <Form.Item
            name="ruleId"
            label={t('trace.barcodeRule')}
            rules={[{ required: true, message: t('trace.ruleRequired') }]}
          >
            <Select
              options={rules
                .filter((rule) => rule.status === 'ENABLED')
                .map((rule) => ({ value: rule.id, label: `${rule.ruleCode} ${rule.ruleName}` }))}
            />
          </Form.Item>
          <Form.Item
            name="batchId"
            label={t('trace.bindBatch')}
            rules={[{ required: true, message: t('trace.batchRequired') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              options={batches.map((batch) => ({
                value: batch.id,
                label: `${batch.batchNo} ${batch.itemCode}`,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="quantity"
            label={t('trace.generateQty')}
            rules={[{ required: true, message: t('trace.qtyRequired') }]}
          >
            <InputNumber min={1} max={1000} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={ruleOpen}
        title={editingRule ? t('trace.editBarcodeRule') : t('trace.newBarcodeRule')}
        onOk={submitRule}
        onCancel={() => setRuleOpen(false)}
        okText={t('common.save')}
        cancelText={t('common.cancel')}
        destroyOnClose
      >
        <Form form={ruleForm} layout="vertical">
          <Form.Item
            name="ruleCode"
            label={t('trace.ruleCode')}
            rules={[{ required: true, message: t('trace.ruleCodeRequired') }]}
          >
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item
            name="ruleName"
            label={t('trace.ruleName')}
            rules={[{ required: true, message: t('trace.ruleNameRequired') }]}
          >
            <Input maxLength={128} />
          </Form.Item>
          <Form.Item
            name="prefix"
            label={t('trace.barcodePrefix')}
            rules={[{ required: true, message: t('trace.prefixRequired') }]}
          >
            <Input maxLength={32} />
          </Form.Item>
          <Form.Item name="codeType" label={t('trace.codeType')}>
            <Select
              options={[
                { value: 'CODE128', label: 'Code128' },
                { value: 'QR', label: 'QR' },
              ]}
            />
          </Form.Item>
          <Form.Item name="serialLength" label={t('trace.serialLength')}>
            <InputNumber min={4} max={12} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="status" label={t('common.status')}>
            <Select
              options={[
                { value: 'ENABLED', label: t('trace.enabled') },
                { value: 'DISABLED', label: t('trace.disabled') },
              ]}
            />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

/** 批次与谱系面板 */
function BatchPanel() {
  const { t } = useI18n();
  const [batches, setBatches] = useState<MesBatch[]>([]);
  const [batchNo, setBatchNo] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [createForm] = Form.useForm();
  const [linkForm] = Form.useForm<{
    parentBatchNo: string;
    childBatchNo: string;
    quantity: number;
    uom?: string;
    remark?: string;
  }>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageMesBatches({ batchNo });
      setBatches(page.records);
    } finally {
      setLoading(false);
    }
  }, [batchNo]);

  useEffect(() => {
    void load();
  }, [load]);

  const submitCreate = async () => {
    const values = await createForm.validateFields().catch(() => null);
    if (!values) return;
    try {
      const input: MesBatchInput = {
        batchNo: values.batchNo || undefined,
        itemCode: values.itemCode,
        itemName: values.itemName || undefined,
        batchType: values.batchType,
        sourceType: values.sourceType,
        quantity: values.quantity,
        uom: values.uom || undefined,
        productionDate: values.productionDate
          ? dayjs(values.productionDate).format('YYYY-MM-DD')
          : undefined,
        remark: values.remark || undefined,
      };
      await createMesBatch(input);
      message.success(t('trace.created'));
      setCreateOpen(false);
      await load();
    } catch {
      message.error(t('trace.createFailed'));
    }
  };

  const submitLink = async () => {
    const values = await linkForm.validateFields().catch(() => null);
    if (!values) return;
    try {
      await linkMesBatches(values);
      message.success(t('trace.linked'));
      setLinkOpen(false);
      await load();
    } catch {
      message.error(t('trace.linkFailed'));
    }
  };

  const columns: TableProps<MesBatch>['columns'] = [
    { title: t('trace.batchNo'), dataIndex: 'batchNo', key: 'batchNo', width: 190 },
    { title: t('trace.itemCode'), dataIndex: 'itemCode', key: 'itemCode', width: 130 },
    { title: t('trace.itemName'), dataIndex: 'itemName', key: 'itemName', width: 150 },
    {
      title: t('common.type'),
      dataIndex: 'batchType',
      key: 'batchType',
      width: 100,
      render: (value: string) =>
        BATCH_TYPE_LABEL_KEYS[value] ? t(BATCH_TYPE_LABEL_KEYS[value]) : value,
    },
    {
      title: t('trace.qtyConsumedRemaining'),
      key: 'quantity',
      width: 200,
      render: (_, record) =>
        `${formatQuantity(record.quantity)} / ${formatQuantity(record.consumedQuantity)} / ${formatQuantity(record.remainingQuantity)}`,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value: string) => (
        <Tag color={BATCH_STATUS_COLOR[value]}>
          {value === 'ACTIVE' ? t('trace.active') : t('trace.closed')}
        </Tag>
      ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 100,
      render: (_, record) =>
        record.status === 'ACTIVE' && hasPermission('sys:mes:trace:batch') ? (
          <Popconfirm
            title={t('trace.confirmClose')}
            okText={t('trace.close')}
            cancelText={t('common.cancel')}
            onConfirm={async () => {
              await closeMesBatch(record.id);
              message.success(t('trace.closedOk'));
              await load();
            }}
          >
            <Button type="link" size="small">
              {t('trace.close')}
            </Button>
          </Popconfirm>
        ) : null,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Typography.Title level={5} style={{ margin: 0 }}>
          {t('trace.batchTitle')}
        </Typography.Title>
        <Input.Search
          allowClear
          placeholder={t('trace.batchNo')}
          style={{ width: 200 }}
          onSearch={(value) => setBatchNo(value || undefined)}
        />
        <Button
          onClick={() => {
            createForm.resetFields();
            createForm.setFieldsValue({ batchType: 'RAW', sourceType: 'PRODUCTION' });
            setCreateOpen(true);
          }}
        >
          {t('trace.batchCreate')}
        </Button>
        <Button
          onClick={() => {
            linkForm.resetFields();
            setLinkOpen(true);
          }}
        >
          {t('trace.batchLink')}
        </Button>
      </Space>
      <Table<MesBatch>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={batches}
        scroll={{ x: 1000 }}
      />
      <Modal
        open={createOpen}
        title={t('trace.batchCreate')}
        onOk={submitCreate}
        onCancel={() => setCreateOpen(false)}
        okText={t('common.save')}
        cancelText={t('common.cancel')}
        destroyOnClose
      >
        <Form form={createForm} layout="vertical">
          <Form.Item name="batchNo" label={t('trace.batchNoOptional')}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item
            name="itemCode"
            label={t('trace.itemCode')}
            rules={[{ required: true, message: t('trace.itemCodeRequired') }]}
          >
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="itemName" label={t('trace.itemName')}>
            <Input maxLength={128} />
          </Form.Item>
          <Form.Item name="batchType" label={t('trace.batchType')}>
            <Select
              options={[
                { value: 'RAW', label: t('trace.batchType.RAW') },
                { value: 'SEMI', label: t('trace.batchType.SEMI') },
                { value: 'FINISHED', label: t('trace.batchType.FINISHED') },
              ]}
            />
          </Form.Item>
          <Form.Item
            name="quantity"
            label={t('trace.batchQty')}
            rules={[{ required: true, message: t('trace.qtyRequired') }]}
          >
            <InputNumber min={0.0001} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="uom" label={t('trace.uom')}>
            <Input maxLength={16} />
          </Form.Item>
          <Form.Item name="productionDate" label={t('trace.productionDate')}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={linkOpen}
        title={t('trace.batchLinkTitle')}
        onOk={submitLink}
        onCancel={() => setLinkOpen(false)}
        okText={t('trace.link')}
        cancelText={t('common.cancel')}
        destroyOnClose
      >
        <Form form={linkForm} layout="vertical">
          <Form.Item
            name="parentBatchNo"
            label={t('trace.parentBatch')}
            rules={[{ required: true, message: t('trace.parentRequired') }]}
          >
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item
            name="childBatchNo"
            label={t('trace.childBatch')}
            rules={[{ required: true, message: t('trace.childRequired') }]}
          >
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item
            name="quantity"
            label={t('trace.consumeQty')}
            rules={[{ required: true, message: t('trace.consumeRequired') }]}
          >
            <InputNumber min={0.0001} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="uom" label={t('trace.uom')}>
            <Input maxLength={16} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

/** 正反向追溯面板 */
function TraceQueryPanel() {
  const { t } = useI18n();
  const [nodes, setNodes] = useState<MesTraceNode[]>([]);
  const [batchNo, setBatchNo] = useState('');
  const [depth, setDepth] = useState(3);
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward');
  const [loading, setLoading] = useState(false);

  const runTrace = async (nextDirection: 'forward' | 'backward') => {
    if (!batchNo.trim()) {
      message.warning(t('trace.batchNoRequired'));
      return;
    }
    setLoading(true);
    setDirection(nextDirection);
    try {
      setNodes(await fetchMesTrace(nextDirection, batchNo.trim(), depth));
    } catch {
      message.error(t('trace.queryFailed'));
      setNodes([]);
    } finally {
      setLoading(false);
    }
  };

  const columns: TableProps<MesTraceNode>['columns'] = [
    {
      title: t('trace.level'),
      dataIndex: 'level',
      key: 'level',
      width: 80,
      render: (value: number) => `L${value}`,
    },
    { title: t('trace.batchNo'), dataIndex: 'batchNo', key: 'batchNo', width: 200 },
    { title: t('trace.itemCode'), dataIndex: 'itemCode', key: 'itemCode', width: 140 },
    { title: t('trace.itemName'), dataIndex: 'itemName', key: 'itemName', width: 160 },
    {
      title: t('common.type'),
      dataIndex: 'batchType',
      key: 'batchType',
      width: 100,
      render: (value: string) =>
        BATCH_TYPE_LABEL_KEYS[value] ? t(BATCH_TYPE_LABEL_KEYS[value]) : value,
    },
    {
      title: t('trace.relation'),
      dataIndex: 'relation',
      key: 'relation',
      width: 90,
      render: (value: string) => (
        <Tag color={value === 'CHILD' ? 'blue' : 'purple'}>
          {value === 'CHILD' ? t('trace.downstream') : t('trace.upstream')}
        </Tag>
      ),
    },
    {
      title: t('common.quantity'),
      key: 'quantity',
      width: 130,
      render: (_, record) => `${formatQuantity(record.quantity)} ${record.uom ?? ''}`.trim(),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value: string) => (value === 'ACTIVE' ? t('trace.active') : t('trace.closed')),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Typography.Title level={5} style={{ margin: 0 }}>
        {t('trace.queryTitle')}
      </Typography.Title>
      <Space wrap>
        <Input
          placeholder={t('trace.batchNo')}
          style={{ width: 240 }}
          value={batchNo}
          onChange={(event) => setBatchNo(event.target.value)}
        />
        <InputNumber
          min={1}
          max={10}
          value={depth}
          onChange={(value) => setDepth(value ?? 3)}
          addonBefore={t('trace.level')}
        />
        <Button type="primary" loading={loading} onClick={() => runTrace('forward')}>
          {t('trace.forward')}
        </Button>
        <Button loading={loading} onClick={() => runTrace('backward')}>
          {t('trace.backward')}
        </Button>
        <Tag color="blue">
          {t('trace.currentDirection', {
            dir: direction === 'forward' ? t('trace.forwardShort') : t('trace.backwardShort'),
          })}
        </Tag>
      </Space>
      <Table<MesTraceNode>
        rowKey={(record) => `${record.level}-${record.batchId}`}
        loading={loading}
        columns={columns}
        dataSource={nodes}
        scroll={{ x: 1000 }}
      />
    </Space>
  );
}

/** 线边库存面板 */
function StockPanel() {
  const { t } = useI18n();
  const [stocks, setStocks] = useState<MesLineSideStock[]>([]);
  const [movements, setMovements] = useState<MesLineSideMovement[]>([]);
  const [lines, setLines] = useState<MesMasterData[]>([]);
  const [lineId, setLineId] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'inbound' | 'issue'>('inbound');
  const [form] = Form.useForm();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [stockPage, movementPage] = await Promise.all([
        pageMesLineSideStock({ lineId }),
        pageMesLineSideMovements({ lineId }),
      ]);
      setStocks(stockPage.records);
      setMovements(movementPage.records);
    } finally {
      setLoading(false);
    }
  }, [lineId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void (async () => {
      setLines(await listMesMasterDataOptions('line'));
    })();
  }, []);

  const openModal = (mode: 'inbound' | 'issue') => {
    setModalMode(mode);
    form.resetFields();
    form.setFieldsValue({ lineId, movementType: 'INBOUND' });
    setModalOpen(true);
  };

  const submit = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    const line = lines.find((item) => item.id === values.lineId);
    const input = { ...values, lineCode: line?.code ?? '' };
    try {
      if (modalMode === 'inbound') {
        await inboundMesLineSide(input);
        message.success(t('trace.inboundOk'));
      } else {
        await issueMesLineSide(input);
        message.success(t('trace.issueOk'));
      }
      setModalOpen(false);
      await load();
    } catch {
      message.error(modalMode === 'inbound' ? t('trace.inboundFailed') : t('trace.issueFailed'));
    }
  };

  const stockColumns: TableProps<MesLineSideStock>['columns'] = [
    { title: t('common.line'), dataIndex: 'lineCode', key: 'lineCode', width: 120 },
    { title: t('trace.warehouse'), dataIndex: 'warehouseCode', key: 'warehouseCode', width: 120 },
    { title: t('trace.itemCode'), dataIndex: 'itemCode', key: 'itemCode', width: 140 },
    { title: t('trace.itemName'), dataIndex: 'itemName', key: 'itemName', width: 150 },
    { title: t('trace.batchNo'), dataIndex: 'batchNo', key: 'batchNo', width: 170 },
    {
      title: t('trace.stockSafety'),
      key: 'quantity',
      width: 150,
      render: (_, record) =>
        `${formatQuantity(record.quantity)} / ${formatQuantity(record.safetyQuantity)}`,
    },
    {
      title: t('common.status'),
      key: 'belowSafety',
      width: 100,
      render: (_, record) => (
        <Tag color={record.belowSafety ? 'red' : 'green'}>
          {record.belowSafety ? t('trace.belowSafety') : t('trace.normal')}
        </Tag>
      ),
    },
  ];

  const movementColumns: TableProps<MesLineSideMovement>['columns'] = [
    { title: t('trace.movementNo'), dataIndex: 'movementNo', key: 'movementNo', width: 190 },
    { title: t('trace.itemCode'), dataIndex: 'itemCode', key: 'itemCode', width: 140 },
    { title: t('trace.batchNo'), dataIndex: 'batchNo', key: 'batchNo', width: 170 },
    { title: t('common.type'), dataIndex: 'movementType', key: 'movementType', width: 100 },
    {
      title: t('trace.change'),
      key: 'change',
      width: 160,
      render: (_, record) =>
        `${record.direction > 0 ? '+' : '-'}${formatQuantity(record.quantity)}（${formatQuantity(record.beforeQuantity)} → ${formatQuantity(record.afterQuantity)}）`,
    },
    { title: t('trace.operator'), dataIndex: 'operator', key: 'operator', width: 100 },
    { title: t('trace.time'), dataIndex: 'occurredAt', key: 'occurredAt', width: 170 },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Typography.Title level={5} style={{ margin: 0 }}>
          {t('trace.stockTitle')}
        </Typography.Title>
        <Select
          allowClear
          placeholder={t('common.line')}
          style={{ width: 180 }}
          value={lineId}
          onChange={(value) => setLineId(value)}
          options={lines.map((item) => ({ value: item.id, label: `${item.code} ${item.name}` }))}
        />
        <Button
          disabled={!hasPermission('sys:mes:trace:line-side')}
          onClick={() => openModal('inbound')}
        >
          {t('trace.inbound')}
        </Button>
        <Button
          disabled={!hasPermission('sys:mes:trace:line-side')}
          onClick={() => openModal('issue')}
        >
          {t('trace.issue')}
        </Button>
      </Space>
      <Table<MesLineSideStock>
        rowKey="id"
        loading={loading}
        columns={stockColumns}
        dataSource={stocks}
        scroll={{ x: 1100 }}
      />
      <Typography.Title level={5} style={{ margin: 0 }}>
        {t('trace.movements')}
      </Typography.Title>
      <Table<MesLineSideMovement>
        rowKey="id"
        size="small"
        loading={loading}
        columns={movementColumns}
        dataSource={movements}
        scroll={{ x: 1100 }}
      />
      <Modal
        open={modalOpen}
        title={modalMode === 'inbound' ? t('trace.inbound') : t('trace.issue')}
        onOk={submit}
        onCancel={() => setModalOpen(false)}
        okText={t('common.submit')}
        cancelText={t('common.cancel')}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="lineId"
            label={t('common.line')}
            rules={[{ required: true, message: t('trace.lineRequired') }]}
          >
            <Select
              options={lines.map((item) => ({
                value: item.id,
                label: `${item.code} ${item.name}`,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="warehouseCode"
            label={t('trace.warehouseCode')}
            rules={[{ required: true, message: t('trace.warehouseRequired') }]}
          >
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item
            name="itemCode"
            label={t('trace.itemCode')}
            rules={[{ required: true, message: t('trace.itemCodeRequired') }]}
          >
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="itemName" label={t('trace.itemName')}>
            <Input maxLength={128} />
          </Form.Item>
          <Form.Item name="batchNo" label={t('trace.batchNo')}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item
            name="quantity"
            label={t('common.quantity')}
            rules={[{ required: true, message: t('trace.qtyRequired') }]}
          >
            <InputNumber min={0.0001} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="uom" label={t('trace.uom')}>
            <Input maxLength={16} />
          </Form.Item>
          <Form.Item name="operator" label={t('trace.operator')}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

/** 叫料补货面板 */
function ReplenishPanel() {
  const { t } = useI18n();
  const [records, setRecords] = useState<MesReplenishment[]>([]);
  const [lines, setLines] = useState<MesMasterData[]>([]);
  const [lineId, setLineId] = useState<string>();
  const [status, setStatus] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageMesReplenishments({ lineId, status });
      setRecords(page.records);
    } finally {
      setLoading(false);
    }
  }, [lineId, status]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void (async () => {
      setLines(await listMesMasterDataOptions('line'));
    })();
  }, []);

  const submit = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    const line = lines.find((item) => item.id === values.lineId);
    try {
      const created = await requestMesReplenishment({ ...values, lineCode: line?.code ?? '' });
      message.success(t('trace.replenishSubmitted', { no: created.requestNo }));
      setModalOpen(false);
      await load();
    } catch {
      message.error(t('trace.replenishFailed'));
    }
  };

  const columns: TableProps<MesReplenishment>['columns'] = [
    { title: t('trace.requestNo'), dataIndex: 'requestNo', key: 'requestNo', width: 210 },
    { title: t('common.line'), dataIndex: 'lineCode', key: 'lineCode', width: 110 },
    { title: t('trace.warehouse'), dataIndex: 'warehouseCode', key: 'warehouseCode', width: 120 },
    { title: t('trace.itemCode'), dataIndex: 'itemCode', key: 'itemCode', width: 140 },
    { title: t('common.quantity'), dataIndex: 'quantity', key: 'quantity', width: 100 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: string) => (
        <Tag color={BATCH_STATUS_COLOR[value]}>
          {value === 'REQUESTED'
            ? t('trace.pending')
            : value === 'CONFIRMED'
              ? t('trace.confirmed')
              : t('trace.cancelled')}
        </Tag>
      ),
    },
    { title: t('trace.reason'), dataIndex: 'reason', key: 'reason', width: 180 },
    { title: t('trace.requestedBy'), dataIndex: 'requestedBy', key: 'requestedBy', width: 100 },
    { title: t('trace.time'), dataIndex: 'requestedAt', key: 'requestedAt', width: 170 },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Typography.Title level={5} style={{ margin: 0 }}>
          {t('trace.replenishTitle')}
        </Typography.Title>
        <Select
          allowClear
          placeholder={t('common.line')}
          style={{ width: 180 }}
          value={lineId}
          onChange={(value) => setLineId(value)}
          options={lines.map((item) => ({ value: item.id, label: `${item.code} ${item.name}` }))}
        />
        <Select
          allowClear
          placeholder={t('common.status')}
          style={{ width: 140 }}
          value={status}
          onChange={(value) => setStatus(value)}
          options={[
            { value: 'REQUESTED', label: t('trace.pending') },
            { value: 'CONFIRMED', label: t('trace.confirmed') },
            { value: 'CANCELLED', label: t('trace.cancelled') },
          ]}
        />
        <Button
          type="primary"
          disabled={!hasPermission('sys:mes:trace:replenish')}
          onClick={() => {
            form.resetFields();
            form.setFieldsValue({ lineId });
            setModalOpen(true);
          }}
        >
          {t('trace.startReplenish')}
        </Button>
      </Space>
      <Table<MesReplenishment>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={records}
        scroll={{ x: 1200 }}
      />
      <Modal
        open={modalOpen}
        title={t('trace.replenishModalTitle')}
        onOk={submit}
        onCancel={() => setModalOpen(false)}
        okText={t('common.submit')}
        cancelText={t('common.cancel')}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="lineId"
            label={t('common.line')}
            rules={[{ required: true, message: t('trace.lineRequired') }]}
          >
            <Select
              options={lines.map((item) => ({
                value: item.id,
                label: `${item.code} ${item.name}`,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="warehouseCode"
            label={t('trace.warehouseCode')}
            rules={[{ required: true, message: t('trace.warehouseRequired') }]}
          >
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item
            name="itemCode"
            label={t('trace.itemCode')}
            rules={[{ required: true, message: t('trace.itemCodeRequired') }]}
          >
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="itemName" label={t('trace.itemName')}>
            <Input maxLength={128} />
          </Form.Item>
          <Form.Item
            name="quantity"
            label={t('trace.replenishQty')}
            rules={[{ required: true, message: t('trace.qtyRequired') }]}
          >
            <InputNumber min={0.0001} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="uom" label={t('trace.uom')}>
            <Input maxLength={16} />
          </Form.Item>
          <Form.Item name="reason" label={t('trace.replenishReason')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
          <Form.Item name="requestedBy" label={t('trace.requestedBy')}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

/** 扫码防错面板 */
function ScanPanel() {
  const { t } = useI18n();
  const [rules, setRules] = useState<MesScanRule[]>([]);
  const [result, setResult] = useState<MesScanResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [ruleOpen, setRuleOpen] = useState(false);
  const [editing, setEditing] = useState<MesScanRule | null>(null);
  const [scanForm] = Form.useForm<{
    barcodeValue: string;
    stationCode?: string;
    operationCode?: string;
    scanNo?: string;
  }>();
  const [ruleForm] = Form.useForm();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageMesScanRules();
      setRules(page.records);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submitScan = async () => {
    const values = await scanForm.validateFields().catch(() => null);
    if (!values) return;
    try {
      setResult(await validateMesScan(values));
    } catch {
      message.error(t('trace.scanFailed'));
    }
  };

  const openRule = (rule: MesScanRule | null) => {
    setEditing(rule);
    ruleForm.resetFields();
    ruleForm.setFieldsValue(
      rule
        ? {
            ruleCode: rule.ruleCode,
            ruleName: rule.ruleName,
            stationCode: rule.stationCode,
            operationCode: rule.operationCode,
            expectedItemCode: rule.expectedItemCode,
            action: rule.action,
            status: rule.status,
            remark: rule.remark,
          }
        : { action: 'BLOCK', status: 'ENABLED' },
    );
    setRuleOpen(true);
  };

  const submitRule = async () => {
    const values = await ruleForm.validateFields().catch(() => null);
    if (!values) return;
    try {
      await saveMesScanRule({ ...values, id: editing?.id });
      message.success(t('trace.scanRuleSaved'));
      setRuleOpen(false);
      await load();
    } catch {
      message.error(t('trace.saveFailedUnique'));
    }
  };

  const columns: TableProps<MesScanRule>['columns'] = [
    { title: t('trace.ruleCode'), dataIndex: 'ruleCode', key: 'ruleCode', width: 140 },
    { title: t('trace.ruleName'), dataIndex: 'ruleName', key: 'ruleName', width: 160 },
    { title: t('trace.station'), dataIndex: 'stationCode', key: 'stationCode', width: 110 },
    { title: t('trace.operation'), dataIndex: 'operationCode', key: 'operationCode', width: 110 },
    {
      title: t('trace.expectedItem'),
      dataIndex: 'expectedItemCode',
      key: 'expectedItemCode',
      width: 140,
    },
    {
      title: t('trace.action'),
      dataIndex: 'action',
      key: 'action',
      width: 90,
      render: (value: string) => (
        <Tag color={value === 'BLOCK' ? 'red' : 'orange'}>
          {value === 'BLOCK' ? t('trace.block') : t('trace.warn')}
        </Tag>
      ),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value: string) => (
        <Tag color={value === 'ENABLED' ? 'green' : 'default'}>
          {value === 'ENABLED' ? t('trace.enabled') : t('trace.disabled')}
        </Tag>
      ),
    },
    {
      title: t('common.actions'),
      key: 'op',
      width: 90,
      render: (_, record) =>
        hasPermission('sys:mes:trace:scan') ? (
          <Button type="link" size="small" onClick={() => openRule(record)}>
            {t('common.edit')}
          </Button>
        ) : null,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Typography.Title level={5} style={{ margin: 0 }}>
        {t('trace.scanTitle')}
      </Typography.Title>
      <Form form={scanForm} layout="inline">
        <Form.Item
          name="barcodeValue"
          rules={[{ required: true, message: t('trace.barcodeRequired') }]}
        >
          <Input placeholder={t('trace.scanPlaceholder')} style={{ width: 240 }} />
        </Form.Item>
        <Form.Item name="stationCode">
          <Input placeholder={t('trace.stationPlaceholder')} style={{ width: 140 }} />
        </Form.Item>
        <Form.Item name="operationCode">
          <Input placeholder={t('trace.operationPlaceholder')} style={{ width: 140 }} />
        </Form.Item>
        <Form.Item name="scanNo">
          <Input placeholder={t('trace.scanNoPlaceholder')} style={{ width: 180 }} />
        </Form.Item>
        <Form.Item>
          <Button
            type="primary"
            disabled={!hasPermission('sys:mes:trace:scan')}
            onClick={submitScan}
          >
            {t('trace.validate')}
          </Button>
        </Form.Item>
      </Form>
      {result ? (
        <Alert
          type={result.blocked ? 'error' : result.duplicate ? 'info' : 'success'}
          showIcon
          message={result.message}
          description={t('trace.resultSummary', {
            barcode: result.barcodeValue,
            batch: result.batchNo ?? '-',
            item: result.itemCode ?? '-',
          })}
          closable
          onClose={() => setResult(null)}
        />
      ) : null}
      <Space wrap>
        <Typography.Title level={5} style={{ margin: 0 }}>
          {t('trace.scanRules')}
        </Typography.Title>
        <Button onClick={() => openRule(null)} disabled={!hasPermission('sys:mes:trace:scan')}>
          {t('trace.newRule')}
        </Button>
      </Space>
      <Table<MesScanRule>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rules}
        scroll={{ x: 1000 }}
      />
      <Modal
        open={ruleOpen}
        title={editing ? t('trace.editScanRule') : t('trace.newScanRule')}
        onOk={submitRule}
        onCancel={() => setRuleOpen(false)}
        okText={t('common.save')}
        cancelText={t('common.cancel')}
        destroyOnClose
      >
        <Form form={ruleForm} layout="vertical">
          <Form.Item
            name="ruleCode"
            label={t('trace.ruleCode')}
            rules={[{ required: true, message: t('trace.ruleCodeRequired') }]}
          >
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item
            name="ruleName"
            label={t('trace.ruleName')}
            rules={[{ required: true, message: t('trace.ruleNameRequired') }]}
          >
            <Input maxLength={128} />
          </Form.Item>
          <Form.Item name="stationCode" label={t('trace.applicableStation')}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="operationCode" label={t('trace.applicableOperation')}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="expectedItemCode" label={t('trace.expectedItemOptional')}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="action" label={t('trace.hitAction')}>
            <Select
              options={[
                { value: 'BLOCK', label: t('trace.block') },
                { value: 'WARN', label: t('trace.warn') },
              ]}
            />
          </Form.Item>
          <Form.Item name="status" label={t('common.status')}>
            <Select
              options={[
                { value: 'ENABLED', label: t('trace.enabled') },
                { value: 'DISABLED', label: t('trace.disabled') },
              ]}
            />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

/** 物料与追溯页 */
export default function TracePage({ initialTab = 'barcode' }: { initialTab?: TraceTab }) {
  const { t } = useI18n();
  const [activeKey, setActiveKey] = useState<TraceTab>(initialTab);

  useEffect(() => {
    setActiveKey(initialTab);
  }, [initialTab]);

  const items: TabsProps['items'] = [
    { key: 'barcode', label: t('trace.tab.barcode'), children: <BarcodePanel /> },
    { key: 'batch', label: t('trace.tab.batch'), children: <BatchPanel /> },
    { key: 'query', label: t('trace.tab.query'), children: <TraceQueryPanel /> },
    { key: 'stock', label: t('trace.tab.stock'), children: <StockPanel /> },
    { key: 'replenish', label: t('trace.tab.replenish'), children: <ReplenishPanel /> },
    { key: 'scan', label: t('trace.tab.scan'), children: <ScanPanel /> },
  ];

  return (
    <Tabs activeKey={activeKey} onChange={(key) => setActiveKey(key as TraceTab)} items={items} />
  );
}
