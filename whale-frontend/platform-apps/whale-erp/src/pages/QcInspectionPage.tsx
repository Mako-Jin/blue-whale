// ERP 质量检验页：检验单（IQC/IPQC/FQC）录入与判定、不合格品处置、质量成本
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  DatePicker,
  Descriptions,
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
  COST_TYPE_LABEL,
  DISPOSITION_LABEL,
  FMEA_RISK_LABEL,
  FMEA_STATUS_LABEL,
  INSPECTION_STATUS_LABEL,
  INSPECTION_TYPE_LABEL,
  NCR_APPROVAL_LABEL,
  NCR_STATUS_LABEL,
  QC_RESULT_LABEL,
  QC_SOURCE_LABEL,
  SPC_GRADE_LABEL,
  approveNcrClose,
  closeNcr,
  createFmea,
  createInspection,
  createNcr,
  disposeNcr,
  getInspection,
  judgeInspection,
  listSupplierQuality,
  pageFmeas,
  pageInspections,
  pageNcr,
  pageQualityCost,
  pageSpcSamples,
  pageTools,
  qcStatusColor,
  recordInspection,
  recordSpcSamples,
  rejectNcrClose,
  requestNcrClose,
  spcCapability,
  traceLot,
  updateFmea,
  type FmeaView,
  type InspectionRecordLine,
  type InspectionView,
  type MeasuringToolView,
  type NcrView,
  type QualityCostView,
  type SpcCapabilityView,
  type SpcSampleView,
  type SupplierQualityView,
  type TraceabilityView,
} from '../api/qc';
import { listErpItems, type ErpItem } from '../api/erp';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';
import { hasPermission } from '../utils/permission';
import { money, quantity } from '../utils/scm';

/** 枚举表取文案：未登记的枚举原样返回，便于新枚举灰显而不是报错 */
function labelFor(
  table: Record<string, MessageKey>,
  value: string | undefined,
  translate: (key: MessageKey) => string,
): string {
  const key = value ? table[value] : undefined;
  return key ? translate(key) : value || '-';
}

/** 检验单新建表单值 */
interface InspectionFormValues {
  inspectionType: string;
  sourceType?: string;
  sourceNo: string;
  itemCode: string;
  lotNo?: string;
  quantity?: number;
  aqlLevel?: number;
  supplierCode?: string;
  inspector?: string;
  inspectDate: Dayjs;
  toolNo?: string;
  remark?: string;
  items: Array<{ itemName: string; standardValue?: string }>;
}

/** 可选 AQL 抽样水平（%） */
const AQL_LEVELS = [0.65, 1.0, 1.5, 2.5, 4.0];

/** 不合格品登记表单值 */
interface NcrFormValues {
  sourceType?: string;
  sourceNo: string;
  itemName: string;
  lotNo?: string;
  quantity?: number;
  defectDesc: string;
  remark?: string;
}

/** 不合格品处置表单值 */
interface DisposeFormValues {
  disposition: string;
  disposeDate: Dayjs;
  costAmount?: number;
  remark?: string;
  rootCause?: string;
  responsibility?: string;
  correctiveAction?: string;
  preventiveAction?: string;
}

/** 不合格品关闭表单值 */
interface CloseFormValues {
  closeDate: Dayjs;
  remark?: string;
}

/** FMEA 条目表单值 */
interface FmeaFormValues {
  itemCode: string;
  processName: string;
  failureMode: string;
  failureEffect?: string;
  failureCause?: string;
  severity: number;
  occurrence: number;
  detection: number;
  actionPlan?: string;
  responsible?: string;
  targetDate?: Dayjs;
  status?: string;
  remark?: string;
}

/** SPC 批量录入表单值 */
interface SpcFormValues {
  itemCode: string;
  characteristic: string;
  equipmentNo?: string;
  usl?: number;
  lsl?: number;
  targetValue?: number;
  measureDate: Dayjs;
  operator?: string;
  valuesText: string;
}

/** 新建检验单弹窗 */
function InspectionCreateModal({
  open,
  onCancel,
  onSaved,
}: {
  open: boolean;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<InspectionFormValues>();
  const [items, setItems] = useState<ErpItem[]>([]);
  const [tools, setTools] = useState<MeasuringToolView[]>([]);

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({
      inspectionType: 'IQC',
      sourceType: 'PURCHASE_RECEIPT',
      inspectDate: dayjs(),
      items: [
        { itemName: t('qc.inspection.defaultItemVisual') },
        { itemName: t('qc.inspection.defaultItemDimension') },
      ],
    });
    void listErpItems().then(setItems);
    void pageTools({ size: 200, status: 'ACTIVE' }).then((page) => setTools(page.records));
  }, [open, form, t]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await createInspection({
      inspectionType: values.inspectionType,
      sourceType: values.sourceType,
      sourceNo: values.sourceNo,
      itemCode: values.itemCode,
      lotNo: values.lotNo,
      quantity: Number(values.quantity ?? 0),
      aqlLevel: values.aqlLevel,
      supplierCode: values.supplierCode,
      inspector: values.inspector,
      inspectDate: values.inspectDate.format('YYYY-MM-DD'),
      toolNo: values.toolNo,
      remark: values.remark,
      items: (values.items ?? []).map((item) => ({
        itemName: item.itemName,
        standardValue: item.standardValue,
      })),
    });
    message.success(t('qc.inspection.created'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={t('qc.inspection.createTitle')}
      width={820}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item
            name="inspectionType"
            label={t('qc.inspection.inspectionType')}
            rules={[{ required: true }]}
          >
            <Select
              style={{ width: 160 }}
              options={Object.entries(INSPECTION_TYPE_LABEL).map(([value, label]) => ({
                value,
                label: t(label),
              }))}
            />
          </Form.Item>
          <Form.Item name="sourceType" label={t('qc.common.sourceType')}>
            <Select
              style={{ width: 160 }}
              options={[
                { value: 'PURCHASE_RECEIPT', label: t(QC_SOURCE_LABEL.PURCHASE_RECEIPT) },
                { value: 'PRODUCTION_ORDER', label: t(QC_SOURCE_LABEL.PRODUCTION_ORDER) },
                { value: 'MANUAL', label: t(QC_SOURCE_LABEL.MANUAL) },
              ]}
            />
          </Form.Item>
          <Form.Item
            name="sourceNo"
            label={t('qc.common.sourceNo')}
            rules={[{ required: true, message: t('qc.common.sourceNoRequired') }]}
          >
            <Input maxLength={64} style={{ width: 200 }} />
          </Form.Item>
          <Form.Item
            name="itemCode"
            label={t('qc.inspection.item')}
            rules={[{ required: true, message: t('qc.inspection.itemRequired') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder={t('qc.inspection.itemPlaceholder')}
              style={{ width: 220 }}
              options={items.map((item) => ({
                value: item.code,
                label: `${item.code} ${item.name}`,
              }))}
            />
          </Form.Item>
          <Form.Item name="lotNo" label={t('qc.common.lotNo')}>
            <Input maxLength={64} style={{ width: 160 }} />
          </Form.Item>
          <Form.Item
            name="quantity"
            label={t('qc.inspection.quantity')}
            rules={[{ required: true, message: t('qc.inspection.quantityRequired') }]}
          >
            <InputNumber min={0} precision={4} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item name="aqlLevel" label={t('qc.inspection.aqlLevel')}>
            <Select
              allowClear
              placeholder={t('qc.inspection.aqlPlaceholder')}
              style={{ width: 140 }}
              options={AQL_LEVELS.map((level) => ({ value: level, label: String(level) }))}
            />
          </Form.Item>
          <Form.Item name="supplierCode" label={t('qc.inspection.supplierCode')}>
            <Input maxLength={64} style={{ width: 160 }} />
          </Form.Item>
          <Form.Item name="inspector" label={t('qc.inspection.inspector')}>
            <Input maxLength={64} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item
            name="inspectDate"
            label={t('qc.inspection.inspectDate')}
            rules={[{ required: true, message: t('qc.inspection.inspectDateRequired') }]}
          >
            <DatePicker format="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item name="toolNo" label={t('qc.tool.toolLabel')}>
            <Select
              allowClear
              placeholder={t('qc.tool.selectTool')}
              style={{ width: 200 }}
              options={tools.map((tool) => ({
                value: tool.toolNo,
                label: `${tool.toolNo} ${tool.name}`,
              }))}
            />
          </Form.Item>
        </Space>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
        <Form.List name="items">
          {(fields, { add, remove }) => (
            <Space direction="vertical" size="small" style={{ width: '100%' }}>
              {fields.map((field) => (
                <Space key={field.key} align="baseline" wrap>
                  <Form.Item
                    name={[field.name, 'itemName']}
                    label={field.name === 0 ? t('qc.inspection.itemName') : ''}
                    rules={[{ required: true, message: t('qc.inspection.itemNameRequired') }]}
                  >
                    <Input
                      placeholder={t('qc.inspection.itemNamePlaceholder')}
                      maxLength={64}
                      style={{ width: 220 }}
                    />
                  </Form.Item>
                  <Form.Item
                    name={[field.name, 'standardValue']}
                    label={field.name === 0 ? t('qc.inspection.standardValue') : ''}
                  >
                    <Input
                      placeholder={t('qc.inspection.standardValuePlaceholder')}
                      maxLength={64}
                      style={{ width: 220 }}
                    />
                  </Form.Item>
                  <Button type="link" size="small" onClick={() => remove(field.name)}>
                    {t('common.delete')}
                  </Button>
                </Space>
              ))}
              <Button type="dashed" block onClick={() => add({ itemName: '' })}>
                {t('qc.inspection.addItem')}
              </Button>
            </Space>
          )}
        </Form.List>
      </Form>
    </Modal>
  );
}

/** 检验项录入弹窗 */
function RecordModal({
  open,
  inspection,
  onCancel,
  onSaved,
}: {
  open: boolean;
  inspection: InspectionView | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [lines, setLines] = useState<InspectionRecordLine[]>([]);

  useEffect(() => {
    if (!open || !inspection) return;
    setLines(
      (inspection.items ?? []).map((item) => ({
        lineNo: item.lineNo,
        actualValue: item.actualValue,
        result: item.result ?? '',
        remark: item.remark,
      })),
    );
  }, [open, inspection]);

  const update = (lineNo: number, patch: Partial<InspectionRecordLine>) => {
    setLines((current) =>
      current.map((line) => (line.lineNo === lineNo ? { ...line, ...patch } : line)),
    );
  };

  const handleOk = async () => {
    if (!inspection) return;
    const filled = lines.filter((line) => line.result);
    if (filled.length !== lines.length) {
      message.warning(t('qc.inspection.recordIncomplete'));
      return;
    }
    await recordInspection(inspection.id, { lines: filled });
    message.success(t('qc.inspection.recordSaved'));
    onSaved();
  };

  const columns: TableProps<InspectionRecordLine>['columns'] = [
    { title: t('qc.common.lineNo'), dataIndex: 'lineNo', key: 'lineNo', width: 70 },
    {
      title: t('qc.inspection.itemName'),
      key: 'itemName',
      render: (_, record) =>
        (inspection?.items ?? []).find((item) => item.lineNo === record.lineNo)?.itemName ?? '-',
    },
    {
      title: t('qc.inspection.standardValue'),
      key: 'standardValue',
      render: (_, record) =>
        (inspection?.items ?? []).find((item) => item.lineNo === record.lineNo)?.standardValue ??
        '-',
    },
    {
      title: t('qc.inspection.actualValue'),
      key: 'actualValue',
      width: 200,
      render: (_, record) => (
        <Input
          value={record.actualValue}
          maxLength={64}
          onChange={(event) => update(record.lineNo, { actualValue: event.target.value })}
        />
      ),
    },
    {
      title: t('qc.inspection.result'),
      key: 'result',
      width: 150,
      render: (_, record) => (
        <Select
          value={record.result || undefined}
          placeholder={t('qc.inspection.resultPlaceholder')}
          style={{ width: 120 }}
          options={Object.entries(QC_RESULT_LABEL).map(([value, key]) => ({
            value,
            label: t(key),
          }))}
          onChange={(value) => update(record.lineNo, { result: value })}
        />
      ),
    },
    {
      title: t('common.remark'),
      key: 'remark',
      width: 180,
      render: (_, record) => (
        <Input
          value={record.remark}
          maxLength={255}
          onChange={(event) => update(record.lineNo, { remark: event.target.value })}
        />
      ),
    },
  ];

  return (
    <Modal
      open={open}
      title={
        inspection
          ? t('qc.inspection.recordTitleNo', { no: inspection.orderNo })
          : t('qc.inspection.recordTitle')
      }
      width={900}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Table<InspectionRecordLine>
        rowKey="lineNo"
        size="small"
        pagination={false}
        columns={columns}
        dataSource={lines}
      />
    </Modal>
  );
}

/** 不合格品登记弹窗 */
function NcrCreateModal({
  open,
  onCancel,
  onSaved,
}: {
  open: boolean;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<NcrFormValues>();

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ sourceType: 'MANUAL' });
  }, [open, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await createNcr({
      sourceType: values.sourceType,
      sourceNo: values.sourceNo,
      itemName: values.itemName,
      lotNo: values.lotNo,
      quantity: Number(values.quantity ?? 0),
      defectDesc: values.defectDesc,
      remark: values.remark,
    });
    message.success(t('qc.ncr.created'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={t('qc.ncr.createTitle')}
      width={640}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item name="sourceType" label={t('qc.common.sourceType')}>
            <Select
              style={{ width: 150 }}
              options={[
                { value: 'MANUAL', label: t(QC_SOURCE_LABEL.MANUAL) },
                { value: 'PURCHASE_RECEIPT', label: t(QC_SOURCE_LABEL.PURCHASE_RECEIPT) },
                { value: 'PRODUCTION_ORDER', label: t(QC_SOURCE_LABEL.PRODUCTION_ORDER) },
              ]}
            />
          </Form.Item>
          <Form.Item
            name="sourceNo"
            label={t('qc.common.sourceNo')}
            rules={[{ required: true, message: t('qc.common.sourceNoRequired') }]}
          >
            <Input maxLength={64} style={{ width: 200 }} />
          </Form.Item>
          <Form.Item
            name="itemName"
            label={t('qc.ncr.itemName')}
            rules={[{ required: true, message: t('qc.ncr.itemNameRequired') }]}
          >
            <Input maxLength={128} style={{ width: 220 }} />
          </Form.Item>
          <Form.Item name="lotNo" label={t('qc.common.lotNo')}>
            <Input maxLength={64} style={{ width: 160 }} />
          </Form.Item>
          <Form.Item name="quantity" label={t('qc.ncr.ncrQuantity')}>
            <InputNumber min={0} precision={4} style={{ width: 140 }} />
          </Form.Item>
        </Space>
        <Form.Item
          name="defectDesc"
          label={t('qc.ncr.defectDesc')}
          rules={[{ required: true, message: t('qc.ncr.defectDescRequired') }]}
        >
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 不合格品处置弹窗 */
function DisposeModal({
  open,
  ncr,
  onCancel,
  onSaved,
}: {
  open: boolean;
  ncr: NcrView | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<DisposeFormValues>();

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ disposition: 'REWORK', disposeDate: dayjs(), costAmount: 0 });
  }, [open, form]);

  const handleOk = async () => {
    if (!ncr) return;
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await disposeNcr(ncr.id, {
      disposition: values.disposition,
      disposeDate: values.disposeDate.format('YYYY-MM-DD'),
      costAmount: Number(values.costAmount ?? 0),
      remark: values.remark,
      rootCause: values.rootCause,
      responsibility: values.responsibility,
      correctiveAction: values.correctiveAction,
      preventiveAction: values.preventiveAction,
    });
    message.success(t('qc.ncr.disposed'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={ncr ? t('qc.ncr.disposeTitleNo', { no: ncr.ncrNo }) : t('qc.ncr.disposeTitle')}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="disposition"
          label={t('qc.ncr.disposition')}
          rules={[{ required: true, message: t('qc.ncr.dispositionRequired') }]}
        >
          <Select
            options={Object.entries(DISPOSITION_LABEL).map(([value, key]) => ({
              value,
              label: t(key),
            }))}
          />
        </Form.Item>
        <Form.Item
          name="disposeDate"
          label={t('qc.ncr.disposeDate')}
          rules={[{ required: true, message: t('qc.ncr.disposeDateRequired') }]}
        >
          <DatePicker format="YYYY-MM-DD" />
        </Form.Item>
        <Form.Item name="costAmount" label={t('qc.ncr.costAmount')}>
          <InputNumber min={0} precision={2} style={{ width: 180 }} />
        </Form.Item>
        <Form.Item
          name="rootCause"
          label={t('qc.ncr.rootCause')}
          rules={[{ required: true, message: t('qc.ncr.rootCauseRequired') }]}
        >
          <Input.TextArea rows={2} maxLength={500} />
        </Form.Item>
        <Form.Item name="responsibility" label={t('qc.ncr.responsibility')}>
          <Input maxLength={128} />
        </Form.Item>
        <Form.Item
          name="correctiveAction"
          label={t('qc.ncr.correctiveAction')}
          rules={[{ required: true, message: t('qc.ncr.correctiveActionRequired') }]}
        >
          <Input.TextArea rows={2} maxLength={500} />
        </Form.Item>
        <Form.Item name="preventiveAction" label={t('qc.ncr.preventiveAction')}>
          <Input.TextArea rows={2} maxLength={500} />
        </Form.Item>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 不合格品关闭弹窗 */
function CloseModal({
  open,
  ncr,
  onCancel,
  onSaved,
}: {
  open: boolean;
  ncr: NcrView | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<CloseFormValues>();

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ closeDate: dayjs() });
  }, [open, form]);

  const handleOk = async () => {
    if (!ncr) return;
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await closeNcr(ncr.id, {
      closeDate: values.closeDate.format('YYYY-MM-DD'),
      remark: values.remark,
    });
    message.success(t('qc.ncr.closed'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={ncr ? t('qc.ncr.closeTitleNo', { no: ncr.ncrNo }) : t('qc.ncr.closeTitle')}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="closeDate"
          label={t('qc.ncr.closeDate')}
          rules={[{ required: true, message: t('qc.ncr.closeDateRequired') }]}
        >
          <DatePicker format="YYYY-MM-DD" />
        </Form.Item>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 检验单页签 */
function InspectionTab({ notify }: { notify: () => void }) {
  const { t } = useI18n();
  const [data, setData] = useState<InspectionView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<InspectionView | null>(null);
  const [recording, setRecording] = useState<InspectionView | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageInspections({ size: 50, keyword, status });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, status]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const refreshDetail = async (id: number) => {
    setDetail(await getInspection(id));
  };

  const handleJudge = async (record: InspectionView) => {
    const judged = await judgeInspection(record.id);
    message.success(
      judged.status === 'PASSED' ? t('qc.inspection.judgePassed') : t('qc.inspection.judgeFailed'),
    );
    setVersion((value) => value + 1);
    if (detail?.id === record.id) {
      await refreshDetail(record.id);
    }
    notify();
  };

  const columns: TableProps<InspectionView>['columns'] = [
    { title: t('qc.inspection.orderNo'), dataIndex: 'orderNo', key: 'orderNo', width: 170 },
    {
      title: t('qc.inspection.inspectionType'),
      dataIndex: 'inspectionType',
      key: 'inspectionType',
      width: 110,
      render: (value) => (
        <Tag color="blue">{labelFor(INSPECTION_TYPE_LABEL, String(value), t)}</Tag>
      ),
    },
    { title: t('qc.common.sourceDoc'), dataIndex: 'sourceNo', key: 'sourceNo' },
    { title: t('qc.common.item'), dataIndex: 'itemCode', key: 'itemCode', width: 160 },
    { title: t('qc.common.lotNo'), dataIndex: 'lotNo', key: 'lotNo', width: 130 },
    {
      title: t('qc.inspection.quantity'),
      dataIndex: 'quantity',
      key: 'quantity',
      width: 110,
      render: quantity,
    },
    {
      title: t('qc.inspection.samplingPlan'),
      key: 'sampling',
      width: 150,
      render: (_, record) =>
        record.sampleSize == null
          ? '-'
          : `${record.sampleSize} / ${record.acceptNumber ?? '-'} / ${record.rejectNumber ?? '-'}`,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value) => (
        <Tag color={qcStatusColor(String(value))}>
          {labelFor(INSPECTION_STATUS_LABEL, String(value), t)}
        </Tag>
      ),
    },
    { title: t('qc.inspection.inspector'), dataIndex: 'inspector', key: 'inspector', width: 100 },
    {
      title: t('qc.inspection.inspectDate'),
      dataIndex: 'inspectDate',
      key: 'inspectDate',
      width: 120,
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 190,
      render: (_, record) => (
        <Space size="small">
          <Button type="link" size="small" onClick={() => void refreshDetail(record.id)}>
            {t('common.view')}
          </Button>
          {['DRAFT', 'INSPECTING'].includes(record.status) &&
          hasPermission('sys:erp:qc:inspection:record') ? (
            <Button type="link" size="small" onClick={() => setRecording(record)}>
              {t('qc.inspection.recordAction')}
            </Button>
          ) : null}
          {['DRAFT', 'INSPECTING'].includes(record.status) &&
          hasPermission('sys:erp:qc:inspection:judge') ? (
            <Popconfirm
              title={t('qc.inspection.judgeConfirm')}
              onConfirm={() => void handleJudge(record)}
            >
              <Button type="link" size="small">
                {t('qc.inspection.judgeAction')}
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
          placeholder={t('qc.inspection.searchPlaceholder')}
          style={{ width: 260 }}
          onSearch={(value) => setKeyword(value)}
        />
        <Button onClick={() => setStatus(undefined)} type={status ? 'default' : 'primary'}>
          {t('common.all')}
        </Button>
        {['DRAFT', 'INSPECTING', 'PASSED', 'FAILED'].map((value) => (
          <Button
            key={value}
            onClick={() => setStatus(value)}
            type={status === value ? 'primary' : 'default'}
          >
            {t(INSPECTION_STATUS_LABEL[value])}
          </Button>
        ))}
        {hasPermission('sys:erp:qc:inspection:add') ? (
          <Button type="primary" onClick={() => setCreateOpen(true)}>
            {t('qc.inspection.createAction')}
          </Button>
        ) : null}
      </Space>
      <Table<InspectionView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
      />
      <InspectionCreateModal
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onSaved={() => {
          setCreateOpen(false);
          setVersion((value) => value + 1);
          notify();
        }}
      />
      <RecordModal
        open={recording !== null}
        inspection={recording}
        onCancel={() => setRecording(null)}
        onSaved={() => {
          const id = recording?.id;
          setRecording(null);
          setVersion((value) => value + 1);
          if (id) {
            void refreshDetail(id);
          }
        }}
      />
      <Modal
        open={detail !== null}
        title={
          detail
            ? t('qc.inspection.detailTitleNo', { no: detail.orderNo })
            : t('qc.inspection.detailTitle')
        }
        footer={null}
        width={1000}
        onCancel={() => setDetail(null)}
        destroyOnHidden
      >
        {detail ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Descriptions size="small" column={3} bordered>
              <Descriptions.Item label={t('qc.inspection.inspectionType')}>
                {labelFor(INSPECTION_TYPE_LABEL, detail.inspectionType, t)}
              </Descriptions.Item>
              <Descriptions.Item label={t('qc.common.source')}>
                {labelFor(QC_SOURCE_LABEL, detail.sourceType, t)}
                {` / ${detail.sourceNo}`}
              </Descriptions.Item>
              <Descriptions.Item label={t('common.status')}>
                <Tag color={qcStatusColor(detail.status)}>
                  {labelFor(INSPECTION_STATUS_LABEL, detail.status, t)}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label={t('qc.common.item')}>
                {detail.itemCode}
                {detail.itemName ? ` ${detail.itemName}` : ''}
              </Descriptions.Item>
              <Descriptions.Item label={t('qc.common.lotNo')}>
                {detail.lotNo ?? '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('qc.inspection.quantityRange')}>
                {quantity(detail.quantity)} / {quantity(detail.inspectedQuantity)}
              </Descriptions.Item>
              <Descriptions.Item label={t('qc.inspection.samplingPlan')}>
                {detail.sampleSize == null
                  ? '-'
                  : `AQL ${detail.aqlLevel} / n=${detail.sampleSize} / Ac=${detail.acceptNumber} / Re=${detail.rejectNumber}`}
              </Descriptions.Item>
              <Descriptions.Item label={t('qc.tool.toolLabel')}>
                {detail.toolNo ?? '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('qc.inspection.inspector')}>
                {detail.inspector ?? '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('qc.inspection.inspectDate')}>
                {detail.inspectDate}
              </Descriptions.Item>
              <Descriptions.Item label={t('qc.inspection.ncrRef')}>
                {detail.ncrId ?? '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('common.remark')} span={2}>
                {detail.remark ?? '-'}
              </Descriptions.Item>
            </Descriptions>
            <Table
              rowKey="lineNo"
              size="small"
              title={() => t('qc.inspection.itemName')}
              pagination={false}
              dataSource={detail.items ?? []}
              columns={[
                { title: t('qc.common.lineNo'), dataIndex: 'lineNo', width: 70 },
                { title: t('qc.inspection.itemName'), dataIndex: 'itemName' },
                { title: t('qc.inspection.standardValue'), dataIndex: 'standardValue' },
                { title: t('qc.inspection.actualValue'), dataIndex: 'actualValue' },
                {
                  title: t('qc.inspection.result'),
                  dataIndex: 'result',
                  width: 100,
                  render: (value: string | undefined) =>
                    value ? (
                      <Tag color={value === 'PASS' ? 'green' : 'red'}>
                        {labelFor(QC_RESULT_LABEL, value, t)}
                      </Tag>
                    ) : (
                      t('qc.inspection.pendingResult')
                    ),
                },
                { title: t('common.remark'), dataIndex: 'remark' },
              ]}
            />
          </Space>
        ) : null}
      </Modal>
    </Space>
  );
}

/** 不合格品关闭审批弹窗 */
function NcrApprovalModal({
  open,
  ncr,
  mode,
  onCancel,
  onSaved,
}: {
  open: boolean;
  ncr: NcrView | null;
  mode: 'request' | 'approve' | 'reject';
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<{ operator?: string; remark?: string }>();

  useEffect(() => {
    if (open) {
      form.resetFields();
    }
  }, [open, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values || !ncr) return;
    if (mode === 'request') {
      await requestNcrClose(ncr.id, { requestBy: values.operator, remark: values.remark });
    } else if (mode === 'approve') {
      await approveNcrClose(ncr.id, { approver: values.operator, remark: values.remark });
    } else {
      await rejectNcrClose(ncr.id, { approver: values.operator, remark: values.remark });
    }
    message.success(t('qc.ncr.approvalSaved'));
    onSaved();
  };

  const title =
    mode === 'request'
      ? t('qc.ncr.requestCloseTitle')
      : mode === 'approve'
        ? t('qc.ncr.approveCloseTitle')
        : t('qc.ncr.rejectCloseTitle');

  return (
    <Modal
      open={open}
      title={title}
      width={520}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="operator"
          label={mode === 'request' ? t('qc.ncr.requestBy') : t('qc.ncr.approver')}
        >
          <Input maxLength={64} />
        </Form.Item>
        <Form.Item name="remark" label={t('qc.ncr.approvalRemark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 不合格品页签 */
function NcrTab({ ticket }: { ticket: number }) {
  const { t } = useI18n();
  const [data, setData] = useState<NcrView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [disposing, setDisposing] = useState<NcrView | null>(null);
  const [closing, setClosing] = useState<NcrView | null>(null);
  const [approval, setApproval] = useState<{
    ncr: NcrView;
    mode: 'request' | 'approve' | 'reject';
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageNcr({ size: 50, keyword, status });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, status]);

  useEffect(() => {
    void load();
  }, [load, version, ticket]);

  const columns: TableProps<NcrView>['columns'] = [
    { title: t('qc.ncr.no'), dataIndex: 'ncrNo', key: 'ncrNo', width: 170 },
    {
      title: t('qc.common.source'),
      dataIndex: 'sourceType',
      key: 'sourceType',
      width: 120,
      render: (value) => labelFor(QC_SOURCE_LABEL, String(value), t),
    },
    { title: t('qc.common.sourceDoc'), dataIndex: 'sourceNo', key: 'sourceNo' },
    { title: t('qc.common.item'), dataIndex: 'itemName', key: 'itemName' },
    { title: t('qc.common.lotNo'), dataIndex: 'lotNo', key: 'lotNo', width: 130 },
    {
      title: t('qc.ncr.quantity'),
      dataIndex: 'quantity',
      key: 'quantity',
      width: 100,
      render: quantity,
    },
    { title: t('qc.ncr.defectDesc'), dataIndex: 'defectDesc', key: 'defectDesc' },
    {
      title: t('qc.ncr.rootCause'),
      dataIndex: 'rootCause',
      key: 'rootCause',
      ellipsis: true,
    },
    {
      title: t('qc.ncr.responsibility'),
      dataIndex: 'responsibility',
      key: 'responsibility',
      width: 140,
    },
    {
      title: t('qc.ncr.disposition'),
      dataIndex: 'disposition',
      key: 'disposition',
      width: 110,
      render: (value) => labelFor(DISPOSITION_LABEL, value, t),
    },
    {
      title: t('qc.cost.title'),
      dataIndex: 'costAmount',
      key: 'costAmount',
      width: 110,
      render: money,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value) => (
        <Tag color={qcStatusColor(String(value))}>
          {labelFor(NCR_STATUS_LABEL, String(value), t)}
        </Tag>
      ),
    },
    {
      title: t('qc.ncr.approvalStatus'),
      dataIndex: 'closeApprovalStatus',
      key: 'closeApprovalStatus',
      width: 120,
      render: (value) =>
        value && value !== 'NONE' ? labelFor(NCR_APPROVAL_LABEL, String(value), t) : '-',
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 150,
      render: (_, record) => (
        <Space size="small">
          {record.status === 'OPEN' && hasPermission('sys:erp:qc:ncr:dispose') ? (
            <Button type="link" size="small" onClick={() => setDisposing(record)}>
              {t('qc.ncr.disposeAction')}
            </Button>
          ) : null}
          {record.status === 'DISPOSED' && hasPermission('sys:erp:qc:ncr:close') ? (
            <Button
              type="link"
              size="small"
              onClick={() => setApproval({ ncr: record, mode: 'request' })}
            >
              {t('qc.ncr.requestCloseAction')}
            </Button>
          ) : null}
          {record.status === 'CLOSE_PENDING' && hasPermission('sys:erp:qc:ncr:dispose') ? (
            <>
              <Button
                type="link"
                size="small"
                onClick={() => setApproval({ ncr: record, mode: 'approve' })}
              >
                {t('qc.ncr.approveAction')}
              </Button>
              <Button
                type="link"
                size="small"
                danger
                onClick={() => setApproval({ ncr: record, mode: 'reject' })}
              >
                {t('qc.ncr.rejectAction')}
              </Button>
            </>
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
          placeholder={t('qc.ncr.searchPlaceholder')}
          style={{ width: 280 }}
          onSearch={(value) => setKeyword(value)}
        />
        <Button onClick={() => setStatus(undefined)} type={status ? 'default' : 'primary'}>
          {t('common.all')}
        </Button>
        {['OPEN', 'DISPOSED', 'CLOSE_PENDING', 'CLOSED'].map((value) => (
          <Button
            key={value}
            onClick={() => setStatus(value)}
            type={status === value ? 'primary' : 'default'}
          >
            {t(NCR_STATUS_LABEL[value])}
          </Button>
        ))}
        {hasPermission('sys:erp:qc:ncr:dispose') ? (
          <Button type="primary" onClick={() => setCreateOpen(true)}>
            {t('qc.ncr.createAction')}
          </Button>
        ) : null}
      </Space>
      <Table<NcrView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
      />
      <NcrCreateModal
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onSaved={() => {
          setCreateOpen(false);
          setVersion((value) => value + 1);
        }}
      />
      <DisposeModal
        open={disposing !== null}
        ncr={disposing}
        onCancel={() => setDisposing(null)}
        onSaved={() => {
          setDisposing(null);
          setVersion((value) => value + 1);
        }}
      />
      <CloseModal
        open={closing !== null}
        ncr={closing}
        onCancel={() => setClosing(null)}
        onSaved={() => {
          setClosing(null);
          setVersion((value) => value + 1);
        }}
      />
      <NcrApprovalModal
        open={approval !== null}
        ncr={approval?.ncr ?? null}
        mode={approval?.mode ?? 'request'}
        onCancel={() => setApproval(null)}
        onSaved={() => {
          setApproval(null);
          setVersion((value) => value + 1);
        }}
      />
    </Space>
  );
}

/** 质量成本页签 */
function CostTab({ ticket }: { ticket: number }) {
  const { t } = useI18n();
  const [data, setData] = useState<QualityCostView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [costType, setCostType] = useState<string | undefined>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageQualityCost({ size: 50, keyword, costType });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, costType]);

  useEffect(() => {
    void load();
  }, [load, ticket]);

  const columns: TableProps<QualityCostView>['columns'] = [
    { title: t('qc.cost.no'), dataIndex: 'costNo', key: 'costNo', width: 170 },
    {
      title: t('qc.common.sourceType'),
      dataIndex: 'sourceType',
      key: 'sourceType',
      width: 130,
      render: (value) => labelFor(QC_SOURCE_LABEL, value, t),
    },
    { title: t('qc.common.sourceDoc'), dataIndex: 'sourceNo', key: 'sourceNo' },
    {
      title: t('qc.cost.type'),
      dataIndex: 'costType',
      key: 'costType',
      width: 120,
      render: (value) => <Tag color="orange">{labelFor(COST_TYPE_LABEL, String(value), t)}</Tag>,
    },
    {
      title: t('common.amount'),
      dataIndex: 'amount',
      key: 'amount',
      width: 130,
      render: money,
    },
    { title: t('qc.cost.date'), dataIndex: 'costDate', key: 'costDate', width: 120 },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('qc.cost.searchPlaceholder')}
          style={{ width: 260 }}
          onSearch={(value) => setKeyword(value)}
        />
        <Select
          allowClear
          placeholder={t('qc.cost.type')}
          style={{ width: 160 }}
          value={costType}
          onChange={(value) => setCostType(value)}
          options={Object.entries(COST_TYPE_LABEL).map(([value, key]) => ({
            value,
            label: t(key),
          }))}
        />
      </Space>
      <Table<QualityCostView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
      />
    </Space>
  );
}

/** 供应商质量绩效页签 */
function SupplierQualityTab({ ticket }: { ticket: number }) {
  const { t } = useI18n();
  const [data, setData] = useState<SupplierQualityView[]>([]);
  const [loading, setLoading] = useState(false);
  const [range, setRange] = useState<[Dayjs, Dayjs] | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(
        await listSupplierQuality(range?.[0].format('YYYY-MM-DD'), range?.[1].format('YYYY-MM-DD')),
      );
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    void load();
  }, [load, ticket]);

  const columns: TableProps<SupplierQualityView>['columns'] = [
    { title: t('qc.supplierQuality.supplier'), dataIndex: 'supplierCode', key: 'supplierCode' },
    {
      title: t('qc.supplierQuality.total'),
      dataIndex: 'totalInspections',
      key: 'totalInspections',
    },
    {
      title: t('qc.supplierQuality.passed'),
      dataIndex: 'passedInspections',
      key: 'passedInspections',
    },
    {
      title: t('qc.supplierQuality.failed'),
      dataIndex: 'failedInspections',
      key: 'failedInspections',
    },
    {
      title: t('qc.supplierQuality.passRate'),
      dataIndex: 'passRate',
      key: 'passRate',
      render: (value) => {
        const rate = Number(value);
        const color = rate < 90 ? 'red' : rate < 98 ? 'orange' : 'green';
        return <Tag color={color}>{`${rate.toFixed(2)}%`}</Tag>;
      },
    },
    {
      title: t('qc.supplierQuality.totalQuantity'),
      dataIndex: 'totalQuantity',
      key: 'totalQuantity',
      render: quantity,
    },
    {
      title: t('qc.supplierQuality.failedQuantity'),
      dataIndex: 'failedQuantity',
      key: 'failedQuantity',
      render: quantity,
    },
    {
      title: t('qc.supplierQuality.lastInspectDate'),
      dataIndex: 'lastInspectDate',
      key: 'lastInspectDate',
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <DatePicker.RangePicker
          placeholder={[
            t('qc.supplierQuality.rangePlaceholder'),
            t('qc.supplierQuality.rangePlaceholder'),
          ]}
          value={range}
          onChange={(dates) => setRange((dates as [Dayjs, Dayjs] | null) ?? null)}
        />
      </Space>
      <Table<SupplierQualityView>
        rowKey="supplierCode"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
      />
    </Space>
  );
}

/** 拆分实测值文本（逗号/空格/换行分隔） */
function splitSpcValues(text: string): number[] {
  return text
    .split(/[\s,，、;；]+/)
    .filter((token) => token.length > 0)
    .map((token) => Number(token))
    .filter((value) => Number.isFinite(value));
}

/** 统计量展示：空值显示 -，最多 4 位小数 */
function statText(value: number | null | undefined): string {
  return value == null ? '-' : Number(value).toFixed(4);
}

/** 能力指数展示：空值显示 -，两位小数 */
function indexText(value: number | null | undefined): string {
  return value == null ? '-' : Number(value).toFixed(2);
}

/** SPC 过程能力等级颜色 */
function spcGradeColor(grade: string): string {
  if (grade === 'EXCELLENT') return 'green';
  if (grade === 'ADEQUATE') return 'blue';
  if (grade === 'MARGINAL') return 'orange';
  if (grade === 'INADEQUATE') return 'red';
  return 'default';
}

/** SPC 样本批量录入弹窗 */
function SpcCreateModal({
  open,
  onCancel,
  onSaved,
}: {
  open: boolean;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<SpcFormValues>();
  const [items, setItems] = useState<ErpItem[]>([]);

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ measureDate: dayjs() });
    void listErpItems().then(setItems);
  }, [open, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await recordSpcSamples({
      itemCode: values.itemCode,
      itemName: items.find((item) => item.code === values.itemCode)?.name,
      characteristic: values.characteristic,
      equipmentNo: values.equipmentNo,
      usl: values.usl ?? undefined,
      lsl: values.lsl ?? undefined,
      targetValue: values.targetValue ?? undefined,
      measureDate: values.measureDate.format('YYYY-MM-DD'),
      operator: values.operator,
      values: splitSpcValues(values.valuesText),
    });
    message.success(t('qc.spc.recorded'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={t('qc.spc.recordTitle')}
      width={720}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item
            name="itemCode"
            label={t('qc.spc.item')}
            rules={[{ required: true, message: t('qc.inspection.itemRequired') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder={t('qc.inspection.itemPlaceholder')}
              style={{ width: 220 }}
              options={items.map((item) => ({
                value: item.code,
                label: `${item.code} ${item.name}`,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="characteristic"
            label={t('qc.spc.characteristic')}
            rules={[{ required: true, message: t('qc.spc.characteristicRequired') }]}
          >
            <Input maxLength={128} style={{ width: 180 }} />
          </Form.Item>
          <Form.Item name="equipmentNo" label={t('qc.spc.equipment')}>
            <Input maxLength={64} style={{ width: 160 }} />
          </Form.Item>
          <Form.Item
            name="measureDate"
            label={t('qc.spc.measureDate')}
            rules={[{ required: true, message: t('qc.spc.measureDateRequired') }]}
          >
            <DatePicker format="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item name="operator" label={t('qc.spc.operator')}>
            <Input maxLength={64} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item name="targetValue" label={t('qc.spc.targetValue')}>
            <InputNumber precision={6} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item name="usl" label={t('qc.spc.usl')}>
            <InputNumber precision={6} style={{ width: 150 }} />
          </Form.Item>
          <Form.Item name="lsl" label={t('qc.spc.lsl')}>
            <InputNumber precision={6} style={{ width: 150 }} />
          </Form.Item>
        </Space>
        <Form.Item
          name="valuesText"
          label={t('qc.spc.values')}
          rules={[
            {
              validator: (_, value) => {
                const tokens = String(value ?? '')
                  .split(/[\s,，、;；]+/)
                  .filter((token) => token.length > 0);
                if (tokens.length === 0) {
                  return Promise.reject(new Error(t('qc.spc.valuesRequired')));
                }
                if (tokens.some((token) => !Number.isFinite(Number(token)))) {
                  return Promise.reject(new Error(t('qc.spc.valuesInvalid')));
                }
                return Promise.resolve();
              },
            },
          ]}
        >
          <Input.TextArea rows={3} placeholder={t('qc.spc.valuesPlaceholder')} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** SPC 过程能力页签 */
function SpcTab({ ticket }: { ticket: number }) {
  const { t } = useI18n();
  const [capabilities, setCapabilities] = useState<SpcCapabilityView[]>([]);
  const [samples, setSamples] = useState<SpcSampleView[]>([]);
  const [loading, setLoading] = useState(false);
  const [range, setRange] = useState<[Dayjs, Dayjs] | null>(null);
  const [keyword, setKeyword] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [version, setVersion] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [capabilityRows, samplePage] = await Promise.all([
        spcCapability({
          fromDate: range?.[0].format('YYYY-MM-DD'),
          toDate: range?.[1].format('YYYY-MM-DD'),
        }),
        pageSpcSamples({ size: 50, keyword }),
      ]);
      setCapabilities(capabilityRows);
      setSamples(samplePage.records);
    } finally {
      setLoading(false);
    }
  }, [range, keyword]);

  useEffect(() => {
    void load();
  }, [load, ticket, version]);

  const capabilityColumns: TableProps<SpcCapabilityView>['columns'] = [
    {
      title: t('qc.spc.item'),
      key: 'itemCode',
      render: (_, record) =>
        record.itemName ? `${record.itemCode} ${record.itemName}` : record.itemCode,
    },
    { title: t('qc.spc.characteristic'), dataIndex: 'characteristic', key: 'characteristic' },
    { title: t('qc.spc.equipment'), dataIndex: 'equipmentNo', key: 'equipmentNo' },
    { title: t('qc.spc.sampleCount'), dataIndex: 'sampleCount', key: 'sampleCount', width: 90 },
    {
      title: t('qc.spc.specRange'),
      key: 'specRange',
      width: 150,
      render: (_, record) =>
        record.usl == null && record.lsl == null
          ? '-'
          : `[${record.lsl ?? '-'}, ${record.usl ?? '-'}]`,
    },
    {
      title: t('qc.spc.mean'),
      dataIndex: 'mean',
      key: 'mean',
      render: (value) => statText(value),
    },
    {
      title: t('qc.spc.stdDev'),
      dataIndex: 'stdDev',
      key: 'stdDev',
      render: (value) => statText(value),
    },
    { title: t('qc.spc.cp'), dataIndex: 'cp', key: 'cp', render: (value) => indexText(value) },
    { title: t('qc.spc.cpk'), dataIndex: 'cpk', key: 'cpk', render: (value) => indexText(value) },
    {
      title: t('qc.spc.grade'),
      dataIndex: 'grade',
      key: 'grade',
      width: 110,
      render: (value) => (
        <Tag color={spcGradeColor(String(value))}>
          {labelFor(SPC_GRADE_LABEL, String(value), t)}
        </Tag>
      ),
    },
  ];

  const sampleColumns: TableProps<SpcSampleView>['columns'] = [
    { title: t('qc.spc.sampleNo'), dataIndex: 'sampleNo', key: 'sampleNo', width: 70 },
    { title: t('qc.spc.measureDate'), dataIndex: 'measureDate', key: 'measureDate', width: 120 },
    { title: t('qc.spc.item'), dataIndex: 'itemCode', key: 'itemCode', width: 160 },
    { title: t('qc.spc.characteristic'), dataIndex: 'characteristic', key: 'characteristic' },
    {
      title: t('qc.spc.measuredValue'),
      dataIndex: 'measuredValue',
      key: 'measuredValue',
      render: quantity,
    },
    { title: t('qc.spc.operator'), dataIndex: 'operator', key: 'operator', width: 110 },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <DatePicker.RangePicker
          placeholder={[t('qc.spc.rangePlaceholder'), t('qc.spc.rangePlaceholder')]}
          value={range}
          onChange={(dates) => setRange((dates as [Dayjs, Dayjs] | null) ?? null)}
        />
        {hasPermission('sys:erp:qc:inspection:add') ? (
          <Button type="primary" onClick={() => setCreateOpen(true)}>
            {t('qc.spc.recordAction')}
          </Button>
        ) : null}
      </Space>
      <Table<SpcCapabilityView>
        rowKey={(record) =>
          `${record.itemCode}|${record.characteristic}|${record.equipmentNo ?? ''}`
        }
        loading={loading}
        title={() => t('qc.spc.capabilityTitle')}
        columns={capabilityColumns}
        dataSource={capabilities}
        pagination={false}
        locale={{ emptyText: t('qc.spc.empty') }}
      />
      <Input.Search
        allowClear
        placeholder={t('qc.spc.searchPlaceholder')}
        style={{ width: 280 }}
        onSearch={(value) => setKeyword(value)}
      />
      <Table<SpcSampleView>
        rowKey="id"
        loading={loading}
        title={() => t('qc.spc.sampleTitle')}
        columns={sampleColumns}
        dataSource={samples}
        pagination={false}
        locale={{ emptyText: t('qc.spc.empty') }}
      />
      <SpcCreateModal
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onSaved={() => {
          setCreateOpen(false);
          setVersion((value) => value + 1);
        }}
      />
    </Space>
  );
}

/** FMEA 风险等级颜色 */
function fmeaRiskColor(riskLevel: string): string {
  if (riskLevel === 'HIGH') return 'red';
  if (riskLevel === 'MEDIUM') return 'orange';
  return 'green';
}

/** FMEA 状态颜色 */
function fmeaStatusColor(status: string): string {
  if (status === 'CLOSED') return 'green';
  if (status === 'IN_PROGRESS') return 'blue';
  return 'orange';
}

/** FMEA 条目新增/编辑弹窗 */
function FmeaModal({
  open,
  fmea,
  items,
  onCancel,
  onSaved,
}: {
  open: boolean;
  fmea: FmeaView | null;
  items: ErpItem[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<FmeaFormValues>();

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    if (fmea) {
      form.setFieldsValue({
        itemCode: fmea.itemCode,
        processName: fmea.processName,
        failureMode: fmea.failureMode,
        failureEffect: fmea.failureEffect,
        failureCause: fmea.failureCause,
        severity: fmea.severity,
        occurrence: fmea.occurrence,
        detection: fmea.detection,
        actionPlan: fmea.actionPlan,
        responsible: fmea.responsible,
        targetDate: fmea.targetDate ? dayjs(fmea.targetDate) : undefined,
        status: fmea.status,
        remark: fmea.remark,
      });
    } else {
      form.setFieldsValue({ severity: 5, occurrence: 5, detection: 5 });
    }
  }, [open, fmea, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    const payload = {
      itemCode: values.itemCode,
      itemName: items.find((item) => item.code === values.itemCode)?.name,
      processName: values.processName,
      failureMode: values.failureMode,
      failureEffect: values.failureEffect,
      failureCause: values.failureCause,
      severity: values.severity,
      occurrence: values.occurrence,
      detection: values.detection,
      actionPlan: values.actionPlan,
      responsible: values.responsible,
      targetDate: values.targetDate?.format('YYYY-MM-DD'),
      status: values.status,
      remark: values.remark,
    };
    if (fmea) {
      await updateFmea(fmea.id, payload);
    } else {
      await createFmea(payload);
    }
    message.success(t('qc.fmea.saved'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={fmea ? t('qc.fmea.editTitle') : t('qc.fmea.createTitle')}
      width={760}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item
            name="itemCode"
            label={t('qc.common.item')}
            rules={[{ required: true, message: t('qc.inspection.itemRequired') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder={t('qc.inspection.itemPlaceholder')}
              style={{ width: 220 }}
              options={items.map((item) => ({
                value: item.code,
                label: `${item.code} ${item.name}`,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="processName"
            label={t('qc.fmea.processName')}
            rules={[{ required: true, message: t('qc.fmea.processNameRequired') }]}
          >
            <Input maxLength={128} style={{ width: 180 }} />
          </Form.Item>
          <Form.Item name="responsible" label={t('qc.fmea.responsible')}>
            <Input maxLength={128} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item name="targetDate" label={t('qc.fmea.targetDate')}>
            <DatePicker format="YYYY-MM-DD" />
          </Form.Item>
          {fmea ? (
            <Form.Item name="status" label={t('common.status')}>
              <Select
                style={{ width: 140 }}
                options={['OPEN', 'IN_PROGRESS', 'CLOSED'].map((value) => ({
                  value,
                  label: t(FMEA_STATUS_LABEL[value]),
                }))}
              />
            </Form.Item>
          ) : null}
        </Space>
        <Form.Item
          name="failureMode"
          label={t('qc.fmea.failureMode')}
          rules={[{ required: true, message: t('qc.fmea.failureModeRequired') }]}
        >
          <Input maxLength={255} />
        </Form.Item>
        <Form.Item name="failureEffect" label={t('qc.fmea.failureEffect')}>
          <Input.TextArea rows={2} maxLength={500} />
        </Form.Item>
        <Form.Item name="failureCause" label={t('qc.fmea.failureCause')}>
          <Input.TextArea rows={2} maxLength={500} />
        </Form.Item>
        <Space size="middle">
          <Form.Item
            name="severity"
            label={t('qc.fmea.severity')}
            rules={[{ required: true, message: t('qc.fmea.scoreRequired') }]}
          >
            <InputNumber min={1} max={10} precision={0} style={{ width: 100 }} />
          </Form.Item>
          <Form.Item
            name="occurrence"
            label={t('qc.fmea.occurrence')}
            rules={[{ required: true, message: t('qc.fmea.scoreRequired') }]}
          >
            <InputNumber min={1} max={10} precision={0} style={{ width: 100 }} />
          </Form.Item>
          <Form.Item
            name="detection"
            label={t('qc.fmea.detection')}
            rules={[{ required: true, message: t('qc.fmea.scoreRequired') }]}
          >
            <InputNumber min={1} max={10} precision={0} style={{ width: 100 }} />
          </Form.Item>
        </Space>
        <Form.Item name="actionPlan" label={t('qc.fmea.actionPlan')}>
          <Input.TextArea rows={2} maxLength={500} />
        </Form.Item>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** FMEA 页签 */
function FmeaTab({ ticket }: { ticket: number }) {
  const { t } = useI18n();
  const [data, setData] = useState<FmeaView[]>([]);
  const [items, setItems] = useState<ErpItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  const [editing, setEditing] = useState<FmeaView | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    void listErpItems().then(setItems);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageFmeas({ size: 50, keyword, status });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, status]);

  useEffect(() => {
    void load();
  }, [load, version, ticket]);

  const columns: TableProps<FmeaView>['columns'] = [
    { title: t('qc.fmea.no'), dataIndex: 'fmeaNo', key: 'fmeaNo', width: 170 },
    {
      title: t('qc.common.item'),
      key: 'item',
      render: (_, record) =>
        record.itemName ? `${record.itemCode} ${record.itemName}` : record.itemCode,
    },
    { title: t('qc.fmea.processName'), dataIndex: 'processName', key: 'processName', width: 130 },
    {
      title: t('qc.fmea.failureMode'),
      dataIndex: 'failureMode',
      key: 'failureMode',
      ellipsis: true,
    },
    { title: t('qc.fmea.severityShort'), dataIndex: 'severity', key: 'severity', width: 60 },
    { title: t('qc.fmea.occurrenceShort'), dataIndex: 'occurrence', key: 'occurrence', width: 60 },
    { title: t('qc.fmea.detectionShort'), dataIndex: 'detection', key: 'detection', width: 60 },
    {
      title: t('qc.fmea.rpn'),
      dataIndex: 'rpn',
      key: 'rpn',
      width: 100,
      render: (value, record) => <Tag color={fmeaRiskColor(record.riskLevel)}>{String(value)}</Tag>,
    },
    {
      title: t('qc.fmea.riskLevel'),
      dataIndex: 'riskLevel',
      key: 'riskLevel',
      width: 100,
      render: (value) => labelFor(FMEA_RISK_LABEL, String(value), t),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (value) => (
        <Tag color={fmeaStatusColor(String(value))}>
          {labelFor(FMEA_STATUS_LABEL, String(value), t)}
        </Tag>
      ),
    },
    {
      title: t('qc.fmea.actionPlan'),
      dataIndex: 'actionPlan',
      key: 'actionPlan',
      ellipsis: true,
    },
    { title: t('qc.fmea.responsible'), dataIndex: 'responsible', key: 'responsible', width: 110 },
    { title: t('qc.fmea.targetDate'), dataIndex: 'targetDate', key: 'targetDate', width: 120 },
    {
      title: t('common.actions'),
      key: 'action',
      width: 90,
      render: (_, record) =>
        hasPermission('sys:erp:qc:inspection:add') ? (
          <Button
            type="link"
            size="small"
            onClick={() => {
              setEditing(record);
              setModalOpen(true);
            }}
          >
            {t('common.edit')}
          </Button>
        ) : null,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('qc.fmea.searchPlaceholder')}
          style={{ width: 280 }}
          onSearch={(value) => setKeyword(value)}
        />
        <Button onClick={() => setStatus(undefined)} type={status ? 'default' : 'primary'}>
          {t('common.all')}
        </Button>
        {['OPEN', 'IN_PROGRESS', 'CLOSED'].map((value) => (
          <Button
            key={value}
            onClick={() => setStatus(value)}
            type={status === value ? 'primary' : 'default'}
          >
            {t(FMEA_STATUS_LABEL[value])}
          </Button>
        ))}
        {hasPermission('sys:erp:qc:inspection:add') ? (
          <Button
            type="primary"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            {t('qc.fmea.createAction')}
          </Button>
        ) : null}
      </Space>
      <Table<FmeaView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
      />
      <FmeaModal
        open={modalOpen}
        fmea={editing}
        items={items}
        onCancel={() => setModalOpen(false)}
        onSaved={() => {
          setModalOpen(false);
          setVersion((value) => value + 1);
        }}
      />
    </Space>
  );
}

/** 质量追溯页签：按批次号聚合检验与不合格品记录 */
function TraceTab() {
  const { t } = useI18n();
  const [lotNo, setLotNo] = useState('');
  const [result, setResult] = useState<TraceabilityView | null>(null);
  const [loading, setLoading] = useState(false);

  const search = async (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) {
      message.warning(t('qc.trace.searchRequired'));
      return;
    }
    setLoading(true);
    try {
      setResult(await traceLot(trimmed));
    } finally {
      setLoading(false);
    }
  };

  const inspectionColumns: TableProps<InspectionView>['columns'] = [
    { title: t('qc.inspection.orderNo'), dataIndex: 'orderNo', key: 'orderNo', width: 170 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (value) => (
        <Tag color={qcStatusColor(String(value))}>
          {labelFor(INSPECTION_STATUS_LABEL, String(value), t)}
        </Tag>
      ),
    },
    {
      title: t('qc.inspection.inspectionType'),
      dataIndex: 'inspectionType',
      key: 'inspectionType',
      width: 100,
      render: (value) => labelFor(INSPECTION_TYPE_LABEL, String(value), t),
    },
    { title: t('qc.common.item'), dataIndex: 'itemCode', key: 'itemCode', width: 160 },
    {
      title: t('qc.ncr.quantity'),
      dataIndex: 'quantity',
      key: 'quantity',
      width: 100,
      render: quantity,
    },
    {
      title: t('qc.inspection.inspectDate'),
      dataIndex: 'inspectDate',
      key: 'inspectDate',
      width: 120,
    },
  ];

  const ncrColumns: TableProps<NcrView>['columns'] = [
    { title: t('qc.ncr.no'), dataIndex: 'ncrNo', key: 'ncrNo', width: 170 },
    { title: t('qc.ncr.defectDesc'), dataIndex: 'defectDesc', key: 'defectDesc' },
    {
      title: t('qc.ncr.quantity'),
      dataIndex: 'quantity',
      key: 'quantity',
      width: 100,
      render: quantity,
    },
    {
      title: t('qc.ncr.disposition'),
      dataIndex: 'disposition',
      key: 'disposition',
      width: 110,
      render: (value) => labelFor(DISPOSITION_LABEL, value, t),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value) => (
        <Tag color={qcStatusColor(String(value))}>
          {labelFor(NCR_STATUS_LABEL, String(value), t)}
        </Tag>
      ),
    },
    {
      title: t('qc.cost.title'),
      dataIndex: 'costAmount',
      key: 'costAmount',
      width: 110,
      render: money,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Input.Search
        allowClear
        enterButton
        loading={loading}
        placeholder={t('qc.trace.searchPlaceholder')}
        style={{ width: 360 }}
        value={lotNo}
        onChange={(event) => setLotNo(event.target.value)}
        onSearch={(value) => void search(value)}
      />
      {result ? (
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <Alert
            type={result.recallRequired ? 'warning' : 'success'}
            showIcon
            message={result.recallRequired ? t('qc.trace.recallWarning') : t('qc.trace.noRecall')}
          />
          <Descriptions size="small" column={3} bordered>
            <Descriptions.Item label={t('qc.common.lotNo')}>{result.lotNo}</Descriptions.Item>
            <Descriptions.Item label={t('qc.trace.inspectionCount')}>
              {result.inspectionCount}
            </Descriptions.Item>
            <Descriptions.Item label={t('qc.trace.failedCount')}>
              {result.failedInspectionCount}
            </Descriptions.Item>
            <Descriptions.Item label={t('qc.trace.ncrCount')}>{result.ncrCount}</Descriptions.Item>
            <Descriptions.Item label={t('qc.trace.openNcrCount')}>
              {result.openNcrCount}
            </Descriptions.Item>
            <Descriptions.Item label={t('qc.trace.ncrQuantity')}>
              {quantity(result.ncrQuantity)}
            </Descriptions.Item>
            <Descriptions.Item label={t('qc.trace.recall')}>
              <Tag color={result.recallRequired ? 'red' : 'green'}>
                {result.recallRequired ? t('qc.trace.recallYes') : t('qc.trace.recallNo')}
              </Tag>
            </Descriptions.Item>
          </Descriptions>
          <Table<InspectionView>
            rowKey="id"
            size="small"
            title={() => t('qc.trace.inspectionTitle')}
            columns={inspectionColumns}
            dataSource={result.inspections}
            pagination={false}
          />
          <Table<NcrView>
            rowKey="id"
            size="small"
            title={() => t('qc.trace.ncrTitle')}
            columns={ncrColumns}
            dataSource={result.ncrs}
            pagination={false}
          />
        </Space>
      ) : null}
    </Space>
  );
}

/** 质量检验页 */
export default function QcInspectionPage() {
  const { t } = useI18n();
  const [tab, setTab] = useState('inspection');
  const [ticket, setTicket] = useState(0);

  return (
    <Tabs
      activeKey={tab}
      onChange={setTab}
      items={[
        {
          key: 'inspection',
          label: t('qc.inspection.tabTitle'),
          children: (
            <InspectionTab
              notify={() => {
                setTicket((value) => value + 1);
              }}
            />
          ),
        },
        { key: 'ncr', label: t('qc.ncr.tabTitle'), children: <NcrTab ticket={ticket} /> },
        { key: 'cost', label: t('qc.cost.title'), children: <CostTab ticket={ticket} /> },
        {
          key: 'supplier',
          label: t('qc.supplierQuality.tabTitle'),
          children: <SupplierQualityTab ticket={ticket} />,
        },
        { key: 'spc', label: t('qc.spc.tabTitle'), children: <SpcTab ticket={ticket} /> },
        { key: 'fmea', label: t('qc.fmea.tabTitle'), children: <FmeaTab ticket={ticket} /> },
        { key: 'trace', label: t('qc.trace.tabTitle'), children: <TraceTab /> },
      ]}
    />
  );
}
