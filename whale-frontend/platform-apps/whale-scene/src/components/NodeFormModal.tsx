// 场景节点编辑弹窗：新增 / 编辑区域、建筑、入口节点
//
// 坐标 x / y 取值 0–1000，由 2D 地图按百分比渲染；z 为 M3 3D 增强字段，
// M2 界面不暴露，避免用户录入无消费方的数据。

import { App, Form, Input, InputNumber, Modal, Select } from 'antd';
import { useEffect, useState } from 'react';
import {
  createSceneNode,
  updateSceneNode,
  type SceneNodeSaveCommand,
  type SceneNodeType,
  type SceneNodeView,
  type SceneView,
} from '../api/scene';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';
import { tt } from '../i18n/t';

interface NodeFormModalProps {
  open: boolean;
  scene: SceneView;
  nodes: SceneNodeView[];
  node: SceneNodeView | null;
  onCancel: () => void;
  onSaved: () => void;
}

const NODE_TYPE_OPTIONS: Array<{ label: MessageKey; value: string }> = [
  { label: 'enum.node.region', value: 'REGION' },
  { label: 'enum.node.building', value: 'BUILDING' },
  { label: 'enum.node.entrance', value: 'ENTRANCE' },
];

export default function NodeFormModal({
  open,
  scene,
  nodes,
  node,
  onCancel,
  onSaved,
}: NodeFormModalProps) {
  const { t } = useI18n();
  const { message } = App.useApp();
  const [form] = Form.useForm<SceneNodeSaveCommand>();
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    form.setFieldsValue(
      node
        ? {
            nodeKey: node.nodeKey,
            parentKey: node.parentKey ?? undefined,
            nodeType: node.nodeType,
            name: node.name,
            icon: node.icon ?? undefined,
            x: node.x ?? undefined,
            y: node.y ?? undefined,
            sortNo: node.sortNo ?? 0,
          }
        : {
            nodeKey: '',
            parentKey: undefined,
            nodeType: 'REGION' as SceneNodeType,
            name: '',
            icon: undefined,
            x: 500,
            y: 500,
            sortNo: 0,
          },
    );
  }, [open, node, form]);

  const handleOk = async () => {
    const values = await form.validateFields();
    setSubmitting(true);
    try {
      if (node) {
        await updateSceneNode(scene.id, node.id, values);
        message.success(tt('runtime.nodeUpdated'));
      } else {
        await createSceneNode(scene.id, values);
        message.success(tt('runtime.nodeCreated'));
      }
      onSaved();
      onCancel();
    } catch (reason) {
      message.error(reason instanceof Error ? reason.message : tt('runtime.nodeSaveFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  const parentOptions = nodes
    .filter((item) => item.nodeKey !== node?.nodeKey)
    .map((item) => ({
      label: t('form.node.parentOption', { name: item.name, key: item.nodeKey }),
      value: item.nodeKey,
    }));

  return (
    <Modal
      title={node ? t('form.node.editTitle', { name: node.name }) : t('form.node.addTitle')}
      open={open}
      confirmLoading={submitting}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form<SceneNodeSaveCommand> form={form} layout="vertical">
        <Form.Item
          name="nodeKey"
          label={t('form.node.nodeKey')}
          rules={[
            { required: true, message: t('form.node.nodeKey.required') },
            { max: 64, message: t('form.node.nodeKey.max') },
          ]}
        >
          <Input placeholder={t('form.node.nodeKey.placeholder')} />
        </Form.Item>
        <Form.Item name="parentKey" label={t('form.node.parentKey')}>
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            options={parentOptions}
            placeholder={t('form.node.parentKey.placeholder')}
          />
        </Form.Item>
        <Form.Item
          name="nodeType"
          label={t('form.node.nodeType')}
          rules={[{ required: true, message: t('form.node.nodeType.required') }]}
        >
          <Select options={NODE_TYPE_OPTIONS.map((item) => ({ ...item, label: t(item.label) }))} />
        </Form.Item>
        <Form.Item
          name="name"
          label={t('form.node.name')}
          rules={[
            { required: true, message: t('form.node.name.required') },
            { max: 64, message: t('form.node.name.max') },
          ]}
        >
          <Input placeholder={t('form.node.name.placeholder')} />
        </Form.Item>
        <Form.Item
          name="icon"
          label={t('form.node.icon')}
          rules={[{ max: 64, message: t('form.node.icon.max') }]}
        >
          <Input placeholder={t('form.node.icon.placeholder')} />
        </Form.Item>
        <Form.Item name="x" label={t('form.node.x')}>
          <InputNumber min={0} max={1000} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="y" label={t('form.node.y')}>
          <InputNumber min={0} max={1000} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="sortNo" label={t('form.node.sortNo')}>
          <InputNumber min={0} max={9999} style={{ width: '100%' }} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
