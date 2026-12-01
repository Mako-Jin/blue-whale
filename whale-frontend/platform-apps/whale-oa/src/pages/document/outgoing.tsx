// OA 公文 - 发文管理：拟稿、提交审核、审核、签发、下发、归档与附件下载
import { useCallback, useEffect, useState } from 'react';
import {
  App,
  Button,
  DatePicker,
  Descriptions,
  Drawer,
  Form,
  Input,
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
  auditOutgoingDoc,
  archiveOutgoingDoc,
  createOutgoingDoc,
  deleteOutgoingDoc,
  downloadDocAttachment,
  getOutgoingDoc,
  issueOutgoingDoc,
  listDocumentTemplates,
  pageOutgoingDocs,
  signOutgoingDoc,
  submitOutgoingDoc,
  updateOutgoingDoc,
  type OaDocAttachmentInput,
  type OaDocOutgoing,
  type OaDocOutgoingInput,
  type OaDocTemplate,
  type OaOutgoingStatus,
} from '../../api/document';
import type { UploadedFile } from '../../api/file';
import { uploadOaFile } from '../../api/file';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';
import { tt } from '../../i18n/t';

/** 发文状态文案 */
const STATUS_META: Record<OaOutgoingStatus, { labelKey: MessageKey; color: string }> = {
  DRAFT: { labelKey: 'dict.status.DRAFT', color: 'default' },
  PENDING: { labelKey: 'document.status.REVIEWING', color: 'processing' },
  APPROVED: { labelKey: 'dict.status.APPROVED', color: 'success' },
  REJECTED: { labelKey: 'dict.status.REJECTED', color: 'error' },
  SIGNED: { labelKey: 'document.status.SIGNED', color: 'blue' },
  ISSUED: { labelKey: 'document.status.ISSUED', color: 'cyan' },
  ARCHIVED: { labelKey: 'dict.status.ARCHIVED', color: 'purple' },
};

/** 文种选项 */
const DOC_TYPE_OPTIONS: { value: string; labelKey: MessageKey }[] = [
  { value: 'NOTICE', labelKey: 'dict.docKind.NOTICE' },
  { value: 'REQUEST', labelKey: 'dict.docKind.REQUEST' },
  { value: 'REPLY', labelKey: 'dict.docKind.REPLY' },
  { value: 'LETTER', labelKey: 'dict.docKind.LETTER' },
  { value: 'MINUTES', labelKey: 'dict.docKind.MINUTES' },
  { value: 'ANNOUNCEMENT', labelKey: 'dict.docKind.ANNOUNCEMENT' },
];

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

/** 发文表单值 */
interface OutgoingFormValues {
  title: string;
  docType: string;
  securityLevel: number;
  urgency: number;
  templateId?: number;
  mainRecipients?: string;
  copyRecipients?: string;
  content?: string;
  remark?: string;
}

/** 签发表单值 */
interface SignFormValues {
  signer?: string;
  signDate?: Dayjs;
}

/** 时间展示 */
function timeText(value?: string): string {
  return value ? value.replace('T', ' ').slice(0, 16) : '-';
}

/** 文种展示 */
function docTypeText(value?: string): string {
  const item = DOC_TYPE_OPTIONS.find((candidate) => candidate.value === value);
  return item ? tt(item.labelKey) : (value ?? '-');
}

export default function OutgoingDocPage() {
  const { message } = App.useApp();
  const { t } = useI18n();
  const [data, setData] = useState<OaDocOutgoing[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<OaOutgoingStatus | ''>('');
  const [docType, setDocType] = useState('');
  const [securityLevel, setSecurityLevel] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [templates, setTemplates] = useState<OaDocTemplate[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<OaDocOutgoing | null>(null);
  const [saving, setSaving] = useState(false);
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [form] = Form.useForm<OutgoingFormValues>();

  const [signTarget, setSignTarget] = useState<OaDocOutgoing | null>(null);
  const [signing, setSigning] = useState(false);
  const [signForm] = Form.useForm<SignFormValues>();

  const [detail, setDetail] = useState<OaDocOutgoing | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const canAdd = hasPermission('sys:oa:document:add');
  const canEdit = hasPermission('sys:oa:document:edit');
  const canDelete = hasPermission('sys:oa:document:delete');
  const canSubmit = hasPermission('sys:oa:document:submit');
  const canAudit = hasPermission('sys:oa:document:audit');
  const canSign = hasPermission('sys:oa:document:sign');
  const canArchive = hasPermission('sys:oa:document:archive');
  const canDownload = hasPermission('sys:oa:document:download');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageOutgoingDocs({
        current,
        size: 10,
        keyword: keyword.trim() || undefined,
        status: status || undefined,
        docType: docType || undefined,
        securityLevel,
      });
      setData(page.records);
      setTotal(page.total);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('document.outgoing.queryFailed'));
      setData([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [current, keyword, status, docType, securityLevel, message]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    listDocumentTemplates('OUTGOING')
      .then((list) => setTemplates(list.filter((item) => item.status === 'RELEASED')))
      .catch(() => setTemplates([]));
  }, []);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ docType: 'NOTICE', securityLevel: 2, urgency: 2 });
    setFileList([]);
    setModalOpen(true);
  };

  const openEdit = (record: OaDocOutgoing) => {
    setEditing(record);
    form.resetFields();
    form.setFieldsValue({
      title: record.title,
      docType: record.docType,
      securityLevel: record.securityLevel,
      urgency: record.urgency,
      templateId: record.templateId,
      mainRecipients: record.mainRecipients,
      copyRecipients: record.copyRecipients,
      content: record.content,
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
    const payload: OaDocOutgoingInput = {
      title: values.title.trim(),
      docType: values.docType,
      securityLevel: values.securityLevel,
      urgency: values.urgency,
      templateId: values.templateId,
      mainRecipients: values.mainRecipients?.trim() || undefined,
      copyRecipients: values.copyRecipients?.trim() || undefined,
      content: values.content,
      remark: values.remark?.trim() || undefined,
      attachments: collectAttachments(),
    };
    setSaving(true);
    try {
      if (editing) {
        await updateOutgoingDoc(editing.id, payload);
        message.success(t('document.outgoing.updated'));
      } else {
        await createOutgoingDoc(payload);
        message.success(t('document.outgoing.created'));
      }
      setModalOpen(false);
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('document.outgoing.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const runAction = async (action: () => Promise<OaDocOutgoing>, success: string) => {
    try {
      await action();
      message.success(success);
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('document.actionFailed'));
    }
  };

  const handleDelete = async (record: OaDocOutgoing) => {
    try {
      await deleteOutgoingDoc(record.id);
      message.success(t('document.outgoing.deleted'));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('document.outgoing.deleteFailed'));
    }
  };

  const openSign = (record: OaDocOutgoing) => {
    setSignTarget(record);
    signForm.resetFields();
    signForm.setFieldsValue({ signDate: dayjs() });
  };

  const handleSign = async () => {
    if (!signTarget) {
      return;
    }
    const values = await signForm.validateFields();
    setSigning(true);
    try {
      await signOutgoingDoc(signTarget.id, {
        signer: values.signer?.trim() || undefined,
        signDate: values.signDate?.format('YYYY-MM-DD'),
      });
      message.success(t('document.outgoing.signed'));
      setSignTarget(null);
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('document.outgoing.signFailed'));
    } finally {
      setSigning(false);
    }
  };

  const openDetail = async (record: OaDocOutgoing) => {
    try {
      const data = await getOutgoingDoc(record.id);
      setDetail(data);
      setDetailOpen(true);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('document.detailLoadFailed'));
    }
  };

  const downloadAttachment = async (
    record: OaDocOutgoing,
    attachmentId: number,
    fileName: string,
  ) => {
    try {
      await downloadDocAttachment('OUTGOING', record.id, attachmentId, fileName);
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : tt('document.attachmentDownloadFailed'),
      );
    }
  };

  const columns: TableProps<OaDocOutgoing>['columns'] = [
    { title: t('document.docNo'), dataIndex: 'docNo', key: 'docNo', width: 170 },
    { title: t('common.title'), dataIndex: 'title', key: 'title', ellipsis: true },
    {
      title: t('document.docKind'),
      dataIndex: 'docType',
      key: 'docType',
      width: 90,
      render: (value?: string) => docTypeText(value),
    },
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
      title: t('document.drafter'),
      dataIndex: 'drafterName',
      key: 'drafterName',
      width: 110,
      render: (value: string | undefined, record) => value ?? record.drafterId,
    },
    {
      title: t('document.mainRecipients'),
      dataIndex: 'mainRecipients',
      key: 'mainRecipients',
      width: 160,
      ellipsis: true,
      render: (value?: string) => value || '-',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: OaOutgoingStatus) => {
        const meta = STATUS_META[value] ?? { labelKey: value as MessageKey, color: 'default' };
        return <Tag color={meta.color}>{t(meta.labelKey)}</Tag>;
      },
    },
    {
      title: t('common.createTime'),
      dataIndex: 'createTime',
      key: 'createTime',
      width: 160,
      render: (value?: string) => timeText(value),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 260,
      render: (_value, record) => {
        const editable = record.status === 'DRAFT' || record.status === 'REJECTED';
        return (
          <Space size={4} wrap>
            <Button type="link" size="small" onClick={() => void openDetail(record)}>
              {t('common.detail')}
            </Button>
            {editable && canEdit ? (
              <Button type="link" size="small" onClick={() => openEdit(record)}>
                {t('common.edit')}
              </Button>
            ) : null}
            {editable && canSubmit ? (
              <Popconfirm
                title={t('document.outgoing.submitConfirm')}
                onConfirm={() =>
                  void runAction(
                    () => submitOutgoingDoc(record.id),
                    t('document.outgoing.submitted'),
                  )
                }
              >
                <Button type="link" size="small">
                  {t('common.submit')}
                </Button>
              </Popconfirm>
            ) : null}
            {record.status === 'PENDING' && canAudit ? (
              <>
                <Popconfirm
                  title={t('document.outgoing.auditConfirm')}
                  onConfirm={() =>
                    void runAction(
                      () => auditOutgoingDoc(record.id, true),
                      t('document.outgoing.audited'),
                    )
                  }
                >
                  <Button type="link" size="small">
                    {t('leave.approve')}
                  </Button>
                </Popconfirm>
                <Popconfirm
                  title={t('document.outgoing.rejectConfirm')}
                  onConfirm={() =>
                    void runAction(
                      () => auditOutgoingDoc(record.id, false),
                      tt('dict.status.REJECTED'),
                    )
                  }
                >
                  <Button type="link" size="small" danger>
                    {t('approval.reject')}
                  </Button>
                </Popconfirm>
              </>
            ) : null}
            {record.status === 'APPROVED' && canSign ? (
              <Button type="link" size="small" onClick={() => openSign(record)}>
                {t('document.outgoing.signTitle')}
              </Button>
            ) : null}
            {record.status === 'SIGNED' && canSign ? (
              <Popconfirm
                title={t('document.outgoing.issueConfirm')}
                onConfirm={() =>
                  void runAction(() => issueOutgoingDoc(record.id), t('document.outgoing.issued'))
                }
              >
                <Button type="link" size="small">
                  {t('document.status.ISSUED')}
                </Button>
              </Popconfirm>
            ) : null}
            {record.status === 'ISSUED' && canArchive ? (
              <Popconfirm
                title={t('document.archiveConfirm')}
                onConfirm={() =>
                  void runAction(
                    () => archiveOutgoingDoc(record.id),
                    t('document.outgoing.archived'),
                  )
                }
              >
                <Button type="link" size="small">
                  {t('document.archive')}
                </Button>
              </Popconfirm>
            ) : null}
            {editable && canDelete ? (
              <Popconfirm
                title={t('document.outgoing.deleteConfirm')}
                onConfirm={() => void handleDelete(record)}
              >
                <Button type="link" size="small" danger>
                  {t('common.delete')}
                </Button>
              </Popconfirm>
            ) : null}
          </Space>
        );
      },
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input
          allowClear
          placeholder={t('document.outgoing.keyword')}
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
            setStatus((value as OaOutgoingStatus) ?? '');
            setCurrent(1);
          }}
        />
        <Select
          allowClear
          placeholder={t('document.docKind')}
          style={{ width: 120 }}
          value={docType || undefined}
          options={DOC_TYPE_OPTIONS}
          onChange={(value) => {
            setDocType(value ?? '');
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
            {t('document.outgoing.new')}
          </Button>
        ) : null}
        <Button onClick={() => void load()}>{t('common.refresh')}</Button>
      </Space>
      <Table<OaDocOutgoing>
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
        title={editing ? t('document.outgoing.edit') : t('document.outgoing.new')}
        width={760}
        onOk={() => void handleSave()}
        confirmLoading={saving}
        onCancel={() => setModalOpen(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="title"
            label={t('document.outgoing.docTitle')}
            rules={[{ required: true, message: t('document.outgoing.docTitleRequired') }]}
          >
            <Input maxLength={255} />
          </Form.Item>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item name="docType" label={t('document.docKind')} style={{ flex: 1 }}>
              <Select options={DOC_TYPE_OPTIONS} />
            </Form.Item>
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
          </Space>
          <Form.Item name="templateId" label={t('document.template')}>
            <Select
              allowClear
              placeholder={t('document.selectOptional')}
              options={templates.map((item) => ({
                label: `${item.name}（v${item.version}）`,
                value: item.id,
              }))}
            />
          </Form.Item>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="mainRecipients"
              label={t('document.mainRecipients')}
              style={{ flex: 1 }}
            >
              <Input maxLength={512} placeholder={t('document.optional')} />
            </Form.Item>
            <Form.Item
              name="copyRecipients"
              label={t('document.copyRecipients')}
              style={{ flex: 1 }}
            >
              <Input maxLength={512} placeholder={t('document.optional')} />
            </Form.Item>
          </Space>
          <Form.Item name="content" label={t('document.body')}>
            <Input.TextArea rows={5} placeholder={t('document.optional')} />
          </Form.Item>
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
        open={signTarget !== null}
        title={t('document.outgoing.signTitle')}
        onOk={() => void handleSign()}
        confirmLoading={signing}
        onCancel={() => setSignTarget(null)}
        destroyOnClose
      >
        <Form form={signForm} layout="vertical">
          <Form.Item
            name="signer"
            label={t('document.signer')}
            extra={t('document.outgoing.signerHint')}
          >
            <Input maxLength={64} placeholder={t('document.optional')} />
          </Form.Item>
          <Form.Item name="signDate" label={t('document.signDate')}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
      <Drawer
        open={detailOpen}
        title={
          detail
            ? t('document.outgoing.detailWithNo', { no: detail.docNo })
            : t('document.outgoing.detail')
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
                { key: 'docNo', label: t('document.docNo'), children: detail.docNo },
                {
                  key: 'status',
                  label: t('common.status'),
                  children: STATUS_META[detail.status]
                    ? t(STATUS_META[detail.status].labelKey)
                    : detail.status,
                },
                { key: 'title', label: t('common.title'), children: detail.title, span: 2 },
                {
                  key: 'docType',
                  label: t('document.docKind'),
                  children: docTypeText(detail.docType),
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
                  key: 'drafter',
                  label: t('document.drafter'),
                  children: detail.drafterName ?? detail.drafterId,
                },
                {
                  key: 'template',
                  label: t('document.templateShort'),
                  children: detail.templateName || '-',
                },
                {
                  key: 'mainRecipients',
                  label: t('document.mainRecipients'),
                  children: detail.mainRecipients || '-',
                  span: 2,
                },
                {
                  key: 'copyRecipients',
                  label: t('document.copyRecipients'),
                  children: detail.copyRecipients || '-',
                  span: 2,
                },
                { key: 'signer', label: t('document.signer'), children: detail.signer || '-' },
                {
                  key: 'signDate',
                  label: t('document.signDate'),
                  children: detail.signDate || '-',
                },
                {
                  key: 'issuedAt',
                  label: t('document.issuedAt'),
                  children: timeText(detail.issuedAt),
                },
                {
                  key: 'approval',
                  label: t('document.approvalInstance'),
                  children: detail.approvalInstanceId ?? '-',
                },
                {
                  key: 'archive',
                  label: t('document.archiveItem'),
                  children: detail.archiveItemId || '-',
                  span: 2,
                },
                {
                  key: 'remark',
                  label: t('common.remark'),
                  children: detail.remark || '-',
                  span: 2,
                },
                {
                  key: 'content',
                  label: t('document.body'),
                  children: detail.content || '-',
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
