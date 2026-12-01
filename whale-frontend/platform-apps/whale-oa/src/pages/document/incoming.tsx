// OA 公文 - 收文管理：登记、批阅、转发、办结、归档与附件下载
import { useCallback, useEffect, useState } from 'react';
import {
  App,
  Button,
  DatePicker,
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
  Upload,
} from 'antd';
import type { TableProps, UploadFile, UploadProps } from 'antd';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import {
  archiveIncomingDoc,
  completeIncomingDoc,
  createIncomingDoc,
  deleteIncomingDoc,
  downloadDocAttachment,
  forwardIncomingDoc,
  getIncomingDoc,
  pageIncomingDocs,
  reviewIncomingDoc,
  updateIncomingDoc,
  type OaDocAttachmentInput,
  type OaDocIncoming,
  type OaDocIncomingInput,
  type OaIncomingStatus,
} from '../../api/document';
import type { UploadedFile } from '../../api/file';
import { uploadOaFile } from '../../api/file';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';
import type { MessageKey } from '../../i18n/messages';

/** 收文状态文案 */
const STATUS_META: Record<OaIncomingStatus, { labelKey: MessageKey; color: string }> = {
  REGISTERED: { labelKey: 'document.incomingStatus.REGISTERED', color: 'processing' },
  REVIEWED: { labelKey: 'document.incomingStatus.REVIEWED', color: 'blue' },
  FORWARDED: { labelKey: 'document.incomingStatus.FORWARDED', color: 'cyan' },
  COMPLETED: { labelKey: 'document.incomingStatus.COMPLETED', color: 'success' },
  ARCHIVED: { labelKey: 'dict.status.ARCHIVED', color: 'purple' },
};

/** 密级文案 */
const SECURITY_META: Record<number, { labelKey: MessageKey; color: string }> = {
  1: { labelKey: 'dict.security.1', color: 'default' },
  2: { labelKey: 'dict.security.2', color: 'blue' },
  3: { labelKey: 'dict.security.3', color: 'red' },
};

/** 紧急度文案 */
const URGENCY_META: Record<number, { labelKey: MessageKey; color: string }> = {
  1: { labelKey: 'dict.urgency.1', color: 'default' },
  2: { labelKey: 'dict.urgency.2', color: 'orange' },
  3: { labelKey: 'dict.urgency.3', color: 'red' },
};

/** 单笔附件上限 */
const MAX_ATTACHMENTS = 5;

/** 单个附件大小上限：20MB */
const MAX_ATTACHMENT_SIZE = 20 * 1024 * 1024;

/** 收文登记表单值 */
interface IncomingFormValues {
  sourceUnit: string;
  sourceNo?: string;
  title: string;
  securityLevel: number;
  urgency: number;
  receivedDate?: Dayjs;
  dueDate?: Dayjs;
  remark?: string;
}

/** 批阅表单值 */
interface ReviewFormValues {
  instruction: string;
  assigneeId?: number;
  assigneeName?: string;
}

/** 转发表单值 */
interface ForwardFormValues {
  assigneeId?: number;
  assigneeName?: string;
  remark?: string;
}

/** 时间展示 */
function timeText(value?: string): string {
  return value ? value.replace('T', ' ').slice(0, 16) : '-';
}

export default function IncomingDocPage() {
  const { message } = App.useApp();
  const { t } = useI18n();
  const [data, setData] = useState<OaDocIncoming[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<OaIncomingStatus | ''>('');
  const [securityLevel, setSecurityLevel] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<OaDocIncoming | null>(null);
  const [saving, setSaving] = useState(false);
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [form] = Form.useForm<IncomingFormValues>();

  const [reviewTarget, setReviewTarget] = useState<OaDocIncoming | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [reviewForm] = Form.useForm<ReviewFormValues>();

  const [forwardTarget, setForwardTarget] = useState<OaDocIncoming | null>(null);
  const [forwarding, setForwarding] = useState(false);
  const [forwardForm] = Form.useForm<ForwardFormValues>();

  const [detail, setDetail] = useState<OaDocIncoming | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const canAdd = hasPermission('sys:oa:document:add');
  const canEdit = hasPermission('sys:oa:document:edit');
  const canDelete = hasPermission('sys:oa:document:delete');
  const canHandle = hasPermission('sys:oa:document:incoming');
  const canArchive = hasPermission('sys:oa:document:archive');
  const canDownload = hasPermission('sys:oa:document:download');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageIncomingDocs({
        current,
        size: 10,
        keyword: keyword.trim() || undefined,
        status: status || undefined,
        securityLevel,
      });
      setData(page.records);
      setTotal(page.total);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('document.incoming.queryFailed'));
      setData([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [current, keyword, status, securityLevel, message]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      securityLevel: 2,
      urgency: 2,
      receivedDate: dayjs(),
    });
    setFileList([]);
    setModalOpen(true);
  };

  const openEdit = (record: OaDocIncoming) => {
    setEditing(record);
    form.resetFields();
    form.setFieldsValue({
      sourceUnit: record.sourceUnit,
      sourceNo: record.sourceNo,
      title: record.title,
      securityLevel: record.securityLevel,
      urgency: record.urgency,
      receivedDate: record.receivedDate ? dayjs(record.receivedDate) : undefined,
      dueDate: record.dueDate ? dayjs(record.dueDate) : undefined,
      remark: record.remark,
    });
    setFileList(
      (record.attachments ?? []).map((attachment) => ({
        uid: `ref-${attachment.id}`,
        name: attachment.fileName ?? String(attachment.fileId),
        status: 'done',
        response: {
          id: attachment.fileId,
          fileName: attachment.fileName ?? String(attachment.fileId),
          fileSize: attachment.fileSize,
          contentType: attachment.contentType,
        } satisfies UploadedFile,
      })),
    );
    setModalOpen(true);
  };

  const beforeUpload: UploadProps['beforeUpload'] = (file) => {
    if (file.size > MAX_ATTACHMENT_SIZE) {
      message.error(t('document.attachmentTooLarge'));
      return Upload.LIST_IGNORE;
    }
    return true;
  };

  const customUpload: UploadProps['customRequest'] = (options) => {
    const file = options.file as unknown as File & { uid: string };
    void (async () => {
      try {
        const uploaded = await uploadOaFile(file);
        setFileList((prev) =>
          prev.map((item) =>
            item.uid === file.uid ? { ...item, status: 'done', response: uploaded } : item,
          ),
        );
        options.onSuccess?.(uploaded);
      } catch (error) {
        setFileList((prev) => prev.filter((item) => item.uid !== file.uid));
        options.onError?.(error instanceof Error ? error : new Error(t('document.uploadFailed')));
        message.error(
          error instanceof Error ? error.message : tt('document.attachmentUploadFailed'),
        );
      }
    })();
  };

  const handleFileListChange: UploadProps['onChange'] = ({ fileList: next }) => {
    setFileList((prev) =>
      next.map((item) => {
        const previous = prev.find((candidate) => candidate.uid === item.uid);
        return previous?.response ? { ...item, response: previous.response } : item;
      }),
    );
  };

  const collectAttachments = (): OaDocAttachmentInput[] => {
    const done = fileList.filter((item) => item.status === 'done');
    return done.flatMap((item) => {
      const response = item.response as UploadedFile | undefined;
      if (typeof response?.id !== 'number') {
        return [];
      }
      return [
        {
          fileId: response.id,
          fileName: response.fileName ?? item.name,
          fileSize: response.fileSize,
          contentType: response.contentType,
        },
      ];
    });
  };

  const handleSave = async () => {
    const values = await form.validateFields();
    if (fileList.some((item) => item.status === 'uploading')) {
      message.warning(t('document.attachmentUploading'));
      return;
    }
    const payload: OaDocIncomingInput = {
      sourceUnit: values.sourceUnit.trim(),
      sourceNo: values.sourceNo?.trim() || undefined,
      title: values.title.trim(),
      securityLevel: values.securityLevel,
      urgency: values.urgency,
      receivedDate: values.receivedDate?.format('YYYY-MM-DD'),
      dueDate: values.dueDate?.format('YYYY-MM-DD'),
      remark: values.remark?.trim() || undefined,
      attachments: collectAttachments(),
    };
    setSaving(true);
    try {
      if (editing) {
        await updateIncomingDoc(editing.id, payload);
        message.success(t('document.incoming.updated'));
      } else {
        await createIncomingDoc(payload);
        message.success(t('document.incoming.created'));
      }
      setModalOpen(false);
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('document.incoming.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (record: OaDocIncoming) => {
    try {
      await deleteIncomingDoc(record.id);
      message.success(t('document.incoming.deleted'));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('document.incoming.deleteFailed'));
    }
  };

  const runAction = async (action: () => Promise<OaDocIncoming>, success: string) => {
    try {
      await action();
      message.success(success);
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('document.actionFailed'));
    }
  };

  const openReview = (record: OaDocIncoming) => {
    setReviewTarget(record);
    reviewForm.resetFields();
    reviewForm.setFieldsValue({
      instruction: record.instruction,
      assigneeId: record.assigneeId,
      assigneeName: record.assigneeName,
    });
  };

  const handleReview = async () => {
    if (!reviewTarget) {
      return;
    }
    const values = await reviewForm.validateFields();
    setReviewing(true);
    try {
      await reviewIncomingDoc(reviewTarget.id, {
        instruction: values.instruction.trim(),
        assigneeId: values.assigneeId,
        assigneeName: values.assigneeName?.trim() || undefined,
      });
      message.success(t('document.incoming.reviewed'));
      setReviewTarget(null);
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('document.incoming.reviewFailed'));
    } finally {
      setReviewing(false);
    }
  };

  const openForward = (record: OaDocIncoming) => {
    setForwardTarget(record);
    forwardForm.resetFields();
    forwardForm.setFieldsValue({
      assigneeId: record.assigneeId,
      assigneeName: record.assigneeName,
    });
  };

  const handleForward = async () => {
    if (!forwardTarget) {
      return;
    }
    const values = await forwardForm.validateFields();
    setForwarding(true);
    try {
      await forwardIncomingDoc(forwardTarget.id, {
        assigneeId: values.assigneeId,
        assigneeName: values.assigneeName?.trim() || undefined,
        remark: values.remark?.trim() || undefined,
      });
      message.success(t('document.incoming.forwarded'));
      setForwardTarget(null);
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('document.incoming.forwardFailed'));
    } finally {
      setForwarding(false);
    }
  };

  const openDetail = async (record: OaDocIncoming) => {
    try {
      const detailData = await getIncomingDoc(record.id);
      setDetail(detailData);
      setDetailOpen(true);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('document.detailLoadFailed'));
    }
  };

  const downloadAttachment = async (
    record: OaDocIncoming,
    attachmentId: number,
    fileName: string,
  ) => {
    try {
      await downloadDocAttachment('INCOMING', record.id, attachmentId, fileName);
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : tt('document.attachmentDownloadFailed'),
      );
    }
  };

  const columns: TableProps<OaDocIncoming>['columns'] = [
    { title: t('document.incomingNo'), dataIndex: 'incomingNo', key: 'incomingNo', width: 170 },
    {
      title: t('document.incoming.sourceUnit'),
      dataIndex: 'sourceUnit',
      key: 'sourceUnit',
      width: 140,
      ellipsis: true,
    },
    {
      title: t('document.incoming.sourceNo'),
      dataIndex: 'sourceNo',
      key: 'sourceNo',
      width: 140,
      render: (value?: string) => value || '-',
    },
    { title: t('common.title'), dataIndex: 'title', key: 'title', ellipsis: true },
    {
      title: t('document.security'),
      dataIndex: 'securityLevel',
      key: 'securityLevel',
      width: 80,
      render: (value: number) => {
        const meta = SECURITY_META[value] ?? {
          labelKey: String(value) as MessageKey,
          color: 'default',
        };
        return <Tag color={meta.color}>{t(meta.labelKey)}</Tag>;
      },
    },
    {
      title: t('document.urgency'),
      dataIndex: 'urgency',
      key: 'urgency',
      width: 90,
      render: (value: number) => {
        const meta = URGENCY_META[value] ?? {
          labelKey: String(value) as MessageKey,
          color: 'default',
        };
        return <Tag color={meta.color}>{t(meta.labelKey)}</Tag>;
      },
    },
    {
      title: t('document.incoming.receivedDate'),
      dataIndex: 'receivedDate',
      key: 'receivedDate',
      width: 110,
      render: (value?: string) => value || '-',
    },
    {
      title: t('document.incoming.assignee'),
      dataIndex: 'assigneeName',
      key: 'assigneeName',
      width: 110,
      render: (value: string | undefined, record) => value ?? record.assigneeId ?? '-',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: OaIncomingStatus) => {
        const meta = STATUS_META[value] ?? { labelKey: value as MessageKey, color: 'default' };
        return <Tag color={meta.color}>{t(meta.labelKey)}</Tag>;
      },
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 240,
      render: (_value, record) => (
        <Space size={4} wrap>
          <Button type="link" size="small" onClick={() => void openDetail(record)}>
            {t('common.detail')}
          </Button>
          {record.status === 'REGISTERED' && canEdit ? (
            <Button type="link" size="small" onClick={() => openEdit(record)}>
              {t('common.edit')}
            </Button>
          ) : null}
          {record.status === 'REGISTERED' && canHandle ? (
            <Button type="link" size="small" onClick={() => openReview(record)}>
              {t('document.incoming.review')}
            </Button>
          ) : null}
          {record.status === 'REVIEWED' && canHandle ? (
            <Button type="link" size="small" onClick={() => openForward(record)}>
              {t('document.incoming.forward')}
            </Button>
          ) : null}
          {record.status === 'FORWARDED' && canHandle ? (
            <Popconfirm
              title={t('document.incoming.completeConfirm')}
              onConfirm={() =>
                void runAction(
                  () => completeIncomingDoc(record.id),
                  t('document.incoming.completed'),
                )
              }
            >
              <Button type="link" size="small">
                {t('document.incoming.complete')}
              </Button>
            </Popconfirm>
          ) : null}
          {record.status === 'COMPLETED' && canArchive ? (
            <Popconfirm
              title={t('document.archiveConfirm')}
              onConfirm={() =>
                void runAction(() => archiveIncomingDoc(record.id), t('document.incoming.archived'))
              }
            >
              <Button type="link" size="small">
                {t('document.archive')}
              </Button>
            </Popconfirm>
          ) : null}
          {record.status === 'REGISTERED' && canDelete ? (
            <Popconfirm
              title={t('document.incoming.deleteConfirm')}
              onConfirm={() => void handleDelete(record)}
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
        <Input
          allowClear
          placeholder={t('document.incoming.keyword')}
          style={{ width: 220 }}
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
            setStatus((value as OaIncomingStatus) ?? '');
            setCurrent(1);
          }}
        />
        <Select
          allowClear
          placeholder={t('document.security')}
          style={{ width: 110 }}
          value={securityLevel}
          options={Object.entries(SECURITY_META).map(([value, meta]) => ({
            label: t(meta.labelKey),
            value: Number(value),
          }))}
          onChange={(value) => {
            setSecurityLevel(value);
            setCurrent(1);
          }}
        />
        {canAdd ? (
          <Button type="primary" onClick={openCreate}>
            {t('document.incoming.new')}
          </Button>
        ) : null}
        <Button onClick={() => void load()}>{t('common.refresh')}</Button>
      </Space>
      <Table<OaDocIncoming>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        scroll={{ x: 1500 }}
        pagination={{
          current,
          pageSize: 10,
          total,
          onChange: (page) => setCurrent(page),
        }}
      />
      <Modal
        open={modalOpen}
        title={editing ? t('document.incoming.edit') : t('document.incoming.new')}
        width={760}
        onOk={() => void handleSave()}
        confirmLoading={saving}
        onCancel={() => setModalOpen(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="sourceUnit"
              label={t('document.incoming.sourceUnit')}
              style={{ flex: 1 }}
              rules={[{ required: true, message: t('document.incoming.sourceUnitRequired') }]}
            >
              <Input maxLength={128} />
            </Form.Item>
            <Form.Item name="sourceNo" label={t('document.incoming.sourceNo')} style={{ flex: 1 }}>
              <Input maxLength={128} placeholder={t('document.optional')} />
            </Form.Item>
          </Space>
          <Form.Item
            name="title"
            label={t('document.outgoing.docTitle')}
            rules={[{ required: true, message: t('document.outgoing.docTitleRequired') }]}
          >
            <Input maxLength={255} />
          </Form.Item>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item name="securityLevel" label={t('document.security')} style={{ flex: 1 }}>
              <Select
                options={Object.entries(SECURITY_META).map(([value, meta]) => ({
                  label: t(meta.labelKey),
                  value: Number(value),
                }))}
              />
            </Form.Item>
            <Form.Item name="urgency" label={t('document.urgency')} style={{ flex: 1 }}>
              <Select
                options={Object.entries(URGENCY_META).map(([value, meta]) => ({
                  label: t(meta.labelKey),
                  value: Number(value),
                }))}
              />
            </Form.Item>
            <Form.Item
              name="receivedDate"
              label={t('document.incoming.receivedDate')}
              style={{ flex: 1 }}
            >
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="dueDate" label={t('document.incoming.dueDate')} style={{ flex: 1 }}>
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
          </Space>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea
              rows={2}
              maxLength={255}
              showCount
              placeholder={t('document.optional')}
            />
          </Form.Item>
          <Form.Item label={t('common.attachment')} extra={t('document.attachmentLimit')}>
            <Upload
              multiple
              maxCount={MAX_ATTACHMENTS}
              fileList={fileList}
              beforeUpload={beforeUpload}
              customRequest={customUpload}
              onChange={handleFileListChange}
              onRemove={(file) => {
                setFileList((prev) => prev.filter((item) => item.uid !== file.uid));
                return true;
              }}
            >
              <Button>{t('document.selectFile')}</Button>
            </Upload>
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={reviewTarget !== null}
        title={t('document.incoming.reviewTitle')}
        onOk={() => void handleReview()}
        confirmLoading={reviewing}
        onCancel={() => setReviewTarget(null)}
        destroyOnClose
      >
        <Form form={reviewForm} layout="vertical">
          <Form.Item
            name="instruction"
            label={t('document.incoming.instruction')}
            rules={[{ required: true, message: t('document.incoming.instructionRequired') }]}
          >
            <Input.TextArea rows={4} maxLength={1024} showCount />
          </Form.Item>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="assigneeId"
              label={t('document.incoming.assigneeId')}
              style={{ flex: 1 }}
            >
              <InputNumber
                style={{ width: '100%' }}
                min={1}
                precision={0}
                placeholder={t('document.optional')}
              />
            </Form.Item>
            <Form.Item
              name="assigneeName"
              label={t('document.incoming.assigneeName')}
              style={{ flex: 1 }}
            >
              <Input maxLength={64} placeholder={t('document.optional')} />
            </Form.Item>
          </Space>
        </Form>
      </Modal>
      <Modal
        open={forwardTarget !== null}
        title={t('document.incoming.forwardTitle')}
        onOk={() => void handleForward()}
        confirmLoading={forwarding}
        onCancel={() => setForwardTarget(null)}
        destroyOnClose
      >
        <Form form={forwardForm} layout="vertical">
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="assigneeId"
              label={t('document.incoming.assigneeId')}
              style={{ flex: 1 }}
            >
              <InputNumber
                style={{ width: '100%' }}
                min={1}
                precision={0}
                placeholder={t('document.optional')}
              />
            </Form.Item>
            <Form.Item
              name="assigneeName"
              label={t('document.incoming.assigneeName')}
              style={{ flex: 1 }}
            >
              <Input maxLength={64} placeholder={t('document.optional')} />
            </Form.Item>
          </Space>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea
              rows={2}
              maxLength={255}
              showCount
              placeholder={t('document.optional')}
            />
          </Form.Item>
        </Form>
      </Modal>
      <Drawer
        open={detailOpen}
        title={
          detail
            ? t('document.incoming.detailWithNo', { no: detail.incomingNo })
            : t('document.incoming.detail')
        }
        width={720}
        onClose={() => setDetailOpen(false)}
      >
        {detail ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Descriptions
              column={2}
              size="small"
              bordered
              items={[
                { key: 'incomingNo', label: t('document.incomingNo'), children: detail.incomingNo },
                {
                  key: 'status',
                  label: t('common.status'),
                  children: STATUS_META[detail.status]
                    ? t(STATUS_META[detail.status].labelKey)
                    : detail.status,
                },
                { key: 'title', label: t('common.title'), children: detail.title, span: 2 },
                {
                  key: 'sourceUnit',
                  label: t('document.incoming.sourceUnit'),
                  children: detail.sourceUnit,
                },
                {
                  key: 'sourceNo',
                  label: t('document.incoming.sourceNo'),
                  children: detail.sourceNo || '-',
                },
                {
                  key: 'securityLevel',
                  label: t('document.security'),
                  children: SECURITY_META[detail.securityLevel]
                    ? t(SECURITY_META[detail.securityLevel].labelKey)
                    : detail.securityLevel,
                },
                {
                  key: 'urgency',
                  label: t('document.urgency'),
                  children: URGENCY_META[detail.urgency]
                    ? t(URGENCY_META[detail.urgency].labelKey)
                    : detail.urgency,
                },
                {
                  key: 'receivedDate',
                  label: t('document.incoming.receivedDate'),
                  children: detail.receivedDate || '-',
                },
                {
                  key: 'dueDate',
                  label: t('document.incoming.dueDate'),
                  children: detail.dueDate || '-',
                },
                {
                  key: 'assignee',
                  label: t('document.incoming.assignee'),
                  children: detail.assigneeName ?? detail.assigneeId ?? '-',
                },
                {
                  key: 'handledAt',
                  label: t('document.incoming.completedAt'),
                  children: timeText(detail.handledAt),
                },
                {
                  key: 'archive',
                  label: t('document.archiveItem'),
                  children: detail.archiveItemId || '-',
                  span: 2,
                },
                {
                  key: 'instruction',
                  label: t('document.incoming.instruction'),
                  children: detail.instruction || '-',
                  span: 2,
                },
                {
                  key: 'remark',
                  label: t('common.remark'),
                  children: detail.remark || '-',
                  span: 2,
                },
              ]}
            />
            <div>
              <div style={{ fontWeight: 600, marginBottom: 8 }}>{t('common.attachment')}</div>
              {detail.attachments && detail.attachments.length > 0 ? (
                <Space direction="vertical" size={6}>
                  {detail.attachments.map((attachment) => (
                    <Space key={attachment.id} size={8}>
                      <span>{attachment.fileName ?? attachment.fileId}</span>
                      {canDownload ? (
                        <Button
                          type="link"
                          size="small"
                          onClick={() =>
                            void downloadAttachment(
                              detail,
                              attachment.id,
                              attachment.fileName ?? String(attachment.fileId),
                            )
                          }
                        >
                          {t('common.download')}
                        </Button>
                      ) : null}
                    </Space>
                  ))}
                </Space>
              ) : (
                <span style={{ color: '#999' }}>{t('document.noAttachment')}</span>
              )}
            </div>
            <div>
              <div style={{ fontWeight: 600, marginBottom: 8 }}>{t('document.archive')}</div>
              {detail.archiveRef ? (
                <Descriptions
                  column={2}
                  size="small"
                  bordered
                  items={[
                    {
                      key: 'status',
                      label: t('document.archiveStatus'),
                      children: detail.archiveRef.status,
                    },
                    {
                      key: 'item',
                      label: t('document.archiveItem'),
                      children: detail.archiveRef.archiveItemId || '-',
                    },
                    {
                      key: 'source',
                      label: t('document.sourceId'),
                      children: detail.archiveRef.sourceId || '-',
                    },
                    {
                      key: 'pushedAt',
                      label: t('document.pushedAt'),
                      children: timeText(detail.archiveRef.pushedAt),
                    },
                    {
                      key: 'error',
                      label: t('document.failureReason'),
                      children: detail.archiveRef.errorMessage || '-',
                      span: 2,
                    },
                  ]}
                />
              ) : (
                <span style={{ color: '#999' }}>{t('document.notArchived')}</span>
              )}
            </div>
          </Space>
        ) : null}
      </Drawer>
    </Space>
  );
}
