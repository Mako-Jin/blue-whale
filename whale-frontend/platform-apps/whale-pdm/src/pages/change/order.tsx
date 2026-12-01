// 变更单（ECO）：列表 + 状态筛选 + 新建（选择已通过 ECR）+ 评估 + 任务维护 + 审批/执行/完成/关闭
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Descriptions,
  Drawer,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import { pageChgRequests, type ChgRequest } from '../../api/change';
import {
  addChgTask,
  approveChgOrder,
  assessChgOrder,
  cancelChgOrder,
  closeChgOrder,
  completeChgOrder,
  completeChgTask,
  createChgOrder,
  deleteChgOrder,
  deleteChgTask,
  executeChgOrder,
  getChgOrder,
  pageChgOrders,
  rejectChgOrder,
  submitChgOrder,
  updateChgOrder,
  updateChgTask,
  type ChgOrder,
  type ChgOrderInput,
  type ChgOrderStatus,
  type ChgOrderTask,
  type ChgTaskInput,
  type ChgTaskStatus,
} from '../../api/changeOrder';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';

/** 变更单状态 → 颜色 + 词条键（模块级只存键，渲染期现翻） */
const STATUS_META: Record<ChgOrderStatus, { labelKey: MessageKey; color: string }> = {
  DRAFT: { labelKey: 'eco.statusDraft', color: 'default' },
  ASSESSING: { labelKey: 'eco.statusAssessing', color: 'processing' },
  APPROVING: { labelKey: 'eco.statusApproving', color: 'gold' },
  APPROVED: { labelKey: 'eco.statusApproved', color: 'green' },
  EXECUTING: { labelKey: 'eco.statusExecuting', color: 'blue' },
  COMPLETED: { labelKey: 'eco.statusCompleted', color: 'green' },
  CLOSED: { labelKey: 'eco.statusClosed', color: 'default' },
  REJECTED: { labelKey: 'eco.statusRejected', color: 'red' },
  CANCELLED: { labelKey: 'eco.statusCancelled', color: 'default' },
};

/** 任务状态 → 颜色 + 词条键 */
const TASK_STATUS_META: Record<ChgTaskStatus, { labelKey: MessageKey; color: string }> = {
  PENDING: { labelKey: 'eco.taskStatusPending', color: 'gold' },
  COMPLETED: { labelKey: 'eco.taskStatusCompleted', color: 'green' },
};

/** 任务目标对象类型 → 词条键（BOM 是通用缩写，不翻） */
const OBJECT_TYPE_LABEL_KEYS: Record<'PART' | 'BOM' | 'DOCUMENT', MessageKey | null> = {
  PART: 'eco.objectPart',
  BOM: null,
  DOCUMENT: 'eco.objectDocument',
};

/** 可编辑变更单的状态 */
const EDITABLE_STATUS = ['DRAFT', 'ASSESSING'];

/** 可取消变更单的状态 */
const CANCELLABLE_STATUS = ['DRAFT', 'ASSESSING', 'APPROVING', 'APPROVED'];

/** 可关闭变更单的状态 */
const CLOSABLE_STATUS = ['COMPLETED', 'REJECTED', 'CANCELLED'];

/** 变更单表单值 */
interface OrderFormValues {
  ecrId?: string;
  title: string;
  impactAssessment?: string;
  executePlan?: string;
}

/** 评估表单值 */
interface AssessFormValues {
  impactAssessment: string;
  executePlan?: string;
}

/** 任务表单值 */
interface TaskFormValues {
  taskName: string;
  taskType: string;
  targetType?: 'PART' | 'BOM' | 'DOCUMENT';
  targetId?: number;
  targetCode?: string;
  planDesc?: string;
  ownerId?: number;
  sortNo?: number;
}

/** 审批弹窗状态 */
interface ApproveState {
  order: ChgOrder;
  action: 'approve' | 'reject';
}

/** 任务完成弹窗状态 */
interface TaskCompleteState {
  order: ChgOrder;
  task: ChgOrderTask;
}

/**
 * 时间展示：去掉 T 与毫秒。
 *
 * @param value 时间文本
 * @returns 展示文本
 */
function formatTime(value?: string): string {
  return value ? value.replace('T', ' ').slice(0, 19) : '-';
}

export default function ChangeOrderCenter() {
  const { t } = useI18n();
  const statusOptions = (Object.keys(STATUS_META) as ChgOrderStatus[]).map((value) => ({
    value,
    label: t(STATUS_META[value].labelKey),
  }));
  const objectTypeOptions = (
    Object.keys(OBJECT_TYPE_LABEL_KEYS) as Array<'PART' | 'BOM' | 'DOCUMENT'>
  ).map((value) => {
    const key = OBJECT_TYPE_LABEL_KEYS[value];
    return { value, label: key ? t(key) : value };
  });
  const [filters, setFilters] = useState<{ ecoNo?: string; status?: ChgOrderStatus }>({});
  const [rows, setRows] = useState<ChgOrder[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(20);
  const [loading, setLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const [detail, setDetail] = useState<ChgOrder | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ChgOrder | null>(null);
  const [orderForm] = Form.useForm<OrderFormValues>();
  const [ecrOptions, setEcrOptions] = useState<ChgRequest[]>([]);
  const [ecrLoading, setEcrLoading] = useState(false);

  const [assessOpen, setAssessOpen] = useState(false);
  const [assessOrder, setAssessOrder] = useState<ChgOrder | null>(null);
  const [assessForm] = Form.useForm<AssessFormValues>();

  const [taskOpen, setTaskOpen] = useState(false);
  const [taskOrder, setTaskOrder] = useState<ChgOrder | null>(null);
  const [taskEditing, setTaskEditing] = useState<ChgOrderTask | null>(null);
  const [taskForm] = Form.useForm<TaskFormValues>();

  const [approveState, setApproveState] = useState<ApproveState | null>(null);
  const [approveForm] = Form.useForm<{ comment?: string }>();

  const [taskCompleteState, setTaskCompleteState] = useState<TaskCompleteState | null>(null);
  const [taskCompleteForm] = Form.useForm<{ resultVersionNo: string }>();

  const canAdd = hasPermission('sys:pdm:change:order:add');
  const canEdit = hasPermission('sys:pdm:change:order:edit');
  const canDelete = hasPermission('sys:pdm:change:order:delete');
  const canSubmit = hasPermission('sys:pdm:change:order:submit');
  const canApprove = hasPermission('sys:pdm:change:order:approve');
  const canExecute = hasPermission('sys:pdm:change:order:execute');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageChgOrders({ current, size, ...filters });
      setRows(page.records);
      setTotal(Number(page.total));
    } finally {
      setLoading(false);
    }
  }, [current, size, filters]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const afterOrder = (updated: ChgOrder, text: string) => {
    message.success(text);
    setDetail(updated);
    setRefreshKey((key) => key + 1);
  };

  const refreshDetail = async (order: ChgOrder) => {
    setDetailLoading(true);
    try {
      setDetail(await getChgOrder(order.id));
    } finally {
      setDetailLoading(false);
    }
  };

  const openCreate = async () => {
    setEditing(null);
    orderForm.resetFields();
    setFormOpen(true);
    setEcrLoading(true);
    try {
      const page = await pageChgRequests({ current: 1, size: 200, status: 'APPROVED' });
      setEcrOptions(page.records);
    } finally {
      setEcrLoading(false);
    }
  };

  const openEdit = (order: ChgOrder) => {
    setEditing(order);
    setEcrOptions([]);
    orderForm.setFieldsValue({
      ecrId: order.ecrId,
      title: order.title,
      impactAssessment: order.impactAssessment,
      executePlan: order.executePlan,
    });
    setFormOpen(true);
  };

  const handleSave = async () => {
    const values = await orderForm.validateFields();
    const input: ChgOrderInput = {
      title: values.title,
      impactAssessment: values.impactAssessment,
      executePlan: values.executePlan,
    };
    if (editing) {
      afterOrder(await updateChgOrder(editing.id, input), t('eco.saved'));
    } else {
      afterOrder(await createChgOrder({ ...input, ecrId: values.ecrId }), t('eco.created'));
    }
    setFormOpen(false);
  };

  const openAssess = (order: ChgOrder) => {
    setAssessOrder(order);
    assessForm.setFieldsValue({
      impactAssessment: order.impactAssessment,
      executePlan: order.executePlan,
    });
    setAssessOpen(true);
  };

  const handleAssess = async () => {
    if (!assessOrder) {
      return;
    }
    const values = await assessForm.validateFields();
    afterOrder(await assessChgOrder(assessOrder.id, values), t('eco.assessSaved'));
    setAssessOpen(false);
  };

  const openTask = (order: ChgOrder, task: ChgOrderTask | null) => {
    setTaskOrder(order);
    setTaskEditing(task);
    if (task) {
      taskForm.setFieldsValue({
        taskName: task.taskName,
        taskType: task.taskType,
        targetType: task.targetType,
        targetId: task.targetId,
        targetCode: task.targetCode,
        planDesc: task.planDesc,
        ownerId: task.ownerId,
        sortNo: task.sortNo,
      });
    } else {
      taskForm.resetFields();
    }
    setTaskOpen(true);
  };

  const handleTaskSave = async () => {
    if (!taskOrder) {
      return;
    }
    const values = await taskForm.validateFields();
    const input: ChgTaskInput = { ...values };
    if (taskEditing) {
      afterOrder(await updateChgTask(taskOrder.id, taskEditing.id, input), t('eco.taskSaved'));
    } else {
      afterOrder(await addChgTask(taskOrder.id, input), t('eco.taskAdded'));
    }
    setTaskOpen(false);
  };

  const handleApprove = async () => {
    if (!approveState) {
      return;
    }
    const values = await approveForm.validateFields();
    if (approveState.action === 'reject') {
      afterOrder(
        await rejectChgOrder(approveState.order.id, values.comment ?? ''),
        t('eco.rejected'),
      );
    } else {
      afterOrder(await approveChgOrder(approveState.order.id, values.comment), t('eco.approved'));
    }
    setApproveState(null);
    approveForm.resetFields();
  };

  const handleTaskComplete = async () => {
    if (!taskCompleteState) {
      return;
    }
    const values = await taskCompleteForm.validateFields();
    afterOrder(
      await completeChgTask(
        taskCompleteState.order.id,
        taskCompleteState.task.id,
        values.resultVersionNo,
      ),
      t('eco.taskCompleted'),
    );
    setTaskCompleteState(null);
    taskCompleteForm.resetFields();
  };

  const columns: TableProps<ChgOrder>['columns'] = [
    { title: t('eco.no'), dataIndex: 'ecoNo', key: 'ecoNo', width: 190 },
    { title: t('common.title'), dataIndex: 'title', key: 'title', ellipsis: true },
    {
      title: t('eco.sourceEcr'),
      dataIndex: 'ecrId',
      key: 'ecrId',
      width: 140,
      render: (value?: string) => value ?? '-',
    },
    {
      title: t('eco.taskColumn'),
      dataIndex: 'tasks',
      key: 'tasks',
      width: 90,
      render: (value: ChgOrderTask[]) => t('eco.itemCount', { count: value?.length ?? 0 }),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: ChgOrderStatus) => {
        const meta = STATUS_META[value];
        return meta ? <Tag color={meta.color}>{t(meta.labelKey)}</Tag> : value;
      },
    },
    {
      title: t('common.createTime'),
      dataIndex: 'createTime',
      key: 'createTime',
      width: 170,
      render: formatTime,
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 320,
      render: (_, record) => (
        <Space size={0} wrap>
          <Button type="link" onClick={() => void refreshDetail(record)}>
            {t('common.detail')}
          </Button>
          {canEdit && EDITABLE_STATUS.includes(record.status) ? (
            <Button type="link" onClick={() => openEdit(record)}>
              {t('common.edit')}
            </Button>
          ) : null}
          {canEdit && record.status === 'DRAFT' ? (
            <Button type="link" onClick={() => openAssess(record)}>
              {t('eco.assess')}
            </Button>
          ) : null}
          {canSubmit && record.status === 'ASSESSING' ? (
            <Button
              type="link"
              onClick={async () => afterOrder(await submitChgOrder(record.id), t('eco.submitted'))}
            >
              {t('common.submit')}
            </Button>
          ) : null}
          {canApprove && record.status === 'APPROVING' ? (
            <Button
              type="link"
              onClick={() => {
                setApproveState({ order: record, action: 'approve' });
                approveForm.resetFields();
              }}
            >
              {t('eco.approve')}
            </Button>
          ) : null}
          {canExecute && record.status === 'APPROVED' ? (
            <Button
              type="link"
              onClick={async () =>
                afterOrder(await executeChgOrder(record.id), t('eco.executeStarted'))
              }
            >
              {t('eco.execute')}
            </Button>
          ) : null}
          {canExecute && record.status === 'EXECUTING' ? (
            <Button
              type="link"
              onClick={async () =>
                afterOrder(await completeChgOrder(record.id), t('eco.completed'))
              }
            >
              {t('eco.complete')}
            </Button>
          ) : null}
          {canEdit && CLOSABLE_STATUS.includes(record.status) ? (
            <Button
              type="link"
              onClick={async () => afterOrder(await closeChgOrder(record.id), t('eco.closedDone'))}
            >
              {t('common.close')}
            </Button>
          ) : null}
          {canDelete && record.status === 'DRAFT' ? (
            <Popconfirm
              title={t('eco.deleteConfirm')}
              onConfirm={async () => {
                await deleteChgOrder(record.id);
                message.success(t('eco.deleted'));
                setDetail(null);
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

  const detailEditable = detail !== null && canEdit && EDITABLE_STATUS.includes(detail.status);
  const detailCanCancel = detail !== null && canEdit && CANCELLABLE_STATUS.includes(detail.status);

  return (
    <Card
      size="small"
      title={t('eco.title')}
      extra={
        <Space>
          <Input.Search
            allowClear
            placeholder={t('eco.no')}
            style={{ width: 180 }}
            onSearch={(value) => {
              setCurrent(1);
              setFilters((prev) => ({ ...prev, ecoNo: value || undefined }));
            }}
          />
          <Select
            allowClear
            placeholder={t('common.status')}
            style={{ width: 120 }}
            options={statusOptions}
            onChange={(value) => {
              setCurrent(1);
              setFilters((prev) => ({ ...prev, status: value }));
            }}
          />
          {canAdd ? (
            <Button type="primary" onClick={() => void openCreate()}>
              {t('eco.create')}
            </Button>
          ) : null}
        </Space>
      }
    >
      <Table
        rowKey="id"
        size="small"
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

      <Drawer
        open={detail !== null}
        width={760}
        loading={detailLoading}
        title={detail ? t('eco.detailOf', { no: detail.ecoNo }) : t('eco.detailTitle')}
        onClose={() => setDetail(null)}
      >
        {detail ? (
          <Space direction="vertical" style={{ width: '100%' }} size="middle">
            <Descriptions column={2} size="small" bordered>
              <Descriptions.Item label={t('common.title')} span={2}>
                {detail.title}
              </Descriptions.Item>
              <Descriptions.Item label={t('common.status')}>
                <Tag color={STATUS_META[detail.status]?.color}>
                  {t(STATUS_META[detail.status].labelKey)}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label={t('eco.sourceEcr')}>{detail.ecrId}</Descriptions.Item>
              <Descriptions.Item label={t('change.impactObjects')}>
                {t('eco.itemCount', { count: detail.impactObjects?.length ?? 0 })}
              </Descriptions.Item>
              <Descriptions.Item label={t('common.createTime')}>
                {formatTime(detail.createTime)}
              </Descriptions.Item>
              <Descriptions.Item label={t('eco.impactAssessment')} span={2}>
                {detail.impactAssessment || '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('eco.executePlan')} span={2}>
                {detail.executePlan || '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('eco.approveComment')} span={2}>
                {detail.approveComment || '-'}
              </Descriptions.Item>
            </Descriptions>

            <Space wrap>
              {detailEditable ? (
                <Button onClick={() => openEdit(detail)}>{t('common.edit')}</Button>
              ) : null}
              {canEdit && detail.status === 'DRAFT' ? (
                <Button onClick={() => openAssess(detail)}>
                  {t('eco.impactAssessmentAction')}
                </Button>
              ) : null}
              {canSubmit && detail.status === 'ASSESSING' ? (
                <Button
                  type="primary"
                  onClick={async () =>
                    afterOrder(await submitChgOrder(detail.id), t('eco.submitted'))
                  }
                >
                  {t('eco.submitApproval')}
                </Button>
              ) : null}
              {canApprove && detail.status === 'APPROVING' ? (
                <Button
                  type="primary"
                  onClick={() => {
                    setApproveState({ order: detail, action: 'approve' });
                    approveForm.resetFields();
                  }}
                >
                  {t('eco.approve')}
                </Button>
              ) : null}
              {canExecute && detail.status === 'APPROVED' ? (
                <Button
                  type="primary"
                  onClick={async () =>
                    afterOrder(await executeChgOrder(detail.id), t('eco.executeStarted'))
                  }
                >
                  {t('eco.execute')}
                </Button>
              ) : null}
              {canExecute && detail.status === 'EXECUTING' ? (
                <Button
                  onClick={async () =>
                    afterOrder(await completeChgOrder(detail.id), t('eco.completed'))
                  }
                >
                  {t('eco.completeOrder')}
                </Button>
              ) : null}
              {detailCanCancel ? (
                <Button
                  danger
                  onClick={async () =>
                    afterOrder(await cancelChgOrder(detail.id), t('eco.cancelled'))
                  }
                >
                  {t('common.cancel')}
                </Button>
              ) : null}
              {canEdit && CLOSABLE_STATUS.includes(detail.status) ? (
                <Button
                  onClick={async () =>
                    afterOrder(await closeChgOrder(detail.id), t('eco.closedDone'))
                  }
                >
                  {t('common.close')}
                </Button>
              ) : null}
            </Space>

            <Card
              size="small"
              title={t('eco.taskCardTitle')}
              extra={
                detailEditable ? (
                  <Button type="link" onClick={() => openTask(detail, null)}>
                    {t('eco.taskAdd')}
                  </Button>
                ) : null
              }
            >
              <Table
                rowKey="id"
                size="small"
                pagination={false}
                dataSource={detail.tasks}
                columns={[
                  { title: t('eco.taskName'), dataIndex: 'taskName' },
                  { title: t('common.type'), dataIndex: 'taskType', width: 100 },
                  {
                    title: t('eco.targetType'),
                    dataIndex: 'targetCode',
                    width: 130,
                    render: (value?: string) => value || '-',
                  },
                  {
                    title: t('common.status'),
                    dataIndex: 'status',
                    width: 90,
                    render: (value: ChgTaskStatus) => {
                      const meta = TASK_STATUS_META[value];
                      return meta ? <Tag color={meta.color}>{t(meta.labelKey)}</Tag> : value;
                    },
                  },
                  {
                    title: t('eco.resultVersion'),
                    dataIndex: 'resultVersionNo',
                    width: 100,
                    render: (value?: string) => value || '-',
                  },
                  {
                    title: t('common.actions'),
                    key: 'taskAction',
                    width: 200,
                    render: (_, task) => (
                      <Space size={0}>
                        {detailEditable ? (
                          <Button type="link" onClick={() => openTask(detail, task)}>
                            {t('common.edit')}
                          </Button>
                        ) : null}
                        {canExecute &&
                        detail.status === 'EXECUTING' &&
                        task.status === 'PENDING' ? (
                          <Button
                            type="link"
                            onClick={() => {
                              setTaskCompleteState({ order: detail, task });
                              taskCompleteForm.resetFields();
                            }}
                          >
                            {t('eco.complete')}
                          </Button>
                        ) : null}
                        {detailEditable ? (
                          <Popconfirm
                            title={t('eco.deleteTaskConfirm')}
                            onConfirm={async () =>
                              afterOrder(
                                await deleteChgTask(detail.id, task.id),
                                t('eco.taskDeleted'),
                              )
                            }
                          >
                            <Button type="link" danger>
                              {t('common.delete')}
                            </Button>
                          </Popconfirm>
                        ) : null}
                      </Space>
                    ),
                  },
                ]}
              />
            </Card>
          </Space>
        ) : null}
      </Drawer>

      <Modal
        open={formOpen}
        title={editing ? t('eco.editOf', { no: editing.ecoNo }) : t('eco.create')}
        width={720}
        onOk={handleSave}
        onCancel={() => setFormOpen(false)}
        destroyOnClose
      >
        <Form form={orderForm} layout="vertical">
          <Form.Item
            name="ecrId"
            label={t('eco.sourceRequest')}
            rules={[{ required: !editing, message: t('eco.sourceRequestRequired') }]}
          >
            <Select
              showSearch
              disabled={editing !== null}
              loading={ecrLoading}
              placeholder={t('eco.ecrPlaceholder')}
              optionFilterProp="label"
              options={ecrOptions.map((item) => ({
                value: item.id,
                label: `${item.changeNo} · ${item.changeReason}`,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="title"
            label={t('eco.changeTitle')}
            rules={[{ required: true, message: t('eco.changeTitleRequired') }]}
          >
            <Input maxLength={200} placeholder={t('eco.changeTitlePlaceholder')} />
          </Form.Item>
          <Form.Item name="impactAssessment" label={t('eco.impactAssessment')}>
            <Input.TextArea
              rows={3}
              maxLength={2000}
              showCount
              placeholder={t('eco.impactPlaceholder')}
            />
          </Form.Item>
          <Form.Item name="executePlan" label={t('eco.executePlan')}>
            <Input.TextArea
              rows={3}
              maxLength={2000}
              showCount
              placeholder={t('eco.executePlanPlaceholder')}
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={assessOpen}
        title={t('eco.assessTitle')}
        onOk={handleAssess}
        onCancel={() => setAssessOpen(false)}
        destroyOnClose
      >
        <Form form={assessForm} layout="vertical">
          <Form.Item
            name="impactAssessment"
            label={t('eco.impactAssessment')}
            rules={[{ required: true, message: t('eco.impactAssessmentRequired') }]}
          >
            <Input.TextArea
              rows={4}
              maxLength={2000}
              showCount
              placeholder={t('eco.impactPlaceholder')}
            />
          </Form.Item>
          <Form.Item name="executePlan" label={t('eco.executePlan')}>
            <Input.TextArea
              rows={3}
              maxLength={2000}
              showCount
              placeholder={t('eco.executePlanPlaceholder2')}
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={taskOpen}
        title={taskEditing ? t('eco.taskEditTitle') : t('eco.taskCreateTitle')}
        width={680}
        onOk={handleTaskSave}
        onCancel={() => setTaskOpen(false)}
        destroyOnClose
      >
        <Form form={taskForm} layout="vertical">
          <Form.Item
            name="taskName"
            label={t('eco.taskName')}
            rules={[{ required: true, message: t('eco.taskNameRequired') }]}
          >
            <Input maxLength={200} placeholder={t('eco.taskNamePlaceholder')} />
          </Form.Item>
          <Form.Item
            name="taskType"
            label={t('eco.taskType')}
            rules={[{ required: true, message: t('eco.taskTypeRequired') }]}
          >
            <Input maxLength={32} placeholder={t('eco.taskTypePlaceholder')} />
          </Form.Item>
          <Space wrap>
            <Form.Item name="targetType" label={t('eco.targetType')}>
              <Select
                allowClear
                style={{ width: 140 }}
                options={objectTypeOptions}
                placeholder={t('eco.typePlaceholder')}
              />
            </Form.Item>
            <Form.Item name="targetId" label={t('eco.targetId')}>
              <InputNumber
                style={{ width: 180 }}
                min={1}
                placeholder={t('eco.objectIdPlaceholder')}
              />
            </Form.Item>
            <Form.Item name="targetCode" label={t('eco.targetCode')}>
              <Input
                style={{ width: 180 }}
                maxLength={64}
                placeholder={t('eco.objectCodePlaceholder')}
              />
            </Form.Item>
            <Form.Item name="ownerId" label={t('eco.ownerId')}>
              <InputNumber
                style={{ width: 180 }}
                min={1}
                placeholder={t('eco.ownerIdPlaceholder')}
              />
            </Form.Item>
            <Form.Item name="sortNo" label={t('eco.sortNo')}>
              <InputNumber
                style={{ width: 140 }}
                min={0}
                placeholder={t('eco.sortNoPlaceholder')}
              />
            </Form.Item>
          </Space>
          <Form.Item name="planDesc" label={t('eco.planDesc')}>
            <Input.TextArea
              rows={3}
              maxLength={500}
              showCount
              placeholder={t('eco.planDescPlaceholder')}
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={approveState !== null}
        title={approveState?.action === 'reject' ? t('eco.rejectTitle') : t('eco.approveTitle')}
        onOk={handleApprove}
        onCancel={() => {
          setApproveState(null);
          approveForm.resetFields();
        }}
        destroyOnClose
      >
        <Form form={approveForm} layout="vertical">
          <Form.Item
            name="comment"
            label={t('eco.approveComment')}
            rules={[
              {
                required: approveState?.action === 'reject',
                message: t('eco.commentRequiredOnReject'),
              },
            ]}
          >
            <Input.TextArea
              rows={3}
              maxLength={500}
              showCount
              placeholder={t('eco.commentPlaceholder')}
            />
          </Form.Item>
        </Form>
        {approveState?.action === 'approve' ? (
          <Button danger onClick={() => setApproveState({ ...approveState, action: 'reject' })}>
            {t('eco.switchToReject')}
          </Button>
        ) : null}
      </Modal>

      <Modal
        open={taskCompleteState !== null}
        title={
          taskCompleteState
            ? t('eco.completeTaskOf', { name: taskCompleteState.task.taskName })
            : t('eco.completeTaskTitle')
        }
        onOk={handleTaskComplete}
        onCancel={() => {
          setTaskCompleteState(null);
          taskCompleteForm.resetFields();
        }}
        destroyOnClose
      >
        <Form form={taskCompleteForm} layout="vertical">
          <Form.Item
            name="resultVersionNo"
            label={t('eco.resultVersionNo')}
            rules={[
              { required: true, message: t('eco.resultVersionRequired') },
              {
                pattern: /^V\d+\.\d+$/,
                message: t('eco.resultVersionFormat'),
              },
            ]}
          >
            <Input maxLength={32} placeholder={t('eco.resultVersionPlaceholder')} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
