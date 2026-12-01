// 变更管理（ECR）：列表 + 状态筛选 + 新建/编辑 + 提交/审批/关闭
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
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
import {
  approveChgRequest,
  closeChgRequest,
  createChgRequest,
  deleteChgRequest,
  pageChgRequests,
  rejectChgRequest,
  submitChgRequest,
  updateChgRequest,
  type ChgObjectType,
  type ChgRequest,
  type ChgRequestInput,
  type ChgRequestStatus,
} from '../../api/change';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';

/** 状态 → 颜色 + 词条键（模块级只存键，渲染期现翻） */
const STATUS_META: Record<ChgRequestStatus, { labelKey: MessageKey; color: string }> = {
  DRAFT: { labelKey: 'change.statusDraft', color: 'default' },
  SUBMITTED: { labelKey: 'change.statusSubmitted', color: 'gold' },
  APPROVED: { labelKey: 'change.statusApproved', color: 'green' },
  REJECTED: { labelKey: 'change.statusRejected', color: 'red' },
  CLOSED: { labelKey: 'change.statusClosed', color: 'default' },
};

/** 影响对象类型 → 词条键（BOM 是通用缩写，不翻） */
const OBJECT_TYPE_LABEL_KEYS: Record<ChgObjectType, MessageKey | null> = {
  PART: 'change.part',
  BOM: null,
  DOCUMENT: 'change.document',
};

/** 表单值 */
interface ChgFormValues {
  changeReason: string;
  changeScope?: string;
  impactObjects?: {
    objectType: ChgObjectType;
    objectId?: number;
    objectCode?: string;
    objectName?: string;
  }[];
}

/** 审批弹窗状态 */
interface ApproveState {
  record: ChgRequest;
  /** 通过或驳回 */
  action: 'approve' | 'reject';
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

export default function ChangeCenter() {
  const { t } = useI18n();
  const [filters, setFilters] = useState<{ changeNo?: string; status?: ChgRequestStatus }>({});
  const [rows, setRows] = useState<ChgRequest[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(20);
  const [loading, setLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ChgRequest | null>(null);
  const [form] = Form.useForm<ChgFormValues>();

  const [approveState, setApproveState] = useState<ApproveState | null>(null);
  const [approveForm] = Form.useForm<{ comment?: string }>();

  const canAdd = hasPermission('sys:pdm:change:add');
  const canEdit = hasPermission('sys:pdm:change:edit');
  const canDelete = hasPermission('sys:pdm:change:delete');
  const canSubmit = hasPermission('sys:pdm:change:submit');
  const canApprove = hasPermission('sys:pdm:change:approve');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageChgRequests({ current, size, ...filters });
      setRows(page.records);
      setTotal(Number(page.total));
    } finally {
      setLoading(false);
    }
  }, [current, size, filters]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const openForm = (record: ChgRequest | null) => {
    setEditing(record);
    if (record) {
      form.setFieldsValue({
        changeReason: record.changeReason,
        changeScope: record.changeScope,
        impactObjects: record.impactObjects ?? [],
      });
    } else {
      form.resetFields();
    }
    setFormOpen(true);
  };

  const handleSave = async () => {
    const values = await form.validateFields();
    const input: ChgRequestInput = {
      changeReason: values.changeReason,
      changeScope: values.changeScope,
      impactObjects: (values.impactObjects ?? []).filter(
        (item) => item?.objectType && (item.objectId != null || item.objectCode),
      ),
    };
    await (editing ? updateChgRequest(editing.id, input) : createChgRequest(input));
    message.success(t('change.saved'));
    setFormOpen(false);
    setRefreshKey((key) => key + 1);
  };

  const handleSubmit = async (record: ChgRequest) => {
    await submitChgRequest(record.id);
    message.success(t('change.submitted'));
    setRefreshKey((key) => key + 1);
  };

  const handleApprove = async () => {
    if (!approveState) {
      return;
    }
    const values = await approveForm.validateFields();
    if (approveState.action === 'reject') {
      await rejectChgRequest(approveState.record.id, values.comment ?? '');
      message.success(t('change.rejected'));
    } else {
      await approveChgRequest(approveState.record.id, values.comment);
      message.success(t('change.approved'));
    }
    setApproveState(null);
    approveForm.resetFields();
    setRefreshKey((key) => key + 1);
  };

  const statusOptions = (Object.keys(STATUS_META) as ChgRequestStatus[]).map((value) => ({
    value,
    label: t(STATUS_META[value].labelKey),
  }));
  const objectTypeOptions = (Object.keys(OBJECT_TYPE_LABEL_KEYS) as ChgObjectType[]).map(
    (value) => {
      const key = OBJECT_TYPE_LABEL_KEYS[value];
      return { value, label: key ? t(key) : value };
    },
  );

  const columns: TableProps<ChgRequest>['columns'] = [
    { title: t('change.requestNo'), dataIndex: 'changeNo', key: 'changeNo', width: 190 },
    { title: t('change.reason'), dataIndex: 'changeReason', key: 'changeReason', ellipsis: true },
    {
      title: t('change.scope'),
      dataIndex: 'changeScope',
      key: 'changeScope',
      width: 150,
      ellipsis: true,
    },
    {
      title: t('change.impactObjects'),
      dataIndex: 'impactObjects',
      key: 'impactObjects',
      width: 100,
      render: (value: ChgRequest['impactObjects']) =>
        t('change.itemCount', { count: value?.length ?? 0 }),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: ChgRequestStatus) => {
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
      width: 240,
      render: (_, record) => (
        <Space size={0}>
          {canEdit && record.status === 'DRAFT' ? (
            <Button type="link" onClick={() => openForm(record)}>
              {t('common.edit')}
            </Button>
          ) : null}
          {canSubmit && record.status === 'DRAFT' ? (
            <Button type="link" onClick={() => void handleSubmit(record)}>
              {t('common.submit')}
            </Button>
          ) : null}
          {canApprove && record.status === 'SUBMITTED' ? (
            <Button
              type="link"
              onClick={() => {
                setApproveState({ record, action: 'approve' });
                approveForm.resetFields();
              }}
            >
              {t('change.approveTitle')}
            </Button>
          ) : null}
          {canEdit && (record.status === 'APPROVED' || record.status === 'REJECTED') ? (
            <Button
              type="link"
              onClick={async () => {
                await closeChgRequest(record.id);
                message.success(t('change.closedDone'));
                setRefreshKey((key) => key + 1);
              }}
            >
              {t('common.close')}
            </Button>
          ) : null}
          {canDelete && record.status === 'DRAFT' ? (
            <Popconfirm
              title={t('change.deleteConfirm')}
              onConfirm={async () => {
                await deleteChgRequest(record.id);
                message.success(t('change.deleted'));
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

  return (
    <Card
      size="small"
      title={t('change.title')}
      extra={
        <Space>
          <Input.Search
            allowClear
            placeholder={t('change.requestNo')}
            style={{ width: 180 }}
            onSearch={(value) => {
              setCurrent(1);
              setFilters((prev) => ({ ...prev, changeNo: value || undefined }));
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
            <Button type="primary" onClick={() => openForm(null)}>
              {t('change.newRequest')}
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

      <Modal
        open={formOpen}
        title={editing ? t('change.editRequest', { no: editing.changeNo }) : t('change.newRequest')}
        width={760}
        onOk={handleSave}
        onCancel={() => setFormOpen(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="changeReason"
            label={t('change.reason')}
            rules={[{ required: true, message: t('change.reasonRequired') }]}
          >
            <Input.TextArea
              rows={3}
              maxLength={1000}
              showCount
              placeholder={t('change.reasonPlaceholder')}
            />
          </Form.Item>
          <Form.Item name="changeScope" label={t('change.scope')}>
            <Input maxLength={500} placeholder={t('change.scopePlaceholder')} />
          </Form.Item>
          <Form.List name="impactObjects">
            {(fields, { add, remove }) => (
              <Form.Item label={t('change.impactObjects')}>
                <Space direction="vertical" style={{ width: '100%' }}>
                  {fields.map((field) => (
                    <Space key={field.key} align="baseline" wrap>
                      <Form.Item
                        name={[field.name, 'objectType']}
                        noStyle
                        rules={[{ required: true, message: t('change.selectType') }]}
                      >
                        <Select
                          style={{ width: 110 }}
                          options={objectTypeOptions}
                          placeholder={t('change.typePlaceholder')}
                        />
                      </Form.Item>
                      <Form.Item name={[field.name, 'objectId']} noStyle>
                        <InputNumber
                          style={{ width: 140 }}
                          placeholder={t('change.objectId')}
                          min={1}
                        />
                      </Form.Item>
                      <Form.Item name={[field.name, 'objectCode']} noStyle>
                        <Input style={{ width: 160 }} placeholder={t('change.objectCode')} />
                      </Form.Item>
                      <Form.Item name={[field.name, 'objectName']} noStyle>
                        <Input style={{ width: 180 }} placeholder={t('change.objectName')} />
                      </Form.Item>
                      <Button type="link" danger onClick={() => remove(field.name)}>
                        {t('change.remove')}
                      </Button>
                    </Space>
                  ))}
                  <Button type="dashed" onClick={() => add({ objectType: 'PART' })}>
                    {t('change.addImpact')}
                  </Button>
                </Space>
              </Form.Item>
            )}
          </Form.List>
        </Form>
      </Modal>

      <Modal
        open={approveState !== null}
        title={
          approveState?.action === 'reject' ? t('change.rejectTitle') : t('change.approveTitle')
        }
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
            label={t('change.comment')}
            rules={[
              {
                required: approveState?.action === 'reject',
                message: t('change.commentRequiredOnReject'),
              },
            ]}
          >
            <Input.TextArea
              rows={3}
              maxLength={500}
              showCount
              placeholder={t('change.commentPlaceholder')}
            />
          </Form.Item>
        </Form>
        {approveState?.action === 'approve' ? (
          <Space>
            <Button danger onClick={() => setApproveState({ ...approveState, action: 'reject' })}>
              {t('change.switchToReject')}
            </Button>
          </Space>
        ) : null}
      </Modal>
    </Card>
  );
}
