// 售后服务工单：列表 / 建单 / 分派 / 处理 / 暂停恢复 / 升级 / 解决 / 关闭 / 重开 / 取消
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
  Timeline,
  Typography,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import { hasPermission } from '../../utils/permission';
import {
  assignTicket,
  cancelTicket,
  closeTicket,
  commentTicket,
  createTicket,
  escalateTicket,
  getTicket,
  pageTickets,
  pauseTicket,
  processTicket,
  reopenTicket,
  resolveTicket,
  resumeTicket,
  type TicketCreateInput,
  type TicketHandleInput,
  type TicketPageQuery,
  type TicketPriority,
  type TicketView,
} from '../../api/service';
import {
  TICKET_ACTION_LABEL_KEYS,
  TICKET_PRIORITY_COLOR,
  TICKET_PRIORITY_LABEL_KEYS,
  TICKET_STATUS_COLOR,
  TICKET_STATUS_LABEL_KEYS,
  enumOptions,
  formatDateTime,
  labelOf,
} from '../../utils/dict';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';
import { tt } from '../../i18n/t';

/** 工单处理动作 */
type ActionType =
  | 'assign'
  | 'process'
  | 'comment'
  | 'pause'
  | 'resume'
  | 'escalate'
  | 'resolve'
  | 'close'
  | 'reopen'
  | 'cancel';

/** 动作弹窗标题 */
const ACTION_TITLE_KEY: Record<ActionType, MessageKey> = {
  assign: 'tk.actionAssign',
  process: 'tk.actionProcess',
  comment: 'tk.actionComment',
  pause: 'tk.actionPause',
  resume: 'tk.actionResume',
  escalate: 'tk.actionEscalate',
  resolve: 'tk.actionResolve',
  close: 'tk.actionClose',
  reopen: 'tk.actionReopen',
  cancel: 'tk.actionCancel',
};

/** 动作表单值 */
interface ActionFormValues {
  assigneeId?: number;
  assigneeName?: string;
  content?: string;
  solution?: string;
  reason?: string;
}

/** 筛选条件 */
interface TicketFilterValues {
  keyword?: string;
  status?: string;
  priority?: string;
  customerId?: number | null;
  assigneeId?: number | null;
}

/** 建单表单值 */
interface TicketFormValues {
  customerId: number;
  contactId?: number | null;
  contactName?: string;
  contractId?: number | null;
  orderId?: number | null;
  productCode?: string;
  serialNo?: string;
  category?: string;
  priority: TicketPriority;
  title: string;
  description?: string;
  assigneeId?: number | null;
  assigneeName?: string;
}

/**
 * 读取错误文案。
 *
 * @param error 异常对象
 * @returns 可展示的错误信息
 */
function errorText(error: unknown): string {
  return error instanceof Error ? error.message : tt('common.failed');
}

interface TicketFormModalProps {
  open: boolean;
  onCancel: () => void;
  onSaved: () => void;
}

/** 新建工单弹窗 */
function TicketFormModal({ open, onCancel, onSaved }: TicketFormModalProps) {
  const { t } = useI18n();
  const [form] = Form.useForm<TicketFormValues>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      form.resetFields();
      form.setFieldsValue({ priority: 'P3' });
    }
  }, [open, form]);

  const handleOk = async () => {
    setSaving(true);
    try {
      const values = await form.validateFields();
      const payload: TicketCreateInput = {
        customerId: values.customerId,
        contactId: values.contactId ?? null,
        contactName: values.contactName || undefined,
        contractId: values.contractId ?? null,
        orderId: values.orderId ?? null,
        productCode: values.productCode || undefined,
        serialNo: values.serialNo || undefined,
        category: values.category || undefined,
        priority: values.priority,
        title: values.title,
        description: values.description,
        assigneeId: values.assigneeId ?? null,
        assigneeName: values.assigneeName || undefined,
      };
      const created = await createTicket(payload);
      message.success(t('tk.created', { no: created.ticketNo }));
      onSaved();
    } catch (error) {
      if (error instanceof Error) {
        message.error(errorText(error));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title={t('tk.createTitle')}
      width={820}
      confirmLoading={saving}
      okText={t('common.create')}
      cancelText={t('common.cancel')}
      onOk={() => void handleOk()}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form form={form} layout="vertical" preserve={false}>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item
            name="customerId"
            label={t('common.customerId')}
            rules={[{ required: true, message: t('tk.requiredCustomerId') }]}
            style={{ flex: 1 }}
          >
            <InputNumber min={1} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="contactId" label={t('tk.contactId')} style={{ flex: 1 }}>
            <InputNumber min={1} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="contactName" label={t('tk.contactName')} style={{ flex: 1 }}>
            <Input maxLength={64} />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="contractId" label={t('tk.contractId')} style={{ flex: 1 }}>
            <InputNumber min={1} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="orderId" label={t('tk.orderId')} style={{ flex: 1 }}>
            <InputNumber min={1} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="productCode" label={t('tk.productCode')} style={{ flex: 1 }}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="serialNo" label={t('tk.serialNo')} style={{ flex: 1 }}>
            <Input maxLength={128} />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item
            name="priority"
            label={t('common.priority')}
            rules={[{ required: true, message: t('tk.requiredPriority') }]}
            style={{ flex: 1 }}
          >
            <Select options={enumOptions(TICKET_PRIORITY_LABEL_KEYS, t)} />
          </Form.Item>
          <Form.Item name="category" label={t('tk.category')} style={{ flex: 1 }}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="assigneeId" label={t('tk.assigneeIdOptional')} style={{ flex: 1 }}>
            <InputNumber min={1} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="assigneeName" label={t('tk.assigneeName')} style={{ flex: 1 }}>
            <Input maxLength={64} />
          </Form.Item>
        </Space>
        <Form.Item
          name="title"
          label={t('tk.ticketTitle')}
          rules={[{ required: true, message: t('tk.requiredTitle') }]}
        >
          <Input maxLength={200} showCount />
        </Form.Item>
        <Form.Item name="description" label={t('tk.description')}>
          <Input.TextArea rows={4} maxLength={2000} showCount />
        </Form.Item>
      </Form>
    </Modal>
  );
}

interface TicketDetailDrawerProps {
  ticketId: number | null;
  onClose: () => void;
}

/** 工单详情抽屉（含处理时间线） */
function TicketDetailDrawer({ ticketId, onClose }: TicketDetailDrawerProps) {
  const { t } = useI18n();
  const [detail, setDetail] = useState<TicketView | null>(null);

  useEffect(() => {
    if (!ticketId) {
      setDetail(null);
      return;
    }
    let active = true;
    getTicket(ticketId)
      .then((data) => {
        if (active) {
          setDetail(data);
        }
      })
      .catch((error: unknown) => {
        message.error(errorText(error));
      });
    return () => {
      active = false;
    };
  }, [ticketId]);

  return (
    <Drawer
      open={Boolean(ticketId)}
      title={detail ? t('tk.detailTitle', { no: detail.ticketNo }) : t('tk.detail')}
      width={820}
      onClose={onClose}
    >
      {detail && (
        <>
          <Descriptions bordered size="small" column={2}>
            <Descriptions.Item label={t('tk.ticketNo')}>{detail.ticketNo}</Descriptions.Item>
            <Descriptions.Item label={t('common.status')}>
              <Tag color={TICKET_STATUS_COLOR[detail.status as string]}>
                {labelOf(TICKET_STATUS_LABEL_KEYS, detail.status as string, t)}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label={t('common.priority')}>
              <Tag color={TICKET_PRIORITY_COLOR[detail.priority as string]}>
                {labelOf(TICKET_PRIORITY_LABEL_KEYS, detail.priority as string, t)}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label={t('common.customer')}>
              {detail.customerName || detail.customerCode || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('tk.contact')}>
              {detail.contactName || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('tk.assignee')}>
              {detail.assigneeName || detail.assigneeId || t('tk.unassigned')}
            </Descriptions.Item>
            <Descriptions.Item label={t('tk.productCode')}>
              {detail.productCode || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('tk.serialNoLabel')}>
              {detail.serialNo || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('tk.erpOrderNo')}>
              {detail.erpOrderNo || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('tk.category')}>{detail.category || '-'}</Descriptions.Item>
            <Descriptions.Item label={t('tk.responseDeadline')}>
              {formatDateTime(detail.responseDeadline)}
              {detail.responseOverdue && (
                <Tag color="red" style={{ marginLeft: 8 }}>
                  {t('tk.responseOverdue')}
                </Tag>
              )}
            </Descriptions.Item>
            <Descriptions.Item label={t('tk.resolveDeadline')}>
              {formatDateTime(detail.resolveDeadline)}
              {detail.resolveOverdue && (
                <Tag color="red" style={{ marginLeft: 8 }}>
                  {t('tk.resolveOverdue')}
                </Tag>
              )}
            </Descriptions.Item>
            <Descriptions.Item label={t('tk.firstResponded')}>
              {formatDateTime(detail.firstRespondedAt)}
            </Descriptions.Item>
            <Descriptions.Item label={t('tk.pausedTotal')}>
              {detail.pausedSeconds ? t('tk.seconds', { n: detail.pausedSeconds }) : '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('tk.reopenCount')}>
              {detail.reopenCount ?? 0}
            </Descriptions.Item>
            <Descriptions.Item label={t('tk.resolvedAt')}>
              {formatDateTime(detail.resolvedAt)}
            </Descriptions.Item>
            <Descriptions.Item label={t('tk.closedAt')}>
              {formatDateTime(detail.closedAt)}
            </Descriptions.Item>
            <Descriptions.Item label={t('tk.ticketTitle')} span={2}>
              {detail.title}
            </Descriptions.Item>
            <Descriptions.Item label={t('tk.description')} span={2}>
              {detail.description || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('tk.solution')} span={2}>
              {detail.solution || '-'}
            </Descriptions.Item>
          </Descriptions>
          <Typography.Text strong style={{ display: 'block', margin: '16px 0 8px' }}>
            {t('tk.timeline')}
          </Typography.Text>
          <Timeline
            items={(detail.actions ?? []).map((action) => ({
              color:
                action.actionType === 'CLOSE'
                  ? 'gray'
                  : action.actionType === 'ESCALATE'
                    ? 'red'
                    : 'blue',
              children: (
                <Space direction="vertical" size={2}>
                  <Space size={8}>
                    <Tag>{labelOf(TICKET_ACTION_LABEL_KEYS, action.actionType, t)}</Tag>
                    <Typography.Text type="secondary">
                      {formatDateTime(action.createdAt)}
                    </Typography.Text>
                    <Typography.Text type="secondary">
                      {action.operatorName || action.operatorId || '-'}
                    </Typography.Text>
                  </Space>
                  <Typography.Text>{action.content || '-'}</Typography.Text>
                  {action.fromStatus && (
                    <Typography.Text type="secondary">
                      {labelOf(TICKET_STATUS_LABEL_KEYS, action.fromStatus, t)}
                      {' → '}
                      {labelOf(TICKET_STATUS_LABEL_KEYS, action.toStatus ?? '', t)}
                    </Typography.Text>
                  )}
                </Space>
              ),
            }))}
          />
          <Typography.Text type="secondary" style={{ display: 'block', marginTop: 12 }}>
            {t('tk.slaNote')}
          </Typography.Text>
        </>
      )}
    </Drawer>
  );
}

/** 售后服务工单页 */
export default function TicketPage() {
  const { t } = useI18n();
  const [filterForm] = Form.useForm<TicketFilterValues>();
  const [actionForm] = Form.useForm<ActionFormValues>();
  const [rows, setRows] = useState<TicketView[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<TicketPageQuery>({});
  const [page, setPage] = useState({ current: 1, size: 10 });
  const [formOpen, setFormOpen] = useState(false);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [actionTarget, setActionTarget] = useState<TicketView | null>(null);
  const [actionType, setActionType] = useState<ActionType | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageTickets({ ...filters, current: page.current, size: page.size });
      setRows(result.records);
      setTotal(Number(result.total));
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSearch = (values: TicketFilterValues) => {
    setFilters({
      keyword: values.keyword || undefined,
      status: values.status || undefined,
      priority: values.priority || undefined,
      customerId: values.customerId ?? null,
      assigneeId: values.assigneeId ?? null,
    });
    setPage((prev) => ({ ...prev, current: 1 }));
  };

  const handleReset = () => {
    filterForm.resetFields();
    setFilters({});
    setPage((prev) => ({ ...prev, current: 1 }));
  };

  const openAction = (row: TicketView, type: ActionType) => {
    setActionTarget(row);
    setActionType(type);
    actionForm.resetFields();
    if (type === 'assign') {
      actionForm.setFieldsValue({
        assigneeId: row.assigneeId ?? undefined,
        assigneeName: row.assigneeName ?? undefined,
      });
    } else if (type === 'close' || type === 'resolve') {
      actionForm.setFieldsValue({ solution: row.solution ?? undefined });
    }
  };

  const closeAction = () => {
    setActionTarget(null);
    setActionType(null);
  };

  const handleAction = async () => {
    if (!actionTarget || !actionType) {
      return;
    }
    try {
      const values = await actionForm.validateFields();
      const handleInput: TicketHandleInput = {
        content: values.content,
        solution: values.solution,
        reason: values.reason,
      };
      switch (actionType) {
        case 'assign':
          await assignTicket(actionTarget.id, {
            assigneeId: values.assigneeId as number,
            assigneeName: values.assigneeName,
          });
          break;
        case 'process':
          await processTicket(actionTarget.id, handleInput);
          break;
        case 'comment':
          await commentTicket(actionTarget.id, handleInput);
          break;
        case 'pause':
          await pauseTicket(actionTarget.id, handleInput);
          break;
        case 'resume':
          await resumeTicket(actionTarget.id, handleInput);
          break;
        case 'escalate':
          await escalateTicket(actionTarget.id, handleInput);
          break;
        case 'resolve':
          await resolveTicket(actionTarget.id, handleInput);
          break;
        case 'close':
          await closeTicket(actionTarget.id, handleInput);
          break;
        case 'reopen':
          await reopenTicket(actionTarget.id, handleInput);
          break;
        case 'cancel':
          await cancelTicket(actionTarget.id, handleInput);
          break;
        default:
          break;
      }
      message.success(t('tk.actionDone', { action: t(ACTION_TITLE_KEY[actionType]) }));
      closeAction();
      void loadData();
    } catch (error) {
      if (error instanceof Error) {
        message.error(errorText(error));
      }
    }
  };

  const actionButton = (row: TicketView, type: ActionType, label: string, danger = false) => {
    if (type === 'resume' || type === 'escalate') {
      return (
        <Popconfirm
          title={t(ACTION_TITLE_KEY[type])}
          description={t('tk.confirmAction')}
          onConfirm={() => {
            void (async () => {
              try {
                if (type === 'resume') {
                  await resumeTicket(row.id);
                } else {
                  await escalateTicket(row.id);
                }
                message.success(t('tk.actionDone', { action: t(ACTION_TITLE_KEY[type]) }));
                void loadData();
              } catch (error) {
                message.error(errorText(error));
              }
            })();
          }}
        >
          <Button size="small" type="link" danger={danger}>
            {label}
          </Button>
        </Popconfirm>
      );
    }
    return (
      <Button size="small" type="link" danger={danger} onClick={() => openAction(row, type)}>
        {label}
      </Button>
    );
  };

  const columns: TableProps<TicketView>['columns'] = [
    { title: t('tk.ticketNo'), dataIndex: 'ticketNo', width: 190, fixed: 'left' },
    {
      title: t('common.priority'),
      dataIndex: 'priority',
      width: 100,
      render: (value?: string | null) => (
        <Tag color={TICKET_PRIORITY_COLOR[value ?? '']}>
          {labelOf(TICKET_PRIORITY_LABEL_KEYS, value, t)}
        </Tag>
      ),
    },
    { title: t('tk.titleField'), dataIndex: 'title', width: 220, ellipsis: true },
    {
      title: t('common.customer'),
      dataIndex: 'customerName',
      width: 170,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('tk.assignee'),
      dataIndex: 'assigneeName',
      width: 120,
      render: (value?: string | null) => value || t('tk.unassigned'),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 110,
      render: (value?: string | null) => (
        <Tag color={TICKET_STATUS_COLOR[value ?? '']}>
          {labelOf(TICKET_STATUS_LABEL_KEYS, value, t)}
        </Tag>
      ),
    },
    {
      title: t('tk.responseDeadline'),
      dataIndex: 'responseDeadline',
      width: 180,
      render: (value: string | null | undefined, row) => (
        <Space size={4}>
          {formatDateTime(value)}
          {row.responseOverdue && <Tag color="red">{t('tk.overdue')}</Tag>}
        </Space>
      ),
    },
    {
      title: t('tk.resolveDeadline'),
      dataIndex: 'resolveDeadline',
      width: 180,
      render: (value: string | null | undefined, row) => (
        <Space size={4}>
          {formatDateTime(value)}
          {row.resolveOverdue && <Tag color="red">{t('tk.overdue')}</Tag>}
        </Space>
      ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      fixed: 'right',
      width: 300,
      render: (_, row) => {
        const status = row.status as string;
        const finished = status === 'CLOSED' || status === 'CANCELLED';
        return (
          <Space size={0} wrap>
            <Button size="small" type="link" onClick={() => setDetailId(row.id)}>
              {t('common.detail')}
            </Button>
            {!finished &&
              status !== 'RESOLVED' &&
              hasPermission('sys:crm:ticket:assign') &&
              actionButton(row, 'assign', t('tk.btnAssign'))}
            {!finished &&
              status !== 'RESOLVED' &&
              status !== 'WAITING_CUSTOMER' &&
              hasPermission('sys:crm:ticket:handle') &&
              actionButton(row, 'process', t('tk.btnProcess'))}
            {!finished &&
              hasPermission('sys:crm:ticket:handle') &&
              actionButton(row, 'comment', t('common.remark'))}
            {!finished &&
              status !== 'RESOLVED' &&
              status !== 'WAITING_CUSTOMER' &&
              hasPermission('sys:crm:ticket:handle') &&
              actionButton(row, 'pause', t('tk.btnPause'))}
            {status === 'WAITING_CUSTOMER' &&
              hasPermission('sys:crm:ticket:handle') &&
              actionButton(row, 'resume', t('tk.btnResume'))}
            {!finished &&
              hasPermission('sys:crm:ticket:handle') &&
              actionButton(row, 'escalate', t('tk.btnEscalate'))}
            {!finished &&
              status !== 'RESOLVED' &&
              hasPermission('sys:crm:ticket:handle') &&
              actionButton(row, 'resolve', t('tk.btnResolve'))}
            {status === 'RESOLVED' &&
              hasPermission('sys:crm:ticket:handle') &&
              actionButton(row, 'close', t('common.close'))}
            {(status === 'RESOLVED' || status === 'CLOSED') &&
              hasPermission('sys:crm:ticket:handle') &&
              actionButton(row, 'reopen', t('tk.btnReopen'))}
            {!finished &&
              status !== 'RESOLVED' &&
              hasPermission('sys:crm:ticket:handle') &&
              actionButton(row, 'cancel', t('common.cancel'), true)}
          </Space>
        );
      },
    },
  ];

  return (
    <Card
      title={t('tk.title')}
      extra={
        hasPermission('sys:crm:ticket:create') && (
          <Button type="primary" onClick={() => setFormOpen(true)}>
            {t('tk.create')}
          </Button>
        )
      }
    >
      <Form
        form={filterForm}
        layout="inline"
        onFinish={handleSearch}
        style={{ marginBottom: 16, rowGap: 12 }}
      >
        <Form.Item name="keyword">
          <Input placeholder={t('tk.keywordPlaceholder')} allowClear style={{ width: 200 }} />
        </Form.Item>
        <Form.Item name="status">
          <Select
            placeholder={t('common.status')}
            allowClear
            style={{ width: 140 }}
            options={enumOptions(TICKET_STATUS_LABEL_KEYS, t)}
          />
        </Form.Item>
        <Form.Item name="priority">
          <Select
            placeholder={t('common.priority')}
            allowClear
            style={{ width: 130 }}
            options={enumOptions(TICKET_PRIORITY_LABEL_KEYS, t)}
          />
        </Form.Item>
        <Form.Item name="customerId">
          <InputNumber
            min={1}
            precision={0}
            placeholder={t('common.customerId')}
            style={{ width: 120 }}
          />
        </Form.Item>
        <Form.Item name="assigneeId">
          <InputNumber
            min={1}
            precision={0}
            placeholder={t('tk.assigneeId')}
            style={{ width: 120 }}
          />
        </Form.Item>
        <Form.Item>
          <Space>
            <Button type="primary" htmlType="submit">
              {t('common.search')}
            </Button>
            <Button onClick={handleReset}>{t('common.reset')}</Button>
          </Space>
        </Form.Item>
      </Form>
      <Table<TicketView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1600 }}
        pagination={{
          current: page.current,
          pageSize: page.size,
          total,
          showSizeChanger: true,
          showTotal: (count) => t('common.total', { count }),
          onChange: (current, size) => setPage({ current, size }),
        }}
      />
      <Typography.Text type="secondary" style={{ display: 'block', marginTop: 12 }}>
        {t('tk.slaHint')}
      </Typography.Text>

      <TicketFormModal
        open={formOpen}
        onCancel={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          void loadData();
        }}
      />
      <TicketDetailDrawer ticketId={detailId} onClose={() => setDetailId(null)} />

      <Modal
        open={actionType !== null}
        title={actionType ? t(ACTION_TITLE_KEY[actionType]) : t('tk.actionTitle')}
        okText={t('common.confirm')}
        cancelText={t('common.cancel')}
        onOk={() => void handleAction()}
        onCancel={closeAction}
        destroyOnClose
      >
        <Form form={actionForm} layout="vertical" preserve={false}>
          {actionType === 'assign' && (
            <>
              <Form.Item
                name="assigneeId"
                label={t('tk.assigneeId')}
                rules={[{ required: true, message: t('tk.requiredAssigneeId') }]}
              >
                <InputNumber min={1} precision={0} style={{ width: '100%' }} />
              </Form.Item>
              <Form.Item name="assigneeName" label={t('tk.assigneeName')}>
                <Input maxLength={64} />
              </Form.Item>
            </>
          )}
          {(actionType === 'process' || actionType === 'comment') && (
            <Form.Item
              name="content"
              label={actionType === 'process' ? t('tk.processContent') : t('tk.commentContent')}
              rules={[{ required: true, message: t('tk.requiredContent') }]}
            >
              <Input.TextArea rows={3} maxLength={2000} showCount />
            </Form.Item>
          )}
          {actionType === 'pause' && (
            <Form.Item
              name="reason"
              label={t('tk.pauseReason')}
              rules={[{ required: true, message: t('tk.requiredPauseReason') }]}
            >
              <Input.TextArea rows={2} maxLength={500} showCount />
            </Form.Item>
          )}
          {actionType === 'resume' && (
            <Form.Item name="content" label={t('tk.resumeNote')}>
              <Input maxLength={500} />
            </Form.Item>
          )}
          {actionType === 'escalate' && (
            <Form.Item name="content" label={t('tk.escalateNote')}>
              <Input maxLength={500} />
            </Form.Item>
          )}
          {(actionType === 'resolve' || actionType === 'close') && (
            <Form.Item
              name="solution"
              label={t('tk.solution')}
              rules={[{ required: true, message: t('tk.requiredSolution') }]}
            >
              <Input.TextArea rows={3} maxLength={2000} showCount />
            </Form.Item>
          )}
          {(actionType === 'reopen' || actionType === 'cancel') && (
            <Form.Item
              name="reason"
              label={actionType === 'reopen' ? t('tk.reopenReason') : t('tk.cancelReason')}
              rules={[{ required: true, message: t('tk.requiredReason') }]}
            >
              <Input.TextArea rows={2} maxLength={500} showCount />
            </Form.Item>
          )}
        </Form>
      </Modal>
    </Card>
  );
}
