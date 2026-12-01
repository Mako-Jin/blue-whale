// 写信 / 回复 / 编辑草稿 弹窗。
//
// M1 起支持附件：文件先直传 `whale-file` 换 fileId，发信只传引用。
// 草稿仍**不保存附件**（`mail_draft` 不落附件引用），界面上明确提示，
// 避免用户存了草稿以为附件还在。

import {
  Alert,
  Button,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Tag,
  Typography,
  Upload,
  message as toast,
} from 'antd';
import { useEffect, useState } from 'react';
import {
  createDraft,
  removeDraft,
  sendMail,
  updateDraft,
  uploadAttachment,
  type MailAccount,
  type MailDraft,
  type MailMessage,
  type UploadedFile,
} from '../api/mail';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';

/** 邮箱格式（与后端 @Email 校验保持一致的宽松口径） */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** 写信表单值 */
interface ComposeFormValues {
  accountId: number;
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject?: string;
  body?: string;
}

/** 写信弹窗属性 */
interface ComposeModalProps {
  open: boolean;
  accounts: MailAccount[];
  defaultAccountId?: number;
  /** 编辑已有草稿 */
  draft?: MailDraft | null;
  /** 回复某封邮件（与 draft 互斥，draft 优先） */
  replyTo?: MailMessage | null;
  onClose: () => void;
  /** 发送或保存草稿成功后回调（用于刷新列表） */
  onChanged: () => void;
}

/**
 * 逗号分隔地址串转数组（草稿与回复场景用）。
 *
 * @param raw 地址串
 * @returns 地址数组
 */
function splitAddresses(raw?: string | null): string[] {
  if (!raw) {
    return [];
  }
  return raw
    .split(/[,;，；\s]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

/** 写信弹窗 */
export default function ComposeModal({
  open,
  accounts,
  defaultAccountId,
  draft,
  replyTo,
  onClose,
  onChanged,
}: ComposeModalProps) {
  const { t } = useI18n();
  const [form] = Form.useForm<ComposeFormValues>();
  const [sending, setSending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [attachmentFiles, setAttachmentFiles] = useState<UploadedFile[]>([]);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    setAttachmentFiles([]);
    if (draft) {
      form.setFieldsValue({
        accountId: draft.accountId,
        to: splitAddresses(draft.toAddrs),
        cc: splitAddresses(draft.ccAddrs),
        bcc: splitAddresses(draft.bccAddrs),
        subject: draft.subject ?? '',
        body: draft.bodyText ?? '',
      });
      return;
    }
    if (replyTo) {
      const quoted = replyTo.bodyText
        ? `\n\n${tt('compose.quoteHeader')}\n${replyTo.bodyText}`
        : '';
      form.setFieldsValue({
        accountId: replyTo ? (defaultAccountId ?? accounts[0]?.id) : undefined,
        to: splitAddresses(replyTo.fromAddr),
        cc: [],
        bcc: [],
        subject: replyTo.subject ? `Re: ${replyTo.subject}` : 'Re:',
        body: quoted,
      });
      return;
    }
    form.setFieldsValue({
      accountId: defaultAccountId ?? accounts[0]?.id,
      to: [],
      cc: [],
      bcc: [],
      subject: '',
      body: '',
    });
  }, [open, draft, replyTo, defaultAccountId, accounts, form]);

  /**
   * 读取当前表单值并裁剪空白。
   *
   * <p>校验失败返回 null：antd 已在字段下方给出提示，调用方不应再弹「发送失败」。</p>
   *
   * @returns 规整后的表单值；校验不通过时为 null
   */
  const readValues = async (): Promise<ComposeFormValues | null> => {
    let values: ComposeFormValues;
    try {
      values = await form.validateFields();
    } catch {
      return null;
    }
    return {
      ...values,
      to: (values.to ?? []).map((item) => item.trim()).filter(Boolean),
      cc: (values.cc ?? []).map((item) => item.trim()).filter(Boolean),
      bcc: (values.bcc ?? []).map((item) => item.trim()).filter(Boolean),
      subject: values.subject?.trim(),
      body: values.body ?? '',
    };
  };

  /** 选择文件后立即上传换取 fileId；返回 false 阻止 antd 自行发请求 */
  const handleBeforeUpload = (file: File): boolean => {
    void (async () => {
      setUploading(true);
      try {
        const uploaded = await uploadAttachment(file);
        setAttachmentFiles((prev) => [...prev, uploaded]);
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : tt('compose.msg.uploadFailed', { name: file.name }),
        );
      } finally {
        setUploading(false);
      }
    })();
    return false;
  };

  /** 保存草稿 */
  const handleSaveDraft = async () => {
    const values = await readValues();
    if (!values) {
      return;
    }
    setSaving(true);
    try {
      const payload = {
        accountId: values.accountId,
        subject: values.subject,
        to: values.to,
        cc: values.cc,
        bcc: values.bcc,
        bodyText: values.body,
      };
      if (draft) {
        await updateDraft(draft.id, payload);
      } else {
        await createDraft(payload);
      }
      toast.success(tt('compose.msg.draftSaved'));
      onChanged();
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tt('compose.msg.draftSaveFailed'));
    } finally {
      setSaving(false);
    }
  };

  /** 发送 */
  const handleSend = async () => {
    const values = await readValues();
    if (!values) {
      return;
    }
    setSending(true);
    try {
      await sendMail({
        accountId: values.accountId,
        to: values.to,
        cc: values.cc?.length ? values.cc : undefined,
        bcc: values.bcc?.length ? values.bcc : undefined,
        subject: values.subject,
        bodyText: values.body,
        attachments: attachmentFiles.length
          ? attachmentFiles.map((file) => ({
              fileId: file.id,
              fileName: file.originalName ?? file.fileName ?? 'attachment',
              contentType: file.contentType ?? undefined,
              sizeBytes: file.fileSize ?? undefined,
            }))
          : undefined,
      });
      if (draft) {
        // 草稿已发出，清掉本地副本；失败不影响发送结果，仅提示
        try {
          await removeDraft(draft.id);
        } catch {
          toast.warning(tt('compose.msg.draftCleanupFailed'));
        }
      }
      toast.success(tt('compose.msg.sent'));
      onChanged();
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tt('compose.msg.sendFailed'));
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal
      open={open}
      title={
        draft
          ? t('compose.title.edit')
          : replyTo
            ? t('compose.title.reply')
            : t('compose.title.new')
      }
      width={760}
      onCancel={onClose}
      maskClosable={false}
      footer={
        <Space>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button loading={saving} onClick={handleSaveDraft}>
            {t('compose.saveDraft')}
          </Button>
          <Button type="primary" loading={sending} onClick={handleSend}>
            {t('compose.send')}
          </Button>
        </Space>
      }
    >
      <Alert
        type="warning"
        showIcon
        style={{ marginBottom: 16 }}
        message={t('compose.notice.title')}
        description={t('compose.notice.desc')}
      />
      <Form form={form} layout="vertical" requiredMark={false}>
        <Form.Item
          name="accountId"
          label={t('compose.from')}
          rules={[{ required: true, message: t('compose.from.required') }]}
        >
          <Select
            placeholder={t('compose.from.placeholder')}
            options={accounts.map((item) => ({
              value: item.id,
              label: item.displayName ? `${item.displayName} <${item.email}>` : item.email,
            }))}
          />
        </Form.Item>
        <Form.Item
          name="to"
          label={t('compose.to')}
          rules={[
            { required: true, message: t('compose.to.required') },
            {
              validator: (_, value: string[] | undefined) => {
                const list = value ?? [];
                if (list.length === 0) {
                  return Promise.reject(new Error(t('compose.to.required')));
                }
                const bad = list.filter((item) => !EMAIL_PATTERN.test(item.trim()));
                return bad.length > 0
                  ? Promise.reject(
                      new Error(t('compose.to.invalid', { list: bad.join(t('common.listSep')) })),
                    )
                  : Promise.resolve();
              },
            },
          ]}
          tooltip={t('compose.to.tooltip')}
        >
          <Select
            mode="tags"
            placeholder="name@example.com"
            tokenSeparators={[',', ';', '，', '；']}
          />
        </Form.Item>
        <Space style={{ width: '100%' }} size={16}>
          <Form.Item name="cc" label={t('compose.cc')} style={{ flex: 1 }}>
            <Select
              mode="tags"
              placeholder={t('common.optional')}
              tokenSeparators={[',', ';', '，', '；']}
            />
          </Form.Item>
          <Form.Item name="bcc" label={t('compose.bcc')} style={{ flex: 1 }}>
            <Select
              mode="tags"
              placeholder={t('common.optional')}
              tokenSeparators={[',', ';', '，', '；']}
            />
          </Form.Item>
        </Space>
        <Form.Item name="subject" label={t('compose.subject')}>
          <Input placeholder={t('compose.subject.placeholder')} maxLength={512} />
        </Form.Item>
        <Form.Item name="body" label={t('compose.body')}>
          <Input.TextArea
            placeholder={t('compose.body.placeholder')}
            autoSize={{ minRows: 10, maxRows: 18 }}
          />
        </Form.Item>
        <Form.Item label={t('compose.attachment')} tooltip={t('compose.attachment.limit')}>
          <Space direction="vertical" size={8} style={{ width: '100%' }}>
            <Space wrap>
              <Upload multiple showUploadList={false} beforeUpload={handleBeforeUpload}>
                <Button loading={uploading}>{t('compose.attachment.add')}</Button>
              </Upload>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {t('compose.attachment.hint')}
              </Typography.Text>
            </Space>
            {attachmentFiles.length > 0 ? (
              <Space wrap size={4}>
                {attachmentFiles.map((file) => (
                  <Tag
                    key={file.id}
                    closable
                    onClose={() =>
                      setAttachmentFiles((prev) => prev.filter((item) => item.id !== file.id))
                    }
                  >
                    {file.originalName ?? file.fileName ?? t('compose.attachment.fallback')}
                  </Tag>
                ))}
              </Space>
            ) : null}
          </Space>
        </Form.Item>
      </Form>
    </Modal>
  );
}
