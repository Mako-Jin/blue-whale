// 节点入口绑定弹窗：一个节点一个入口，重复保存即覆盖
//
// 入口地址由后端发布校验做协议/内网白名单；前端只做必填与长度提示。

import { App, Form, Input, Modal, Select, Switch } from 'antd';
import { useEffect, useState } from 'react';
import {
  saveNodeBinding,
  type EntryType,
  type NodeBindingSaveCommand,
  type NodeBindingView,
  type SceneNodeView,
} from '../api/scene';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';
import { tt } from '../i18n/t';

interface BindingFormModalProps {
  open: boolean;
  node: SceneNodeView | null;
  binding: NodeBindingView | null;
  onCancel: () => void;
  onSaved: () => void;
}

const ENTRY_TYPE_OPTIONS: Array<{ label: MessageKey; value: string }> = [
  { label: 'enum.entry.system', value: 'SYSTEM' },
  { label: 'enum.entry.page', value: 'PAGE' },
  { label: 'enum.entry.knowledge', value: 'KNOWLEDGE' },
  { label: 'enum.entry.external', value: 'EXTERNAL' },
];

export default function BindingFormModal({
  open,
  node,
  binding,
  onCancel,
  onSaved,
}: BindingFormModalProps) {
  const { t } = useI18n();
  const { message } = App.useApp();
  const [form] = Form.useForm<NodeBindingSaveCommand>();
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    form.setFieldsValue(
      binding
        ? {
            entryType: binding.entryType,
            targetPath: binding.targetPath,
            permissionCode: binding.permissionCode ?? undefined,
            enabled: binding.enabled ?? true,
          }
        : {
            entryType: 'SYSTEM' as EntryType,
            targetPath: '',
            permissionCode: undefined,
            enabled: true,
          },
    );
  }, [open, binding, form]);

  const handleOk = async () => {
    if (!node) {
      return;
    }
    const values = await form.validateFields();
    setSubmitting(true);
    try {
      await saveNodeBinding(node.id, values);
      message.success(tt('runtime.bindingSaved'));
      onSaved();
      onCancel();
    } catch (reason) {
      message.error(reason instanceof Error ? reason.message : tt('runtime.bindingSaveFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={node ? t('form.binding.titleFor', { name: node.name }) : t('form.binding.title')}
      open={open}
      confirmLoading={submitting}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form<NodeBindingSaveCommand> form={form} layout="vertical">
        <Form.Item
          name="entryType"
          label={t('form.binding.entryType')}
          rules={[{ required: true, message: t('form.binding.entryType.required') }]}
        >
          <Select options={ENTRY_TYPE_OPTIONS.map((item) => ({ ...item, label: t(item.label) }))} />
        </Form.Item>
        <Form.Item
          name="targetPath"
          label={t('form.binding.targetPath')}
          extra={t('form.binding.targetPath.extra')}
          rules={[
            { required: true, message: t('form.binding.targetPath.required') },
            { max: 512, message: t('form.binding.targetPath.max') },
          ]}
        >
          <Input placeholder={t('form.binding.targetPath.placeholder')} />
        </Form.Item>
        <Form.Item
          name="permissionCode"
          label={t('form.binding.permissionCode')}
          rules={[{ max: 128, message: t('form.binding.permissionCode.max') }]}
          extra={t('form.binding.permissionCode.extra')}
        >
          <Input placeholder="sys:oa:leave:list" />
        </Form.Item>
        <Form.Item name="enabled" label={t('form.binding.enabled')} valuePropName="checked">
          <Switch />
        </Form.Item>
      </Form>
    </Modal>
  );
}
