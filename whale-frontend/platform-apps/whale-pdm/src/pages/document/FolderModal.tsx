// 目录新增/编辑弹窗：名称、上级目录、类型与排序

import { useEffect } from 'react';
import { Form, Input, InputNumber, Modal, Select, message } from 'antd';
import { createFolder, updateFolder, type DocFolder, type FolderInput } from '../../api/document';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';
import type { FolderOption } from './utils';

/** 目录类型 → 词条键（模块级只存键，渲染期现翻） */
const FOLDER_TYPE_LABEL_KEYS: Record<string, MessageKey> = {
  PRODUCT: 'doc.folderTypeProduct',
  PROJECT: 'doc.folderTypeProject',
  DOC_TYPE: 'doc.folderTypeDocType',
  CUSTOM: 'doc.folderTypeCustom',
};

interface FolderModalProps {
  open: boolean;
  /** 编辑对象，为空表示新增 */
  initial: DocFolder | null;
  /** 新增时的默认上级目录（0 表示根） */
  defaultParentId?: number;
  /** 可选上级目录（编辑时排除自身及其子孙） */
  parentOptions: FolderOption[];
  onCancel: () => void;
  onSaved: () => void;
}

export default function FolderModal({
  open,
  initial,
  defaultParentId,
  parentOptions,
  onCancel,
  onSaved,
}: FolderModalProps) {
  const { t } = useI18n();
  const [form] = Form.useForm<FolderInput>();
  const folderTypeOptions = Object.entries(FOLDER_TYPE_LABEL_KEYS).map(([value, key]) => ({
    value,
    label: t(key),
  }));

  useEffect(() => {
    if (!open) {
      return;
    }
    if (initial) {
      form.setFieldsValue({
        parentId: initial.parentId,
        name: initial.name,
        folderType: initial.folderType,
        sortNo: initial.sortNo,
        remark: initial.remark,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({ parentId: defaultParentId ?? 0, folderType: 'CUSTOM', sortNo: 0 });
    }
  }, [open, initial, defaultParentId, form]);

  const handleOk = async () => {
    const values = await form.validateFields();
    if (initial) {
      await updateFolder(initial.id, values);
      message.success(t('doc.folderUpdated'));
    } else {
      await createFolder(values);
      message.success(t('doc.folderCreated'));
    }
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={initial ? t('doc.editFolder') : t('doc.newFolder')}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form form={form} layout="vertical">
        <Form.Item name="parentId" label={t('doc.parentFolder')}>
          <Select
            options={[{ value: 0, label: t('doc.rootFolder') }, ...parentOptions]}
            placeholder={t('doc.parentPlaceholder')}
            showSearch
            optionFilterProp="label"
          />
        </Form.Item>
        <Form.Item
          name="name"
          label={t('doc.folderName')}
          rules={[{ required: true, message: t('doc.folderNameRequired') }]}
        >
          <Input placeholder={t('doc.folderNamePlaceholder')} maxLength={128} />
        </Form.Item>
        <Form.Item name="folderType" label={t('doc.folderType')}>
          <Select options={folderTypeOptions} />
        </Form.Item>
        <Form.Item name="sortNo" label={t('doc.sortNo')}>
          <InputNumber min={0} max={9999} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} placeholder={t('doc.optionalPlaceholder')} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
