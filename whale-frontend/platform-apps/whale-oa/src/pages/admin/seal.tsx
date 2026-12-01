// OA 用章申请页：申请编辑（印章授权校验）、用印登记、撤销与删除
import { useCallback, useEffect, useState } from 'react';
import {
  App,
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
  Tag,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import {
  createSealUse,
  deleteSealUse,
  listAvailableSeals,
  pageSealUses,
  registerSealUse,
  updateSealUse,
  updateSealUseStatus,
  type OaAdministrativeStatus,
  type OaSealInfo,
  type OaSealUse,
  type OaSealUseInput,
} from '../../api/administrative';
import { getCurrentUser } from '../../api/client';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';
import type { MessageKey } from '../../i18n/messages';

/** 审批状态文案 */
const STATUS_META: Record<OaAdministrativeStatus, { labelKey: MessageKey; color: string }> = {
  PENDING: { labelKey: 'dict.status.PENDING', color: 'processing' },
  APPROVED: { labelKey: 'dict.status.APPROVED', color: 'success' },
  REJECTED: { labelKey: 'dict.status.REJECTED', color: 'error' },
  CANCELLED: { labelKey: 'dict.status.CANCELLED', color: 'default' },
};

/** 用章表单值 */
interface SealFormValues {
  applicant: string;
  applicantId?: number;
  deptId?: number;
  sealId: number;
  reason: string;
  useTime?: Dayjs;
  remark?: string;
  files?: { fileId?: number; fileName: string }[];
}

/** 时间展示 */
function timeText(value?: string): string {
  return value ? value.replace('T', ' ').slice(0, 16) : '-';
}

export default function SealAdminPage() {
  const { message } = App.useApp();
  const { t } = useI18n();
  const user = getCurrentUser();
  const [data, setData] = useState<OaSealUse[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<OaAdministrativeStatus | ''>('');
  const [loading, setLoading] = useState(false);
  const [seals, setSeals] = useState<OaSealInfo[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<OaSealUse | null>(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<SealFormValues>();

  const canAdd = hasPermission('sys:oa:seal:add');
  const canEdit = hasPermission('sys:oa:seal:edit');
  const canDelete = hasPermission('sys:oa:seal:delete');
  const canRegister = hasPermission('sys:oa:seal:register');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageSealUses({
        current,
        size: 10,
        keyword: keyword.trim() || undefined,
        status,
      });
      setData(page.records);
      setTotal(page.total);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('admin.seal.queryFailed'));
      setData([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [current, keyword, status, message]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    listAvailableSeals(typeof user?.userId === 'number' ? user.userId : undefined)
      .then(setSeals)
      .catch(() => setSeals([]));
  }, [user?.userId]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      applicant: user?.nickname ?? user?.username ?? '',
      applicantId: typeof user?.userId === 'number' ? user.userId : undefined,
      useTime: dayjs(),
      files: [],
    });
    setModalOpen(true);
  };

  const openEdit = (record: OaSealUse) => {
    setEditing(record);
    form.resetFields();
    form.setFieldsValue({
      applicant: record.applicant,
      applicantId: record.applicantId,
      deptId: record.deptId,
      sealId: record.sealId,
      reason: record.reason ?? '',
      useTime: record.useTime ? dayjs(record.useTime) : undefined,
      remark: record.remark,
      files: (record.files ?? []).map((file) => ({ fileId: file.fileId, fileName: file.fileName })),
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    const values = await form.validateFields();
    const payload: OaSealUseInput = {
      applicant: values.applicant.trim(),
      applicantId: values.applicantId,
      deptId: values.deptId,
      sealId: values.sealId,
      sealName: seals.find((item) => item.id === values.sealId)?.name,
      reason: values.reason.trim(),
      useTime: values.useTime?.format('YYYY-MM-DDTHH:mm:ss'),
      remark: values.remark?.trim() || undefined,
      files: (values.files ?? [])
        .filter((file) => file.fileName?.trim())
        .map((file) => ({ fileId: file.fileId, fileName: file.fileName.trim() })),
    };
    setSaving(true);
    try {
      if (editing) {
        await updateSealUse(editing.id, payload);
        message.success(t('admin.seal.updated'));
      } else {
        await createSealUse(payload);
        message.success(t('admin.seal.created'));
      }
      setModalOpen(false);
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('admin.seal.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async (record: OaSealUse) => {
    try {
      await updateSealUseStatus(record.id, 'CANCELLED');
      message.success(t('admin.seal.cancelled'));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('admin.seal.cancelFailed'));
    }
  };

  const handleDelete = async (record: OaSealUse) => {
    try {
      await deleteSealUse(record.id);
      message.success(t('admin.seal.deleted'));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('admin.seal.deleteFailed'));
    }
  };

  const handleRegister = async (record: OaSealUse) => {
    try {
      await registerSealUse(record.id);
      message.success(t('admin.seal.registered'));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('admin.seal.registerFailed'));
    }
  };

  const sealName = (record: OaSealUse) =>
    record.sealName ?? seals.find((item) => item.id === record.sealId)?.name ?? record.sealId;

  const columns: TableProps<OaSealUse>['columns'] = [
    { title: t('admin.seal.code'), dataIndex: 'code', key: 'code', width: 170 },
    { title: t('common.applicant'), dataIndex: 'applicant', key: 'applicant', width: 110 },
    {
      title: t('admin.seal.seal'),
      key: 'seal',
      width: 140,
      render: (_value, record) => sealName(record),
    },
    { title: t('admin.seal.reason'), dataIndex: 'reason', key: 'reason', ellipsis: true },
    {
      title: t('admin.seal.useTime'),
      dataIndex: 'useTime',
      key: 'useTime',
      width: 170,
      render: (value: string) => timeText(value),
    },
    {
      title: t('admin.seal.fileCount'),
      key: 'files',
      width: 90,
      render: (_value, record) => record.fileCount ?? record.files?.length ?? 0,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: OaAdministrativeStatus) => {
        const meta = STATUS_META[value] ?? { labelKey: value as MessageKey, color: 'default' };
        return <Tag color={meta.color}>{t(meta.labelKey)}</Tag>;
      },
    },
    {
      title: t('admin.seal.register'),
      dataIndex: 'registeredTime',
      key: 'registeredTime',
      width: 170,
      render: (value?: string) => (value ? timeText(value) : '-'),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 230,
      render: (_value, record) => (
        <Space size={4}>
          {record.status === 'PENDING' && canEdit ? (
            <Button type="link" size="small" onClick={() => openEdit(record)}>
              {t('common.edit')}
            </Button>
          ) : null}
          {record.status === 'PENDING' && canEdit ? (
            <Popconfirm
              title={t('admin.seal.confirmCancel')}
              onConfirm={() => void handleCancel(record)}
            >
              <Button type="link" size="small">
                {t('admin.seal.cancel')}
              </Button>
            </Popconfirm>
          ) : null}
          {record.status === 'PENDING' && canDelete ? (
            <Popconfirm
              title={t('admin.seal.confirmDelete')}
              onConfirm={() => void handleDelete(record)}
            >
              <Button type="link" size="small" danger>
                {t('common.delete')}
              </Button>
            </Popconfirm>
          ) : null}
          {record.status === 'APPROVED' && !record.registeredTime && canRegister ? (
            <Popconfirm
              title={t('admin.seal.confirmRegister')}
              onConfirm={() => void handleRegister(record)}
            >
              <Button type="link" size="small">
                {t('admin.seal.register')}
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
        <Input
          allowClear
          placeholder={t('admin.keywordPlaceholder')}
          style={{ width: 200 }}
          value={keyword}
          onChange={(event) => {
            setKeyword(event.target.value);
            setCurrent(1);
          }}
        />
        <Select
          allowClear
          placeholder={t('common.status')}
          style={{ width: 130 }}
          value={status || undefined}
          options={Object.entries(STATUS_META).map(([value, meta]) => ({
            label: t(meta.labelKey),
            value,
          }))}
          onChange={(value) => {
            setStatus((value as OaAdministrativeStatus) ?? '');
            setCurrent(1);
          }}
        />
        {canAdd ? (
          <Button type="primary" onClick={openCreate}>
            {t('admin.seal.createTitle')}
          </Button>
        ) : null}
        <Button onClick={() => void load()}>{t('common.refresh')}</Button>
      </Space>
      <Table<OaSealUse>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        scroll={{ x: 1400 }}
        pagination={{
          current,
          pageSize: 10,
          total,
          onChange: (page) => setCurrent(page),
        }}
      />
      <Modal
        open={modalOpen}
        title={editing ? t('admin.seal.editTitle') : t('admin.seal.createTitle')}
        width={680}
        onOk={() => void handleSave()}
        confirmLoading={saving}
        onCancel={() => setModalOpen(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="applicant"
              label={t('common.applicant')}
              rules={[{ required: true, message: t('admin.applicantRequired') }]}
              style={{ flex: 1 }}
            >
              <Input maxLength={64} />
            </Form.Item>
            <Form.Item name="applicantId" label={t('admin.applicantId')} style={{ flex: 1 }}>
              <InputNumber style={{ width: '100%' }} min={1} precision={0} />
            </Form.Item>
            <Form.Item name="deptId" label={t('admin.deptId')} style={{ flex: 1 }}>
              <InputNumber style={{ width: '100%' }} min={1} precision={0} />
            </Form.Item>
          </Space>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="sealId"
              label={t('admin.seal.seal')}
              rules={[{ required: true, message: t('admin.seal.sealRequired') }]}
              style={{ flex: 1 }}
              extra={t('admin.seal.sealExtra')}
            >
              <Select
                placeholder={seals.length ? t('common.pleaseSelect') : t('admin.seal.noSeal')}
                options={seals.map((item) => ({ label: item.name, value: item.id }))}
              />
            </Form.Item>
            <Form.Item name="useTime" label={t('admin.seal.useTime')} style={{ flex: 1 }}>
              <DatePicker showTime style={{ width: '100%' }} format="YYYY-MM-DD HH:mm" />
            </Form.Item>
          </Space>
          <Form.Item
            name="reason"
            label={t('admin.seal.reason')}
            rules={[{ required: true, message: t('admin.seal.reasonRequired') }]}
          >
            <Input.TextArea rows={3} maxLength={512} showCount />
          </Form.Item>
          <Form.List name="files">
            {(fields, { add, remove }) => (
              <Space direction="vertical" size="small" style={{ width: '100%' }}>
                <Space>
                  <span>{t('admin.seal.filesTitle')}</span>
                  <Button size="small" onClick={() => add()}>
                    {t('admin.seal.addFile')}
                  </Button>
                </Space>
                {fields.map((field) => (
                  <Space key={field.key} size="small" align="baseline">
                    <Form.Item
                      name={[field.name, 'fileName']}
                      rules={[{ required: true, message: t('admin.seal.fileNameRequired') }]}
                    >
                      <Input
                        style={{ width: 260 }}
                        placeholder={t('admin.seal.fileName')}
                        maxLength={128}
                      />
                    </Form.Item>
                    <Form.Item name={[field.name, 'fileId']}>
                      <InputNumber
                        style={{ width: 160 }}
                        min={1}
                        precision={0}
                        placeholder={t('admin.seal.fileIdPlaceholder')}
                      />
                    </Form.Item>
                    <Button type="link" size="small" danger onClick={() => remove(field.name)}>
                      {t('admin.remove')}
                    </Button>
                  </Space>
                ))}
              </Space>
            )}
          </Form.List>
          <Form.Item name="remark" label={t('common.remark')} style={{ marginTop: 12 }}>
            <Input.TextArea rows={2} maxLength={255} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
