// 上传 / 检入弹窗：选择文件并填写变更说明

import { useEffect, useState } from 'react';
import { Form, Input, Modal, Upload, message } from 'antd';
import type { UploadFile } from 'antd';
import { checkIn, uploadVersion, type PdmDocument } from '../../api/document';
import { useI18n } from '../../i18n';

interface UploadModalProps {
  open: boolean;
  /** 目标文档 */
  document: PdmDocument | null;
  /** 上传=生成新草稿；检入=释放检出锁并生成新草稿 */
  mode: 'upload' | 'checkin';
  onCancel: () => void;
  onDone: () => void;
}

export default function UploadModal({ open, document, mode, onCancel, onDone }: UploadModalProps) {
  const { t } = useI18n();
  const [form] = Form.useForm<{ changeNote?: string }>();
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      form.resetFields();
      setFileList([]);
    }
  }, [open, form]);

  const handleOk = async () => {
    const file = fileList[0]?.originFileObj;
    if (!document || !file) {
      message.warning(t('doc.uploadNeedFile'));
      return;
    }
    const { changeNote } = await form.validateFields();
    setSubmitting(true);
    try {
      if (mode === 'checkin') {
        await checkIn(document.id, file, changeNote);
        message.success(t('doc.checkinDone'));
      } else {
        await uploadVersion(document.id, file, changeNote);
        message.success(t('doc.uploadDone'));
      }
      onDone();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title={mode === 'checkin' ? t('doc.checkinTitle') : t('doc.uploadTitle')}
      okText={t('common.submit')}
      confirmLoading={submitting}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
    >
      {document ? (
        <div style={{ marginBottom: 12, color: '#666' }}>
          {t('doc.targetDoc', { no: document.docNo, title: document.title })}
        </div>
      ) : null}
      <Upload.Dragger
        multiple={false}
        maxCount={1}
        fileList={fileList}
        beforeUpload={() => false}
        onChange={({ fileList: next }) => setFileList(next)}
      >
        <p className="ant-upload-text">{t('doc.dropHint')}</p>
        <p className="ant-upload-hint">{t('doc.dropNote')}</p>
      </Upload.Dragger>
      <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
        <Form.Item name="changeNote" label={t('doc.changeNote')}>
          <Input.TextArea
            rows={2}
            placeholder={t('doc.changeNotePlaceholder')}
            maxLength={500}
            showCount
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
