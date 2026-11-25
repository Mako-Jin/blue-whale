// 工艺路线：路线列表 + 工序/工装/SOP 维护 + 发布与 MES 下发状态
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Drawer,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Table,
  Tag,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import {
  addProcessStep,
  addProcessTooling,
  createProcessRoute,
  deleteProcessRoute,
  deleteProcessSop,
  deleteProcessStep,
  deleteProcessTooling,
  getProcessRoute,
  listProcessRoutes,
  releaseProcessRoute,
  retryProcessPublish,
  saveProcessSop,
  updateProcessStep,
  withdrawProcessRoute,
  type ProcessPublishStatus,
  type ProcessRoute,
  type ProcessStatus,
  type ProcessStep,
  type ProcessStepInput,
  type ProcessToolingInput,
  type ToolingType,
} from '../../api/processRoute';
import { listParts, type PdmPart } from '../../api/part';
import {
  listVersions,
  pageDocuments,
  type PdmDocument,
  type PdmDocumentVersion,
} from '../../api/document';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';

/** 路线状态 → 颜色 + 词条键（模块级只存键，渲染期现翻） */
const STATUS_META: Record<ProcessStatus, { labelKey: MessageKey; color: string }> = {
  DRAFT: { labelKey: 'proc.statusDraft', color: 'default' },
  RELEASED: { labelKey: 'proc.statusReleased', color: 'green' },
  OBSOLETE: { labelKey: 'proc.statusObsolete', color: 'red' },
};

/** 下发状态 → 颜色 + 词条键 */
const PUBLISH_META: Record<ProcessPublishStatus, { labelKey: MessageKey; color: string }> = {
  SUCCESS: { labelKey: 'proc.publishSuccess', color: 'green' },
  FAILED: { labelKey: 'proc.publishFailed', color: 'red' },
  WITHDRAWN: { labelKey: 'proc.publishWithdrawn', color: 'orange' },
};

/** 工装类型 → 词条键 */
const TOOLING_LABEL_KEYS: Record<ToolingType, MessageKey> = {
  TOOL: 'proc.toolTool',
  FIXTURE: 'proc.toolFixture',
  MOLD: 'proc.toolMold',
  GAUGE: 'proc.toolGauge',
};

interface Filters {
  routeNo?: string;
  partCode?: string;
  status?: ProcessStatus;
}

/**
 * 汇总一条路线下所有工装（含路线级）。
 *
 * @param route 路线详情
 * @returns 工装列表
 */
function collectToolings(route: ProcessRoute | null) {
  if (!route) {
    return [];
  }
  return route.steps.flatMap((step) => step.toolings ?? []);
}

export default function ProcessRouteCenter() {
  const { t } = useI18n();
  const [filters, setFilters] = useState<Filters>({});
  const [rows, setRows] = useState<ProcessRoute[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(20);
  const [loading, setLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const [parts, setParts] = useState<PdmPart[]>([]);
  const [documents, setDocuments] = useState<PdmDocument[]>([]);
  const [docVersions, setDocVersions] = useState<PdmDocumentVersion[]>([]);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm] = Form.useForm<{ partId: string; routeNo?: string; remark?: string }>();

  const [detail, setDetail] = useState<ProcessRoute | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const [stepModalOpen, setStepModalOpen] = useState(false);
  const [editingStep, setEditingStep] = useState<ProcessStep | null>(null);
  const [stepForm] = Form.useForm<ProcessStepInput>();

  const [toolingModalOpen, setToolingModalOpen] = useState(false);
  const [toolingForm] = Form.useForm<ProcessToolingInput>();

  const [sopModalOpen, setSopModalOpen] = useState(false);
  const [sopForm] = Form.useForm<{
    stepId: string;
    documentId: string;
    documentVersionNo: string;
  }>();

  const canAdd = hasPermission('sys:pdm:process:add');
  const canEdit = hasPermission('sys:pdm:process:edit');
  const canDelete = hasPermission('sys:pdm:process:delete');
  const canRelease = hasPermission('sys:pdm:process:release');
  const canPublish = hasPermission('sys:pdm:process:publish');
  const canWithdraw = hasPermission('sys:pdm:process:withdraw');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await listProcessRoutes({ ...filters, current, size });
      setRows(page.records);
      setTotal(Number(page.total));
    } finally {
      setLoading(false);
    }
  }, [filters, current, size]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  useEffect(() => {
    void listParts({ current: 1, size: 200, status: 'ENABLED' }).then((page) =>
      setParts(page.records),
    );
    void pageDocuments({ current: 1, size: 200, status: 'RELEASED' }).then((page) =>
      setDocuments(page.records),
    );
  }, []);

  const refreshDetail = useCallback(async (id: string) => {
    const route = await getProcessRoute(id);
    setDetail(route);
    return route;
  }, []);

  const openDetail = async (id: string) => {
    await refreshDetail(id);
    setDetailOpen(true);
  };

  const submitCreate = async () => {
    const values = await createForm.validateFields();
    await createProcessRoute({ ...values, partId: String(values.partId) });
    message.success(t('proc.created'));
    setCreateOpen(false);
    setRefreshKey((key) => key + 1);
  };

  const submitStep = async () => {
    if (!detail) {
      return;
    }
    const values = await stepForm.validateFields();
    const route = editingStep
      ? await updateProcessStep(detail.id, editingStep.id, values)
      : await addProcessStep(detail.id, values);
    setDetail(route);
    setStepModalOpen(false);
    message.success(t('proc.stepSaved'));
  };

  const submitTooling = async () => {
    if (!detail) {
      return;
    }
    const values = await toolingForm.validateFields();
    const route = await addProcessTooling(detail.id, {
      ...values,
      stepId: values.stepId ? String(values.stepId) : undefined,
    });
    setDetail(route);
    setToolingModalOpen(false);
    message.success(t('proc.toolingSaved'));
  };

  const submitSop = async () => {
    if (!detail) {
      return;
    }
    const values = await sopForm.validateFields();
    const route = await saveProcessSop(detail.id, {
      stepId: String(values.stepId),
      documentId: String(values.documentId),
      documentVersionNo: values.documentVersionNo,
    });
    setDetail(route);
    setSopModalOpen(false);
    message.success(t('proc.sopSaved'));
  };

  const submitRelease = async () => {
    if (!detail) {
      return;
    }
    const route = await releaseProcessRoute(detail.id);
    setDetail(route);
    setRefreshKey((key) => key + 1);
    if (route.publish?.status === 'FAILED') {
      message.warning(t('proc.releaseFailed'));
    } else {
      message.success(t('proc.released'));
    }
  };

  const submitRetry = async () => {
    if (!detail) {
      return;
    }
    const route = await retryProcessPublish(detail.id);
    setDetail(route);
    setRefreshKey((key) => key + 1);
    message.success(t('proc.retried'));
  };

  const submitWithdraw = async () => {
    if (!detail) {
      return;
    }
    const route = await withdrawProcessRoute(detail.id);
    setDetail(route);
    setRefreshKey((key) => key + 1);
    message.success(t('proc.withdrawn'));
  };

  const toolingList = collectToolings(detail);

  const columns: TableProps<ProcessRoute>['columns'] = [
    { title: t('proc.routeNo'), dataIndex: 'routeNo', width: 170 },
    {
      title: t('proc.part'),
      render: (_, record) => (
        <span>
          {record.partCode}
          {record.partName ? ` / ${record.partName}` : ''}
        </span>
      ),
    },
    { title: t('proc.version'), dataIndex: 'versionNo', width: 90 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 100,
      render: (status: ProcessStatus) => {
        const meta = STATUS_META[status];
        return <Tag color={meta?.color}>{meta ? t(meta.labelKey) : status}</Tag>;
      },
    },
    {
      title: t('proc.publishColumn'),
      width: 130,
      render: (_, record) => {
        const meta = record.publish ? PUBLISH_META[record.publish.status] : undefined;
        return (
          <Tag color={meta?.color}>
            {meta
              ? t(meta.labelKey)
              : record.publish
                ? record.publish.status
                : t('proc.notPublished')}
          </Tag>
        );
      },
    },
    { title: t('common.updateTime'), dataIndex: 'updateTime', width: 170 },
    {
      title: t('common.actions'),
      width: 140,
      render: (_, record) => (
        <Space>
          <Button type="link" onClick={() => void openDetail(record.id)}>
            {t('proc.viewMaintain')}
          </Button>
          {canDelete && record.status === 'DRAFT' ? (
            <Popconfirm
              title={t('proc.deleteDraftConfirm')}
              onConfirm={async () => {
                await deleteProcessRoute(record.id);
                message.success(t('proc.deleted'));
                setRefreshKey((key) => key + 1);
              }}
            >
              <Button type="link" danger>
                {t('common.delete')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  const stepColumns: TableProps<ProcessStep>['columns'] = [
    { title: t('proc.stepNo'), dataIndex: 'stepNo', width: 70 },
    { title: t('proc.step'), dataIndex: 'name' },
    { title: t('proc.workCenter'), dataIndex: 'workCenter', width: 120 },
    { title: t('proc.standardHours'), dataIndex: 'standardHours', width: 100 },
    { title: t('proc.setupHours'), dataIndex: 'setupHours', width: 100 },
    {
      title: 'SOP',
      width: 150,
      render: (_, step) =>
        step.sop
          ? `${step.sop.documentTitle ?? t('proc.docRef', { id: step.sop.documentId })} ${step.sop.documentVersionNo}`
          : '-',
    },
    {
      title: t('common.actions'),
      width: 200,
      render: (_, step) =>
        canEdit && detail?.status === 'DRAFT' ? (
          <Space size={0}>
            <Button
              type="link"
              onClick={() => {
                setEditingStep(step);
                stepForm.setFieldsValue({
                  stepNo: step.stepNo,
                  name: step.name,
                  workCenter: step.workCenter,
                  standardHours: step.standardHours,
                  setupHours: step.setupHours,
                  description: step.description,
                });
                setStepModalOpen(true);
              }}
            >
              {t('common.edit')}
            </Button>
            <Button
              type="link"
              onClick={() => {
                sopForm.setFieldsValue({
                  stepId: step.id,
                  documentId: undefined,
                  documentVersionNo: undefined,
                });
                setDocVersions([]);
                setSopModalOpen(true);
              }}
            >
              SOP
            </Button>
            {step.sop ? (
              <Button
                type="link"
                danger
                onClick={async () => {
                  if (!detail) {
                    return;
                  }
                  const route = await deleteProcessSop(detail.id, step.sop!.id);
                  setDetail(route);
                }}
              >
                {t('proc.removeSop')}
              </Button>
            ) : null}
            <Popconfirm
              title={t('proc.deleteStepConfirm')}
              onConfirm={async () => {
                if (!detail) {
                  return;
                }
                const route = await deleteProcessStep(detail.id, step.id);
                setDetail(route);
              }}
            >
              <Button type="link" danger>
                {t('common.delete')}
              </Button>
            </Popconfirm>
          </Space>
        ) : null,
    },
  ];

  const toolingColumns: TableProps<(typeof toolingList)[number]>['columns'] = [
    {
      title: t('common.type'),
      dataIndex: 'toolingType',
      width: 90,
      render: (type: ToolingType) => {
        const key = TOOLING_LABEL_KEYS[type];
        return key ? t(key) : type;
      },
    },
    { title: t('proc.toolingCode'), dataIndex: 'toolingCode' },
    { title: t('proc.spec'), dataIndex: 'spec' },
    { title: t('proc.quantity'), dataIndex: 'quantity', width: 80 },
    {
      title: t('proc.step'),
      width: 110,
      render: (_, tooling) =>
        detail?.steps.find((step) => step.id === tooling.stepId)?.name ?? t('proc.routeLevel'),
    },
    {
      title: t('common.actions'),
      width: 90,
      render: (_, tooling) =>
        canEdit && detail?.status === 'DRAFT' ? (
          <Button
            type="link"
            danger
            onClick={async () => {
              if (!detail) {
                return;
              }
              const route = await deleteProcessTooling(detail.id, tooling.id);
              setDetail(route);
            }}
          >
            {t('common.delete')}
          </Button>
        ) : null,
    },
  ];

  const statusOptions = useMemo(
    () =>
      (Object.keys(STATUS_META) as ProcessStatus[]).map((value) => ({
        value,
        label: t(STATUS_META[value].labelKey),
      })),
    [t],
  );
  const toolingTypeOptions = (Object.keys(TOOLING_LABEL_KEYS) as ToolingType[]).map((value) => ({
    value,
    label: t(TOOLING_LABEL_KEYS[value]),
  }));

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Card
        size="small"
        title={t('proc.title')}
        extra={
          canAdd ? (
            <Button
              type="primary"
              onClick={() => {
                createForm.resetFields();
                setCreateOpen(true);
              }}
            >
              {t('proc.newRoute')}
            </Button>
          ) : null
        }
      >
        <Space wrap style={{ marginBottom: 12 }}>
          <Input
            allowClear
            placeholder={t('proc.routeNo')}
            style={{ width: 170 }}
            onChange={(event) => setFilters((prev) => ({ ...prev, routeNo: event.target.value }))}
          />
          <Input
            allowClear
            placeholder={t('proc.partCode')}
            style={{ width: 160 }}
            onChange={(event) => setFilters((prev) => ({ ...prev, partCode: event.target.value }))}
          />
          <Select
            allowClear
            placeholder={t('common.status')}
            style={{ width: 140 }}
            options={statusOptions}
            onChange={(value) => setFilters((prev) => ({ ...prev, status: value }))}
          />
          <Button
            type="primary"
            onClick={() => {
              setCurrent(1);
              setRefreshKey((key) => key + 1);
            }}
          >
            {t('common.search')}
          </Button>
        </Space>
        <Table
          size="small"
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={rows}
          pagination={{
            current,
            pageSize: size,
            total,
            showSizeChanger: true,
            onChange: (page, pageSize) => {
              setCurrent(page);
              setSize(pageSize);
            },
          }}
        />
      </Card>

      <Modal
        title={t('proc.createTitle')}
        open={createOpen}
        onOk={() => void submitCreate()}
        onCancel={() => setCreateOpen(false)}
      >
        <Form form={createForm} layout="vertical">
          <Form.Item
            name="partId"
            label={t('proc.partProduct')}
            rules={[{ required: true, message: t('proc.partRequired') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              options={parts.map((part) => ({
                value: part.id,
                label: `${part.code} / ${part.name}`,
              }))}
            />
          </Form.Item>
          <Form.Item name="routeNo" label={t('proc.routeNoLabel')}>
            <Input placeholder={t('proc.routeNoPlaceholder')} />
          </Form.Item>
          <Form.Item name="remark" label={t('proc.remark')}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      <Drawer
        title={detail ? `${detail.routeNo} ${detail.versionNo}` : t('proc.title')}
        width={960}
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        extra={
          detail ? (
            <Space>
              {canRelease && detail.status === 'DRAFT' ? (
                <Popconfirm
                  title={t('proc.releaseConfirm')}
                  onConfirm={() => void submitRelease()}
                >
                  <Button type="primary">{t('proc.release')}</Button>
                </Popconfirm>
              ) : null}
              {canPublish && detail.publish?.status === 'FAILED' ? (
                <Button onClick={() => void submitRetry()}>{t('proc.retryPublish')}</Button>
              ) : null}
              {canWithdraw && detail.status === 'RELEASED' ? (
                <Popconfirm
                  title={t('proc.withdrawConfirm')}
                  onConfirm={() => void submitWithdraw()}
                >
                  <Button danger>{t('proc.withdraw')}</Button>
                </Popconfirm>
              ) : null}
            </Space>
          ) : null
        }
      >
        {detail ? (
          <Space direction="vertical" size="large" style={{ width: '100%' }}>
            <Descriptions size="small" column={3} bordered>
              <Descriptions.Item label={t('proc.part')}>
                {`${detail.partCode} ${detail.partName ?? ''}`}
              </Descriptions.Item>
              <Descriptions.Item label={t('common.status')}>
                <Tag color={STATUS_META[detail.status]?.color}>
                  {t(STATUS_META[detail.status].labelKey)}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label={t('proc.remark')}>{detail.remark ?? '-'}</Descriptions.Item>
              <Descriptions.Item label={t('proc.releasedBy')}>
                {detail.releasedBy ?? '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('proc.releasedAt')}>
                {detail.releasedAt ?? '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('proc.publishStatus')}>
                {detail.publish ? (
                  <Tag color={PUBLISH_META[detail.publish.status]?.color}>
                    {t(PUBLISH_META[detail.publish.status].labelKey)}
                  </Tag>
                ) : (
                  t('proc.notPublished')
                )}
              </Descriptions.Item>
            </Descriptions>
            {detail.publish?.lastError ? (
              <Alert
                type="error"
                showIcon
                message={t('proc.publishError', { message: detail.publish.lastError })}
              />
            ) : null}

            <Card
              size="small"
              title={t('proc.step')}
              extra={
                canEdit && detail.status === 'DRAFT' ? (
                  <Button
                    size="small"
                    onClick={() => {
                      setEditingStep(null);
                      stepForm.resetFields();
                      setStepModalOpen(true);
                    }}
                  >
                    {t('proc.addStep')}
                  </Button>
                ) : null
              }
            >
              <Table
                size="small"
                rowKey="id"
                columns={stepColumns}
                dataSource={detail.steps}
                pagination={false}
              />
            </Card>

            <Card
              size="small"
              title={t('proc.toolingCardTitle')}
              extra={
                canEdit && detail.status === 'DRAFT' ? (
                  <Button
                    size="small"
                    onClick={() => {
                      toolingForm.resetFields();
                      setToolingModalOpen(true);
                    }}
                  >
                    {t('proc.addTooling')}
                  </Button>
                ) : null
              }
            >
              <Table
                size="small"
                rowKey="id"
                columns={toolingColumns}
                dataSource={toolingList}
                pagination={false}
              />
            </Card>
          </Space>
        ) : null}
      </Drawer>

      <Modal
        title={editingStep ? t('proc.editStep') : t('proc.addStep')}
        open={stepModalOpen}
        onOk={() => void submitStep()}
        onCancel={() => setStepModalOpen(false)}
      >
        <Form form={stepForm} layout="vertical">
          <Row gutter={12}>
            <Col span={8}>
              <Form.Item name="stepNo" label={t('proc.stepNo')}>
                <InputNumber
                  min={1}
                  style={{ width: '100%' }}
                  placeholder={t('proc.stepNoPlaceholder')}
                />
              </Form.Item>
            </Col>
            <Col span={16}>
              <Form.Item
                name="name"
                label={t('proc.stepName')}
                rules={[{ required: true, message: t('proc.stepNameRequired') }]}
              >
                <Input />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={8}>
              <Form.Item name="workCenter" label={t('proc.workCenter')}>
                <Input />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="standardHours" label={t('proc.standardHoursLabel')}>
                <InputNumber min={0} step={0.1} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="setupHours" label={t('proc.setupHoursLabel')}>
                <InputNumber min={0} step={0.1} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="description" label={t('proc.stepDesc')}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={t('proc.addTooling')}
        open={toolingModalOpen}
        onOk={() => void submitTooling()}
        onCancel={() => setToolingModalOpen(false)}
      >
        <Form form={toolingForm} layout="vertical">
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                name="toolingType"
                label={t('common.type')}
                initialValue="TOOL"
                rules={[{ required: true }]}
              >
                <Select options={toolingTypeOptions} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="quantity" label={t('proc.quantity')} initialValue={1}>
                <InputNumber min={1} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item
            name="toolingCode"
            label={t('proc.toolingCode')}
            rules={[{ required: true, message: t('proc.toolingCodeRequired') }]}
          >
            <Input />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="spec" label={t('proc.spec')}>
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="stepId" label={t('proc.stepScope')}>
                <Select
                  allowClear
                  options={(detail?.steps ?? []).map((step) => ({
                    value: step.id,
                    label: `${step.stepNo} ${step.name}`,
                  }))}
                />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="remark" label={t('proc.remark')}>
            <Input />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={t('proc.sopTitle')}
        open={sopModalOpen}
        onOk={() => void submitSop()}
        onCancel={() => setSopModalOpen(false)}
      >
        <Form form={sopForm} layout="vertical">
          <Form.Item
            name="stepId"
            label={t('proc.step')}
            rules={[{ required: true, message: t('proc.sopStepRequired') }]}
          >
            <Select
              options={(detail?.steps ?? []).map((step) => ({
                value: step.id,
                label: `${step.stepNo} ${step.name}`,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="documentId"
            label={t('proc.sopDoc')}
            rules={[{ required: true, message: t('proc.sopDocRequired') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              options={documents.map((doc) => ({
                value: String(doc.id),
                label: `${doc.docNo} ${doc.title}`,
              }))}
              onChange={(value) => {
                sopForm.setFieldsValue({ documentVersionNo: undefined });
                setDocVersions([]);
                void listVersions(Number(value)).then((versions) =>
                  setDocVersions(versions.filter((version) => version.status === 'RELEASED')),
                );
              }}
            />
          </Form.Item>
          <Form.Item
            name="documentVersionNo"
            label={t('proc.docVersion')}
            rules={[{ required: true, message: t('proc.docVersionRequired') }]}
          >
            <Select
              options={docVersions.map((version) => ({
                value: version.versionNo,
                label: version.versionNo,
              }))}
            />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
