// ERP 生产订单页：列表、新建（产出物料 + 领料/完工仓库 + 用料）、下达、领料、完工入库、结案与取消
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Checkbox,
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
  cancelProductionOrder,
  closeProductionOrder,
  completeProduction,
  createProductionOrder,
  getProductionOrder,
  issueProduction,
  pageProductionOrders,
  releaseProductionOrder,
  reportProductionOperation,
  returnProductionMaterial,
  scrapProductionMaterial,
  syncProductionRouting,
  type ProductionCoproductView,
  type ProductionMaterialView,
  type ProductionOperationView,
  type ProductionOrderView,
} from '../api/mfg';
import { listErpItems, type ErpItem } from '../api/erp';
import { pageWarehouses, type ErpWarehouse } from '../api/masterdata';
import { useI18n } from '../i18n';
import { hasPermission } from '../utils/permission';
import { money, quantity, scmStatusColor, scmStatusLabel } from '../utils/scm';

/** 用料表单值 */
interface MaterialFormValues {
  itemCode: string;
  requiredQuantity?: number;
  uom?: string;
  backflush?: boolean;
}

/** 联副产品表单值 */
interface CoproductFormValues {
  itemCode: string;
  outputType?: string;
  plannedQuantity?: number;
  costShare?: number;
  uom?: string;
}

/** 生产订单表单值 */
interface ProductionFormValues {
  itemCode: string;
  plannedQuantity?: number;
  issueWarehouseId: number;
  targetWarehouseId: number;
  planStartDate: Dayjs;
  planEndDate?: Dayjs;
  remark?: string;
  materials: MaterialFormValues[];
  coProducts?: CoproductFormValues[];
}

/** 领料行编辑状态 */
interface IssueLineState {
  lineNo: number;
  itemCode: string;
  itemName?: string;
  requiredQuantity: number;
  issuedQuantity: number;
  quantity: number;
}

/** 完工表单值 */
interface CompleteFormValues {
  quantity?: number;
  completeDate: Dayjs;
  batchNo?: string;
  productionDate?: Dayjs;
  expiryDate?: Dayjs;
}

/** 用料调整模式 */
type AdjustMode = 'return' | 'scrap';

/** 退料/报废行编辑状态 */
interface AdjustLineState {
  lineNo: number;
  itemCode: string;
  itemName?: string;
  issuedQuantity: number;
  quantity: number;
  reason?: string;
}

/** 工序报工表单值 */
interface ReportFormValues {
  qualifiedQuantity?: number;
  scrappedQuantity?: number;
}

/** 剩余未领数量 */
function remainingOf(material: ProductionMaterialView): number {
  return Math.max(Number(material.requiredQuantity ?? 0) - Number(material.issuedQuantity ?? 0), 0);
}

/** 生产订单页 */
export default function ProductionPage() {
  const { t } = useI18n();
  const [data, setData] = useState<ProductionOrderView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<ProductionOrderView | null>(null);
  const [issueTarget, setIssueTarget] = useState<ProductionOrderView | null>(null);
  const [issueLines, setIssueLines] = useState<IssueLineState[]>([]);
  const [completeTarget, setCompleteTarget] = useState<ProductionOrderView | null>(null);
  const [adjustMode, setAdjustMode] = useState<AdjustMode | null>(null);
  const [adjustLines, setAdjustLines] = useState<AdjustLineState[]>([]);
  const [reportStep, setReportStep] = useState<number | null>(null);
  const [warehouses, setWarehouses] = useState<ErpWarehouse[]>([]);
  const [items, setItems] = useState<ErpItem[]>([]);
  const [form] = Form.useForm<ProductionFormValues>();
  const [completeForm] = Form.useForm<CompleteFormValues>();
  const [reportForm] = Form.useForm<ReportFormValues>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageProductionOrders({ size: 50, keyword, status });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, status]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const openCreate = async () => {
    const [warehousePage, itemList] = await Promise.all([
      pageWarehouses({ size: 100 }),
      listErpItems(),
    ]);
    setWarehouses(warehousePage.records);
    setItems(itemList);
    form.resetFields();
    form.setFieldsValue({
      planStartDate: dayjs(),
      materials: [{ itemCode: '', requiredQuantity: 1 }],
      coProducts: [],
    });
    setCreateOpen(true);
  };

  const handleCreate = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await createProductionOrder({
      itemCode: values.itemCode,
      plannedQuantity: Number(values.plannedQuantity ?? 0),
      issueWarehouseId: values.issueWarehouseId,
      targetWarehouseId: values.targetWarehouseId,
      planStartDate: values.planStartDate.format('YYYY-MM-DD'),
      planEndDate: values.planEndDate?.format('YYYY-MM-DD'),
      remark: values.remark,
      materials: values.materials.map((material) => ({
        itemCode: material.itemCode,
        requiredQuantity: Number(material.requiredQuantity ?? 0),
        uom: material.uom,
        backflush: Boolean(material.backflush),
      })),
      coProducts: (values.coProducts ?? [])
        .filter((coproduct) => coproduct.itemCode)
        .map((coproduct) => ({
          itemCode: coproduct.itemCode,
          outputType: coproduct.outputType ?? 'COPRODUCT',
          plannedQuantity: Number(coproduct.plannedQuantity ?? 0),
          costShare: Number(coproduct.costShare ?? 0),
          uom: coproduct.uom,
        })),
    });
    message.success(t('mfg.prod.created'));
    setCreateOpen(false);
    setVersion((value) => value + 1);
  };

  const handleRelease = async (id: number) => {
    await releaseProductionOrder(id);
    message.success(t('mfg.prod.released'));
    setVersion((value) => value + 1);
  };

  const handleDetail = async (id: number) => {
    setDetail(await getProductionOrder(id));
  };

  const openIssue = async (id: number) => {
    const order = await getProductionOrder(id);
    setIssueTarget(order);
    setIssueLines(
      (order.materials ?? []).map((material) => ({
        lineNo: material.lineNo,
        itemCode: material.itemCode,
        itemName: material.itemName,
        requiredQuantity: Number(material.requiredQuantity ?? 0),
        issuedQuantity: Number(material.issuedQuantity ?? 0),
        quantity: remainingOf(material),
      })),
    );
  };

  const handleIssue = async () => {
    if (!issueTarget) return;
    const lines = issueLines
      .filter((line) => Number(line.quantity) > 0)
      .map((line) => ({ lineNo: line.lineNo, quantity: Number(line.quantity) }));
    if (lines.length === 0) {
      message.warning(t('mfg.prod.fillIssueQuantity'));
      return;
    }
    await issueProduction(issueTarget.id, { lines });
    message.success(t('mfg.prod.issued'));
    setIssueTarget(null);
    setVersion((value) => value + 1);
  };

  const openComplete = (order: ProductionOrderView) => {
    setCompleteTarget(order);
    completeForm.resetFields();
    completeForm.setFieldsValue({
      quantity: Math.max(
        Number(order.plannedQuantity ?? 0) - Number(order.completedQuantity ?? 0),
        0,
      ),
      completeDate: dayjs(),
    });
  };

  const handleComplete = async () => {
    if (!completeTarget) return;
    const values = await completeForm.validateFields().catch(() => null);
    if (!values) return;
    await completeProduction(completeTarget.id, {
      quantity: Number(values.quantity ?? 0),
      completeDate: values.completeDate.format('YYYY-MM-DD'),
      batchNo: values.batchNo?.trim() || undefined,
      productionDate: values.productionDate?.format('YYYY-MM-DD'),
      expiryDate: values.expiryDate?.format('YYYY-MM-DD'),
    });
    message.success(t('mfg.prod.completedPosted'));
    setCompleteTarget(null);
    setVersion((value) => value + 1);
  };

  const handleClose = async (id: number) => {
    await closeProductionOrder(id);
    message.success(t('mfg.prod.closed'));
    setVersion((value) => value + 1);
  };

  const handleCancel = async (id: number) => {
    await cancelProductionOrder(id);
    message.success(t('mfg.prod.cancelled'));
    setVersion((value) => value + 1);
  };

  const refreshDetail = async (id: number) => {
    setDetail(await getProductionOrder(id));
    setVersion((value) => value + 1);
  };

  const openAdjust = (mode: AdjustMode) => {
    if (!detail) return;
    const lines = (detail.materials ?? [])
      .filter((material) => Number(material.issuedQuantity ?? 0) > 0)
      .map((material) => ({
        lineNo: material.lineNo,
        itemCode: material.itemCode,
        itemName: material.itemName,
        issuedQuantity: Number(material.issuedQuantity ?? 0),
        quantity: 0,
      }));
    if (lines.length === 0) {
      message.warning(t('mfg.prod.noIssuedMaterial'));
      return;
    }
    setAdjustLines(lines);
    setAdjustMode(mode);
  };

  const handleAdjust = async () => {
    if (!detail || !adjustMode) return;
    const lines = adjustLines
      .filter((line) => Number(line.quantity) > 0)
      .map((line) => ({
        lineNo: line.lineNo,
        quantity: Number(line.quantity),
        reason: line.reason,
      }));
    if (lines.length === 0) {
      message.warning(
        adjustMode === 'return'
          ? t('mfg.prod.fillReturnQuantity')
          : t('mfg.prod.fillScrapQuantity'),
      );
      return;
    }
    if (adjustMode === 'return') {
      await returnProductionMaterial(detail.id, { lines });
      message.success(t('mfg.prod.returned'));
    } else {
      await scrapProductionMaterial(detail.id, { lines });
      message.success(t('mfg.prod.scrapped'));
    }
    setAdjustMode(null);
    await refreshDetail(detail.id);
  };

  const openReport = (operation: ProductionOperationView) => {
    reportForm.resetFields();
    setReportStep(operation.stepNo);
    reportForm.setFieldsValue({
      qualifiedQuantity: Math.max(
        Number(operation.plannedQuantity ?? 0) - Number(operation.qualifiedQuantity ?? 0),
        0,
      ),
      scrappedQuantity: 0,
    });
  };

  const handleReport = async () => {
    if (!detail || reportStep === null) return;
    const values = await reportForm.validateFields().catch(() => null);
    if (!values) return;
    await reportProductionOperation(detail.id, reportStep, {
      qualifiedQuantity: Number(values.qualifiedQuantity ?? 0),
      scrappedQuantity: Number(values.scrappedQuantity ?? 0),
    });
    message.success(t('mfg.prod.operationReported'));
    setReportStep(null);
    await refreshDetail(detail.id);
  };

  const handleSyncRouting = async () => {
    if (!detail) return;
    await syncProductionRouting(detail.id);
    message.success(t('mfg.prod.routingSynced'));
    await refreshDetail(detail.id);
  };

  const columns: TableProps<ProductionOrderView>['columns'] = [
    { title: t('mfg.prod.orderNo'), dataIndex: 'orderNo', key: 'orderNo', width: 180 },
    {
      title: t('mfg.prod.sourceOrderNo'),
      key: 'sourceOrderNo',
      width: 170,
      render: (_, record) =>
        record.sourceOrderNo ? `${record.sourceOrderNo}-${record.sourceLineNo ?? ''}` : '-',
    },
    {
      title: t('mfg.prod.outputItem'),
      key: 'item',
      render: (_, record) => `${record.itemCode}${record.itemName ? ` ${record.itemName}` : ''}`,
    },
    {
      title: t('mfg.prod.plannedQuantity'),
      dataIndex: 'plannedQuantity',
      key: 'plannedQuantity',
      width: 110,
      render: quantity,
    },
    {
      title: t('mfg.prod.completedQty'),
      dataIndex: 'completedQuantity',
      key: 'completedQuantity',
      width: 110,
      render: quantity,
    },
    {
      title: t('mfg.prod.materialCost'),
      dataIndex: 'totalMaterialCost',
      key: 'totalMaterialCost',
      width: 120,
      render: money,
    },
    {
      title: t('mfg.common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value) => (
        <Tag color={scmStatusColor(String(value))}>{scmStatusLabel(String(value), t)}</Tag>
      ),
    },
    {
      title: t('mfg.common.action'),
      key: 'action',
      width: 320,
      render: (_, record) => (
        <Space size="small" wrap>
          <Button type="link" size="small" onClick={() => handleDetail(record.id)}>
            {t('mfg.common.view')}
          </Button>
          {record.status === 'DRAFT' && hasPermission('sys:erp:production:release') ? (
            <Popconfirm
              title={t('mfg.prod.releaseConfirm')}
              onConfirm={() => handleRelease(record.id)}
            >
              <Button type="link" size="small">
                {t('mfg.prod.release')}
              </Button>
            </Popconfirm>
          ) : null}
          {(record.status === 'RELEASED' || record.status === 'IN_PROGRESS') &&
          hasPermission('sys:erp:production:issue') ? (
            <Button type="link" size="small" onClick={() => openIssue(record.id)}>
              {t('mfg.prod.issue')}
            </Button>
          ) : null}
          {record.status === 'IN_PROGRESS' && hasPermission('sys:erp:production:complete') ? (
            <Button type="link" size="small" onClick={() => openComplete(record)}>
              {t('mfg.prod.complete')}
            </Button>
          ) : null}
          {record.status === 'COMPLETED' && hasPermission('sys:erp:production:close') ? (
            <Popconfirm title={t('mfg.prod.closeConfirm')} onConfirm={() => handleClose(record.id)}>
              <Button type="link" size="small">
                {t('mfg.prod.close')}
              </Button>
            </Popconfirm>
          ) : null}
          {(record.status === 'DRAFT' || record.status === 'RELEASED') &&
          hasPermission('sys:erp:production:cancel') ? (
            <Popconfirm
              title={t('mfg.prod.cancelConfirm')}
              onConfirm={() => handleCancel(record.id)}
            >
              <Button type="link" size="small" danger>
                {t('mfg.common.cancel')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  const coproductColumns: TableProps<ProductionCoproductView>['columns'] = [
    { title: t('mfg.common.line'), dataIndex: 'lineNo', key: 'lineNo', width: 60 },
    { title: t('mfg.common.itemCode'), dataIndex: 'itemCode', key: 'itemCode', width: 140 },
    { title: t('mfg.common.itemName'), dataIndex: 'itemName', key: 'itemName' },
    {
      title: t('mfg.prod.coproductTypeColumn'),
      dataIndex: 'outputType',
      key: 'outputType',
      width: 100,
      render: (value) =>
        value === 'BYPRODUCT' ? t('mfg.prod.byproductType') : t('mfg.prod.coproductType'),
    },
    {
      title: t('mfg.prod.coproductPlanned'),
      dataIndex: 'plannedQuantity',
      key: 'plannedQuantity',
      width: 110,
      render: quantity,
    },
    {
      title: t('mfg.prod.coproductShareColumn'),
      dataIndex: 'costShare',
      key: 'costShare',
      width: 100,
      render: (value) => `${(Number(value ?? 0) * 100).toFixed(2)}%`,
    },
    {
      title: t('mfg.prod.coproductReceived'),
      dataIndex: 'receivedQuantity',
      key: 'receivedQuantity',
      width: 110,
      render: quantity,
    },
    {
      title: t('mfg.prod.coproductReceivedCost'),
      dataIndex: 'receivedCost',
      key: 'receivedCost',
      width: 120,
      render: money,
    },
  ];

  const materialColumns: TableProps<ProductionMaterialView>['columns'] = [
    { title: t('mfg.common.line'), dataIndex: 'lineNo', key: 'lineNo', width: 60 },
    { title: t('mfg.common.itemCode'), dataIndex: 'itemCode', key: 'itemCode', width: 140 },
    { title: t('mfg.common.itemName'), dataIndex: 'itemName', key: 'itemName' },
    { title: t('mfg.common.uom'), dataIndex: 'uom', key: 'uom', width: 90 },
    {
      title: t('mfg.prod.requiredQuantity'),
      dataIndex: 'requiredQuantity',
      key: 'requiredQuantity',
      width: 120,
      render: quantity,
    },
    {
      title: t('mfg.prod.issuedQuantity'),
      dataIndex: 'issuedQuantity',
      key: 'issuedQuantity',
      width: 120,
      render: quantity,
    },
    {
      title: t('mfg.prod.issuedCost'),
      dataIndex: 'issuedCost',
      key: 'issuedCost',
      width: 120,
      render: money,
    },
    {
      title: t('mfg.prod.backflush'),
      dataIndex: 'backflush',
      key: 'backflush',
      width: 80,
      render: (value) => (value ? <Tag color="blue">{t('mfg.prod.backflush')}</Tag> : '-'),
    },
  ];

  const operationColumns: TableProps<ProductionOperationView>['columns'] = [
    { title: t('mfg.prod.stepNo'), dataIndex: 'stepNo', key: 'stepNo', width: 80 },
    { title: t('mfg.prod.stepName'), dataIndex: 'name', key: 'name' },
    {
      title: t('mfg.common.workCenter'),
      dataIndex: 'workCenterCode',
      key: 'workCenterCode',
      width: 110,
    },
    {
      title: t('mfg.prod.standardHours'),
      dataIndex: 'standardHours',
      key: 'standardHours',
      width: 100,
      render: quantity,
    },
    {
      title: t('mfg.prod.setupHours'),
      dataIndex: 'setupHours',
      key: 'setupHours',
      width: 100,
      render: quantity,
    },
    {
      title: t('mfg.prod.plannedQuantity'),
      dataIndex: 'plannedQuantity',
      key: 'plannedQuantity',
      width: 100,
      render: quantity,
    },
    {
      title: t('mfg.prod.qualifiedTotal'),
      dataIndex: 'qualifiedQuantity',
      key: 'qualifiedQuantity',
      width: 100,
      render: quantity,
    },
    {
      title: t('mfg.prod.scrappedTotal'),
      dataIndex: 'scrappedQuantity',
      key: 'scrappedQuantity',
      width: 100,
      render: quantity,
    },
    {
      title: t('mfg.common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value) => value ?? '-',
    },
    {
      title: t('mfg.common.action'),
      key: 'action',
      width: 90,
      render: (_, record) => {
        const reportable =
          detail &&
          (detail.status === 'RELEASED' || detail.status === 'IN_PROGRESS') &&
          hasPermission('sys:erp:production:operation:report');
        return reportable ? (
          <Button type="link" size="small" onClick={() => openReport(record)}>
            {t('mfg.prod.report')}
          </Button>
        ) : null;
      },
    },
  ];

  const issueColumns: TableProps<IssueLineState>['columns'] = [
    { title: t('mfg.common.line'), dataIndex: 'lineNo', key: 'lineNo', width: 60 },
    { title: t('mfg.common.itemCode'), dataIndex: 'itemCode', key: 'itemCode', width: 140 },
    { title: t('mfg.common.itemName'), dataIndex: 'itemName', key: 'itemName' },
    {
      title: t('mfg.prod.requiredQuantity'),
      dataIndex: 'requiredQuantity',
      key: 'requiredQuantity',
      width: 110,
      render: quantity,
    },
    {
      title: t('mfg.prod.issuedQuantity'),
      dataIndex: 'issuedQuantity',
      key: 'issuedQuantity',
      width: 110,
      render: quantity,
    },
    {
      title: t('mfg.prod.currentIssue'),
      key: 'quantity',
      width: 140,
      render: (_, record, index) => (
        <InputNumber
          min={0}
          precision={4}
          style={{ width: 120 }}
          value={record.quantity}
          onChange={(value) => {
            const next = Number(value ?? 0);
            setIssueLines((current) =>
              current.map((line, lineIndex) =>
                lineIndex === index ? { ...line, quantity: next } : line,
              ),
            );
          }}
        />
      ),
    },
  ];

  const adjustColumns: TableProps<AdjustLineState>['columns'] = [
    { title: t('mfg.common.line'), dataIndex: 'lineNo', key: 'lineNo', width: 60 },
    { title: t('mfg.common.itemCode'), dataIndex: 'itemCode', key: 'itemCode', width: 140 },
    { title: t('mfg.common.itemName'), dataIndex: 'itemName', key: 'itemName' },
    {
      title: t('mfg.prod.issuedQuantity'),
      dataIndex: 'issuedQuantity',
      key: 'issuedQuantity',
      width: 110,
      render: quantity,
    },
    {
      title: t('mfg.prod.currentQuantity'),
      key: 'quantity',
      width: 140,
      render: (_, record, index) => (
        <InputNumber
          min={0}
          max={record.issuedQuantity}
          precision={4}
          style={{ width: 120 }}
          value={record.quantity}
          onChange={(value) => {
            const next = Number(value ?? 0);
            setAdjustLines((current) =>
              current.map((line, lineIndex) =>
                lineIndex === index ? { ...line, quantity: next } : line,
              ),
            );
          }}
        />
      ),
    },
    {
      title: t('mfg.prod.reason'),
      key: 'reason',
      render: (_, record, index) => (
        <Input
          maxLength={255}
          placeholder={t('mfg.prod.reasonPlaceholder')}
          value={record.reason}
          onChange={(event) => {
            const next = event.target.value;
            setAdjustLines((current) =>
              current.map((line, lineIndex) =>
                lineIndex === index ? { ...line, reason: next } : line,
              ),
            );
          }}
        />
      ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('mfg.common.searchOrderItem')}
          style={{ width: 240 }}
          onSearch={(value) => setKeyword(value)}
        />
        <Button onClick={() => setStatus(undefined)} type={status ? 'default' : 'primary'}>
          {t('mfg.common.all')}
        </Button>
        <Button
          onClick={() => setStatus('DRAFT')}
          type={status === 'DRAFT' ? 'primary' : 'default'}
        >
          {t('dict.status.DRAFT')}
        </Button>
        <Button
          onClick={() => setStatus('RELEASED')}
          type={status === 'RELEASED' ? 'primary' : 'default'}
        >
          {t('dict.status.RELEASED')}
        </Button>
        <Button
          onClick={() => setStatus('IN_PROGRESS')}
          type={status === 'IN_PROGRESS' ? 'primary' : 'default'}
        >
          {t('dict.status.IN_PROGRESS')}
        </Button>
        <Button
          onClick={() => setStatus('COMPLETED')}
          type={status === 'COMPLETED' ? 'primary' : 'default'}
        >
          {t('dict.status.COMPLETED')}
        </Button>
        {hasPermission('sys:erp:production:add') ? (
          <Button type="primary" onClick={openCreate}>
            {t('mfg.prod.create')}
          </Button>
        ) : null}
      </Space>
      <Table<ProductionOrderView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
      />
      <Modal
        open={createOpen}
        title={t('mfg.prod.create')}
        width={880}
        onOk={handleCreate}
        onCancel={() => setCreateOpen(false)}
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Space size="large" wrap>
            <Form.Item
              name="itemCode"
              label={t('mfg.prod.outputItem')}
              rules={[{ required: true, message: t('mfg.prod.outputRequired') }]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                style={{ width: 240 }}
                options={items.map((item) => ({
                  value: item.code,
                  label: `${item.code} ${item.name}`,
                }))}
              />
            </Form.Item>
            <Form.Item
              name="plannedQuantity"
              label={t('mfg.prod.plannedProductionLabel')}
              rules={[{ required: true, message: t('mfg.prod.plannedProductionRequired') }]}
            >
              <InputNumber min={0.0001} precision={4} style={{ width: 150 }} />
            </Form.Item>
          </Space>
          <Space size="large" wrap>
            <Form.Item
              name="issueWarehouseId"
              label={t('mfg.prod.issueWarehouse')}
              rules={[{ required: true, message: t('mfg.prod.issueWarehouseRequired') }]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                style={{ width: 220 }}
                options={warehouses.map((item) => ({
                  value: item.id,
                  label: `${item.code} ${item.name}`,
                }))}
              />
            </Form.Item>
            <Form.Item
              name="targetWarehouseId"
              label={t('mfg.prod.targetWarehouse')}
              rules={[{ required: true, message: t('mfg.prod.targetWarehouseRequired') }]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                style={{ width: 220 }}
                options={warehouses.map((item) => ({
                  value: item.id,
                  label: `${item.code} ${item.name}`,
                }))}
              />
            </Form.Item>
          </Space>
          <Space size="large" wrap>
            <Form.Item
              name="planStartDate"
              label={t('mfg.prod.planStartDate')}
              rules={[{ required: true }]}
            >
              <DatePicker />
            </Form.Item>
            <Form.Item name="planEndDate" label={t('mfg.prod.planEndDate')}>
              <DatePicker />
            </Form.Item>
          </Space>
          <Form.List name="materials">
            {(fields, { add, remove }) => (
              <Space direction="vertical" size="small" style={{ width: '100%' }}>
                {fields.map((field) => (
                  <Space key={field.key} align="baseline" wrap>
                    <Form.Item
                      name={[field.name, 'itemCode']}
                      rules={[{ required: true, message: t('mfg.prod.materialRequired') }]}
                    >
                      <Select
                        showSearch
                        optionFilterProp="label"
                        placeholder={t('mfg.prod.materialPlaceholder')}
                        style={{ width: 280 }}
                        options={items.map((item) => ({
                          value: item.code,
                          label: `${item.code} ${item.name}`,
                        }))}
                      />
                    </Form.Item>
                    <Form.Item
                      name={[field.name, 'requiredQuantity']}
                      rules={[{ required: true, message: t('mfg.prod.requiredQuantity') }]}
                    >
                      <InputNumber
                        placeholder={t('mfg.prod.requiredQuantity')}
                        min={0.0001}
                        precision={4}
                        style={{ width: 120 }}
                      />
                    </Form.Item>
                    <Form.Item name={[field.name, 'uom']}>
                      <Input
                        placeholder={t('mfg.common.uom')}
                        style={{ width: 90 }}
                        maxLength={16}
                      />
                    </Form.Item>
                    <Form.Item name={[field.name, 'backflush']} valuePropName="checked">
                      <Checkbox>{t('mfg.prod.backflush')}</Checkbox>
                    </Form.Item>
                    <Button type="link" danger onClick={() => remove(field.name)}>
                      {t('mfg.common.delete')}
                    </Button>
                  </Space>
                ))}
                <Button type="dashed" onClick={() => add({ requiredQuantity: 1 })} block>
                  {t('mfg.prod.addMaterial')}
                </Button>
              </Space>
            )}
          </Form.List>
          <Form.List name="coProducts">
            {(fields, { add, remove }) => (
              <Space direction="vertical" size="small" style={{ width: '100%' }}>
                {fields.map((field) => (
                  <Space key={field.key} align="baseline" wrap>
                    <Form.Item
                      name={[field.name, 'itemCode']}
                      rules={[{ required: true, message: t('mfg.prod.coproductRequired') }]}
                    >
                      <Select
                        showSearch
                        optionFilterProp="label"
                        placeholder={t('mfg.prod.coproductPlaceholder')}
                        style={{ width: 260 }}
                        options={items.map((item) => ({
                          value: item.code,
                          label: `${item.code} ${item.name}`,
                        }))}
                      />
                    </Form.Item>
                    <Form.Item name={[field.name, 'outputType']} initialValue="COPRODUCT">
                      <Select
                        style={{ width: 120 }}
                        options={[
                          { value: 'COPRODUCT', label: t('mfg.prod.coproductType') },
                          { value: 'BYPRODUCT', label: t('mfg.prod.byproductType') },
                        ]}
                      />
                    </Form.Item>
                    <Form.Item
                      name={[field.name, 'plannedQuantity']}
                      rules={[{ required: true, message: t('mfg.prod.coproductQuantity') }]}
                    >
                      <InputNumber
                        placeholder={t('mfg.prod.coproductQuantity')}
                        min={0.0001}
                        precision={4}
                        style={{ width: 130 }}
                      />
                    </Form.Item>
                    <Form.Item
                      name={[field.name, 'costShare']}
                      rules={[{ required: true, message: t('mfg.prod.coproductShare') }]}
                    >
                      <InputNumber
                        placeholder={t('mfg.prod.coproductShare')}
                        min={0}
                        max={1}
                        step={0.01}
                        precision={4}
                        style={{ width: 130 }}
                      />
                    </Form.Item>
                    <Button type="link" danger onClick={() => remove(field.name)}>
                      {t('mfg.common.delete')}
                    </Button>
                  </Space>
                ))}
                <Button type="dashed" onClick={() => add({ outputType: 'COPRODUCT' })} block>
                  {t('mfg.prod.addCoproduct')}
                </Button>
              </Space>
            )}
          </Form.List>
          <Form.Item name="remark" label={t('mfg.common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={detail !== null}
        title={
          detail
            ? t('mfg.prod.detailTitle', { orderNo: detail.orderNo })
            : t('mfg.prod.detailTitleFallback')
        }
        footer={null}
        width={880}
        onCancel={() => setDetail(null)}
        destroyOnHidden
      >
        {detail ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Space size="large" wrap>
              <span>
                {t('mfg.prod.outputWithValue', {
                  value: `${detail.itemCode} ${detail.itemName}`,
                })}
              </span>
              <span>
                {t('mfg.common.statusWithValue', { value: scmStatusLabel(detail.status, t) })}
              </span>
              <span>
                {t('mfg.prod.plannedWithValue', { value: quantity(detail.plannedQuantity) })}
              </span>
              <span>
                {t('mfg.prod.completedWithValue', { value: quantity(detail.completedQuantity) })}
              </span>
              <span>
                {t('mfg.prod.materialCostWithValue', { value: money(detail.totalMaterialCost) })}
              </span>
              <span>
                {t('mfg.prod.completedCostWithValue', { value: money(detail.completedCost) })}
              </span>
            </Space>
            <Space size="large" wrap>
              <span>
                {t('mfg.prod.issueWarehouseWithValue', { value: detail.issueWarehouseName ?? '-' })}
              </span>
              <span>
                {t('mfg.prod.targetWarehouseWithValue', {
                  value: detail.targetWarehouseName ?? '-',
                })}
              </span>
              <span>{t('mfg.prod.planStartWithValue', { value: detail.planStartDate })}</span>
              <span>{t('mfg.prod.planEndWithValue', { value: detail.planEndDate ?? '-' })}</span>
              <span>{t('mfg.prod.actualEndWithValue', { value: detail.completeDate ?? '-' })}</span>
            </Space>
            <Space size="large" wrap>
              <span>
                {t('mfg.prod.routingWithValue', {
                  no: detail.routingNo ?? '-',
                  version: detail.routingVersion ?? '-',
                  status: detail.routingStatus ?? 'NONE',
                })}
              </span>
              {detail.routingStatus !== 'SNAPSHOT' &&
              (detail.status === 'DRAFT' || detail.status === 'RELEASED') &&
              hasPermission('sys:erp:production:operation:sync') ? (
                <Button size="small" onClick={handleSyncRouting}>
                  {t('mfg.prod.syncRouting')}
                </Button>
              ) : null}
            </Space>
            <Tabs
              items={[
                {
                  key: 'materials',
                  label: t('mfg.prod.materialsTab', { n: detail.materials?.length ?? 0 }),
                  children: (
                    <Space direction="vertical" size="small" style={{ width: '100%' }}>
                      {detail.status === 'RELEASED' || detail.status === 'IN_PROGRESS' ? (
                        <Space>
                          {hasPermission('sys:erp:production:return') ? (
                            <Button size="small" onClick={() => openAdjust('return')}>
                              {t('mfg.prod.returnMaterial')}
                            </Button>
                          ) : null}
                          {hasPermission('sys:erp:production:scrap') ? (
                            <Button size="small" danger onClick={() => openAdjust('scrap')}>
                              {t('mfg.prod.scrap')}
                            </Button>
                          ) : null}
                        </Space>
                      ) : null}
                      <Table<ProductionMaterialView>
                        rowKey="lineNo"
                        size="small"
                        columns={materialColumns}
                        dataSource={detail.materials ?? []}
                        pagination={false}
                      />
                    </Space>
                  ),
                },
                {
                  key: 'operations',
                  label: t('mfg.prod.operationsTab', { n: detail.operations?.length ?? 0 }),
                  children: (
                    <Table<ProductionOperationView>
                      rowKey="stepNo"
                      size="small"
                      columns={operationColumns}
                      dataSource={detail.operations ?? []}
                      pagination={false}
                    />
                  ),
                },
                {
                  key: 'coproducts',
                  label: t('mfg.prod.coproductsTab', { n: detail.coproducts?.length ?? 0 }),
                  children: (
                    <Table<ProductionCoproductView>
                      rowKey="lineNo"
                      size="small"
                      columns={coproductColumns}
                      dataSource={detail.coproducts ?? []}
                      pagination={false}
                    />
                  ),
                },
              ]}
            />
          </Space>
        ) : null}
      </Modal>
      <Modal
        open={issueTarget !== null}
        title={
          issueTarget
            ? t('mfg.prod.issueTitle', { orderNo: issueTarget.orderNo })
            : t('mfg.prod.issueTitleFallback')
        }
        width={880}
        onOk={handleIssue}
        onCancel={() => setIssueTarget(null)}
        destroyOnHidden
      >
        {issueTarget ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <span>
              {t('mfg.prod.issueWarehouseWithValue', {
                value: issueTarget.issueWarehouseName ?? '-',
              })}
            </span>
            <Table<IssueLineState>
              rowKey="lineNo"
              size="small"
              columns={issueColumns}
              dataSource={issueLines}
              pagination={false}
            />
          </Space>
        ) : null}
      </Modal>
      <Modal
        open={completeTarget !== null}
        title={
          completeTarget
            ? t('mfg.prod.completeTitle', { orderNo: completeTarget.orderNo })
            : t('mfg.prod.completeTitleFallback')
        }
        onOk={handleComplete}
        onCancel={() => setCompleteTarget(null)}
        destroyOnHidden
      >
        {completeTarget ? (
          <Form form={completeForm} layout="vertical">
            <Space size="large" wrap>
              <Form.Item
                name="quantity"
                label={t('mfg.prod.currentCompleteQuantity')}
                rules={[{ required: true, message: t('mfg.prod.completeQuantityRequired') }]}
              >
                <InputNumber min={0.0001} precision={4} style={{ width: 150 }} />
              </Form.Item>
              <Form.Item
                name="completeDate"
                label={t('mfg.prod.completeDateLabel')}
                rules={[{ required: true }]}
              >
                <DatePicker />
              </Form.Item>
            </Space>
            <Form.Item name="batchNo" label={t('scm.batch.batchNoOptional')}>
              <Input maxLength={64} placeholder={t('scm.batch.batchNoPlaceholder')} />
            </Form.Item>
            <Space size="large" wrap>
              <Form.Item
                name="productionDate"
                label={t('scm.batch.productionDate')}
                style={{ marginBottom: 0 }}
              >
                <DatePicker />
              </Form.Item>
              <Form.Item
                name="expiryDate"
                label={t('scm.batch.expiryDate')}
                style={{ marginBottom: 0 }}
              >
                <DatePicker />
              </Form.Item>
            </Space>
            <span>
              {t('mfg.prod.completeHint', { warehouse: completeTarget.targetWarehouseName ?? '-' })}
            </span>
          </Form>
        ) : null}
      </Modal>
      <Modal
        open={adjustMode !== null}
        title={
          adjustMode === 'return' ? t('mfg.prod.adjustTitleReturn') : t('mfg.prod.adjustTitleScrap')
        }
        width={760}
        onOk={handleAdjust}
        onCancel={() => setAdjustMode(null)}
        destroyOnHidden
      >
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <span>
            {adjustMode === 'return' ? t('mfg.prod.returnHint') : t('mfg.prod.scrapHint')}
          </span>
          <Table<AdjustLineState>
            rowKey="lineNo"
            size="small"
            columns={adjustColumns}
            dataSource={adjustLines}
            pagination={false}
          />
        </Space>
      </Modal>
      <Modal
        open={reportStep !== null}
        title={t('mfg.prod.reportTitle', { step: reportStep ?? '' })}
        onOk={handleReport}
        onCancel={() => setReportStep(null)}
        destroyOnHidden
      >
        <Form form={reportForm} layout="vertical">
          <Space size="large" wrap>
            <Form.Item
              name="qualifiedQuantity"
              label={t('mfg.prod.currentQualified')}
              rules={[{ required: true, message: t('mfg.prod.qualifiedRequired') }]}
            >
              <InputNumber min={0} precision={4} style={{ width: 150 }} />
            </Form.Item>
            <Form.Item name="scrappedQuantity" label={t('mfg.prod.currentScrapped')}>
              <InputNumber min={0} precision={4} style={{ width: 150 }} />
            </Form.Item>
          </Space>
          <span>{t('mfg.prod.reportHint')}</span>
        </Form>
      </Modal>
    </Space>
  );
}
