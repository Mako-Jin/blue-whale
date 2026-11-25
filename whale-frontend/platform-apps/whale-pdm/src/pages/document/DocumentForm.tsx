// 图文档新增/编辑弹窗：目录、编号、标题、类型、关联零件与说明

import { useEffect } from 'react';
import { Form, Input, Modal, Select, message } from 'antd';
import {
  createDocument,
  updateDocument,
  type DocumentInput,
  type DocType,
  type PdmDocument,
} from '../../api/document';
import { useI18n } from '../../i18n';
import { docTypeOptions, type FolderOption } from './utils';

interface DocumentFormProps {
  open: boolean;
  /** 编辑对象，为空表示新增 */
  initial: PdmDocument | null;
  /** 目录下拉选项 */
  folderOptions: FolderOption[];
  /** 新增时的默认目录 */
  defaultFolderId?: number;
  onCancel: () => void;
  onSaved: () => void;
}

export default function DocumentForm({
  open,
  initial,
  folderOptions,
  defaultFolderId,
  onCancel,
  onSaved,
}: DocumentFormProps) {
  const { t } = useI18n();
  const [form] = Form.useForm<DocumentInput>();

  useEffect(() => {
    if (!open) {
      return;
    }
    if (initial) {
      form.setFieldsValue({
        folderId: initial.folderId,
        docNo: initial.docNo,
        title: initial.title,
        docType: initial.docType,
        partNo: initial.partNo,
        description: initial.description,
        tags: initial.tags,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({ folderId: defaultFolderId, docType: 'DRAWING' });
    }
  }, [open, initial, defaultFolderId, form]);

  const handleOk = async () => {
    const values = await form.validateFields();
    if (initial) {
      await updateDocument(initial.id, values);
      message.success(t('doc.docUpdated'));
    } else {
      await createDocument(values);
      message.success(t('doc.docCreated'));
    }
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={initial ? t('doc.editDoc') : t('doc.newDoc')}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
      width={560}
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="folderId"
          label={t('doc.folder')}
          rules={[{ required: true, message: t('doc.folderRequired') }]}
        >
          <Select
            options={folderOptions}
            placeholder={t('doc.folderPlaceholder')}
            showSearch
            optionFilterProp="label"
          />
        </Form.Item>
        <Form.Item name="docNo" label={t('doc.docNo')}>
          <Input placeholder={t('doc.docNoPlaceholder')} disabled={Boolean(initial)} />
        </Form.Item>
        <Form.Item
          name="title"
          label={t('doc.docTitle')}
          rules={[{ required: true, message: t('doc.docTitleRequired') }]}
        >
          <Input placeholder={t('doc.docTitlePlaceholder')} maxLength={255} />
        </Form.Item>
        <Form.Item
          name="docType"
          label={t('doc.docType')}
          rules={[{ required: true, message: t('doc.docTypeRequired') }]}
        >
          <Select<DocType> options={docTypeOptions(t)} />
        </Form.Item>
        <Form.Item name="partNo" label={t('doc.partNo')}>
          <Input placeholder={t('doc.partNoPlaceholder')} maxLength={64} />
        </Form.Item>
        <Form.Item name="tags" label={t('doc.tags')}>
          <Input placeholder={t('doc.tagsPlaceholder')} maxLength={255} />
        </Form.Item>
        <Form.Item name="description" label={t('doc.description')}>
          <Input.TextArea
            rows={3}
            placeholder={t('doc.optionalPlaceholder')}
            maxLength={500}
            showCount
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
