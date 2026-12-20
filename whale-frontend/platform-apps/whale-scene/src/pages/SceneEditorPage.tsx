// 场景编辑：场景基本信息 + 节点树 + 入口绑定 + 可见性规则（三个页签）
//
// 2D MVP 约定：坐标只维护 x / y；z 为 M3 3D 字段，界面不暴露。
// 可见性规则由前端整体编辑后一次 PUT 替换，服务端做节点归属与主体类型校验。

import {
  Alert,
  App,
  Button,
  Card,
  Descriptions,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { parseEntityId } from '@bluewhale/whale-common-tools';
import { useCallback, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { hasPermission } from '../api/client';
import {
  deleteSceneNode,
  fetchSceneDetail,
  offlineScene,
  publishScene,
  replaceVisibility,
  updateScene,
  type NodeBindingView,
  type SceneDetailView,
  type SceneNodeView,
  type SceneSaveCommand,
  type SceneVisibilityCommand,
  type SceneVisibilityView,
  type VisibilityEffect,
  type VisibilitySubjectType,
} from '../api/scene';
import BindingFormModal from '../components/BindingFormModal';
import NodeFormModal from '../components/NodeFormModal';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';
import { tt } from '../i18n/t';
import {
  EFFECT_META,
  ENTRY_TYPE_LABEL,
  NODE_TYPE_META,
  SCENE_STATUS_META,
  SUBJECT_TYPE_LABEL,
  formatDateTime,
} from '../utils/sceneDisplay';

type EditorTab = 'nodes' | 'bindings' | 'visibility';

/** 前端本地规则行（保存前不入库，localKey 仅用于表格键） */
interface RuleRow extends SceneVisibilityCommand {
  localKey: string;
}

const SUBJECT_TYPE_OPTIONS: Array<{ label: MessageKey; value: string }> = [
  { label: 'enum.subject.role', value: 'ROLE' },
  { label: 'enum.subject.user', value: 'USER' },
  { label: 'enum.subject.dept', value: 'DEPT' },
  { label: 'enum.subject.all', value: 'ALL' },
];

const EFFECT_OPTIONS: Array<{ label: MessageKey; value: string }> = [
  { label: 'enum.effect.allow', value: 'ALLOW' },
  { label: 'enum.effect.deny', value: 'DENY' },
];

/**
 * 归一化 URL 中的页签参数，非法值回落到「节点」。
 *
 * @param value 查询参数值
 * @returns 页签
 */
function normalizeTab(value: string | null): EditorTab {
  return value === 'bindings' || value === 'visibility' ? value : 'nodes';
}

/**
 * 把服务端可见性规则转换为本地编辑行。
 *
 * @param visibilities 服务端规则
 * @returns 本地规则行
 */
function toRuleRows(visibilities: SceneVisibilityView[]): RuleRow[] {
  return visibilities.map((rule) => ({
    localKey: `saved-${rule.id}`,
    nodeId: rule.nodeId,
    subjectType: rule.subjectType,
    subjectId: rule.subjectId ?? undefined,
    effect: rule.effect,
  }));
}

export default function SceneEditorPage() {
  const { t } = useI18n();
  const { message, modal } = App.useApp();
  const params = useParams<{ id: string }>();
  const sceneId = parseEntityId(params.id);
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = normalizeTab(searchParams.get('tab'));

  const [detail, setDetail] = useState<SceneDetailView | null>(null);
  const [loading, setLoading] = useState(true);
  const [sceneModalOpen, setSceneModalOpen] = useState(false);
  const [nodeModalOpen, setNodeModalOpen] = useState(false);
  const [editingNode, setEditingNode] = useState<SceneNodeView | null>(null);
  const [bindingModalOpen, setBindingModalOpen] = useState(false);
  const [bindingNode, setBindingNode] = useState<SceneNodeView | null>(null);
  const [rules, setRules] = useState<RuleRow[]>([]);
  const [savingRules, setSavingRules] = useState(false);

  const [sceneForm] = Form.useForm<SceneSaveCommand>();
  const [addRuleForm] = Form.useForm<SceneVisibilityCommand>();
  const subjectType = Form.useWatch('subjectType', addRuleForm);

  const canEditScene = hasPermission('sys:scene:edit');
  const canPublish = hasPermission('sys:scene:publish');
  const canOffline = hasPermission('sys:scene:offline');
  const canNode = hasPermission('sys:scene:node:manage');
  const canBinding = hasPermission('sys:scene:binding:manage');
  const canVisibility = hasPermission('sys:scene:visibility:manage');

  const load = useCallback(() => {
    if (!sceneId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    fetchSceneDetail(sceneId)
      .then((data) => {
        setDetail(data);
        setRules(toRuleRows(data.visibilities ?? []));
      })
      .catch((reason: unknown) => {
        message.error(
          reason instanceof Error ? reason.message : tt('runtime.sceneDetailLoadFailed'),
        );
      })
      .finally(() => setLoading(false));
  }, [sceneId, message]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!sceneModalOpen || !detail) {
      return;
    }
    sceneForm.setFieldsValue({
      sceneKey: detail.scene.sceneKey,
      name: detail.scene.name,
      description: detail.scene.description ?? undefined,
    });
  }, [sceneModalOpen, detail, sceneForm]);

  const scene = detail?.scene;
  const nodes = detail?.nodes ?? [];
  const bindings = detail?.bindings ?? [];
  const bindingByNodeId = new Map<number, NodeBindingView>(
    bindings.map((binding) => [binding.nodeId, binding]),
  );
  const nodeNameById = new Map<number, string>(
    nodes.map((node) => [node.id, `${node.name}（${node.nodeKey}）`]),
  );

  const handleSceneSave = async () => {
    if (!sceneId) {
      return;
    }
    const values = await sceneForm.validateFields();
    try {
      await updateScene(sceneId, values);
      message.success(tt('runtime.sceneUpdateSuccess'));
      setSceneModalOpen(false);
      load();
    } catch (reason) {
      message.error(reason instanceof Error ? reason.message : tt('runtime.sceneUpdateFailed'));
    }
  };

  const handlePublish = () => {
    if (!scene) {
      return;
    }
    modal.confirm({
      title: t('manage.publish.title', { name: scene.name }),
      content: t('manage.publish.content'),
      okText: t('common.publish'),
      onOk: async () => {
        await publishScene(scene.id);
        message.success(tt('runtime.scenePublishSuccess'));
        load();
      },
    });
  };

  const handleOffline = () => {
    if (!scene) {
      return;
    }
    modal.confirm({
      title: t('manage.offline.title', { name: scene.name }),
      content: t('manage.offline.content'),
      okText: t('common.offline'),
      okButtonProps: { danger: true },
      onOk: async () => {
        await offlineScene(scene.id);
        message.success(tt('runtime.sceneOfflineSuccess'));
        load();
      },
    });
  };

  const handleDeleteNode = async (node: SceneNodeView) => {
    try {
      await deleteSceneNode(node.id);
      message.success(tt('runtime.nodeDeleted'));
      load();
    } catch (reason) {
      message.error(reason instanceof Error ? reason.message : tt('runtime.nodeDeleteFailed'));
    }
  };

  const handleAddRule = async () => {
    const values = await addRuleForm.validateFields();
    setRules((prev) => [
      ...prev,
      {
        ...values,
        nodeId: values.nodeId ?? 0,
        localKey: `new-${Date.now()}-${prev.length}`,
      },
    ]);
    addRuleForm.resetFields(['subjectId']);
  };

  const handleSaveRules = async () => {
    if (!sceneId) {
      return;
    }
    setSavingRules(true);
    try {
      await replaceVisibility(
        sceneId,
        rules.map((rule) => ({
          nodeId: rule.nodeId ?? 0,
          subjectType: rule.subjectType,
          subjectId: rule.subjectId,
          effect: rule.effect,
        })),
      );
      message.success(tt('runtime.visibilitySaved'));
      load();
    } catch (reason) {
      message.error(reason instanceof Error ? reason.message : tt('runtime.visibilitySaveFailed'));
    } finally {
      setSavingRules(false);
    }
  };

  const nodeColumns: ColumnsType<SceneNodeView> = [
    {
      title: t('editor.col.node'),
      key: 'node',
      render: (_value, record) => (
        <Space direction="vertical" size={0}>
          <Typography.Text strong>{record.name}</Typography.Text>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {record.nodeKey}
          </Typography.Text>
        </Space>
      ),
    },
    {
      title: t('common.type'),
      dataIndex: 'nodeType',
      key: 'nodeType',
      width: 90,
      render: (value: SceneNodeView['nodeType']) => {
        const meta = NODE_TYPE_META[value];
        return <Tag color={meta?.color}>{t(meta?.text ?? 'enum.node.region')}</Tag>;
      },
    },
    {
      title: t('common.parentNode'),
      dataIndex: 'parentKey',
      key: 'parentKey',
      width: 160,
      render: (value?: string | null) => value || t('common.rootNode'),
    },
    {
      title: '2D',
      key: 'coordinate',
      width: 120,
      render: (_value, record) => `x=${record.x ?? '—'}, y=${record.y ?? '—'}`,
    },
    {
      title: t('form.node.sortNo'),
      dataIndex: 'sortNo',
      key: 'sortNo',
      width: 80,
      render: (value?: number | null) => value ?? 0,
    },
    {
      title: t('common.action'),
      key: 'actions',
      width: 180,
      render: (_value, record) => (
        <Space size={0}>
          {canNode ? (
            <Button
              type="link"
              onClick={() => {
                setEditingNode(record);
                setNodeModalOpen(true);
              }}
            >
              {t('common.edit')}
            </Button>
          ) : null}
          {canNode ? (
            <Popconfirm
              title={t('editor.deleteNode.title')}
              description={t('editor.deleteNode.desc')}
              okText={t('common.delete')}
              okButtonProps={{ danger: true }}
              onConfirm={() => handleDeleteNode(record)}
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

  const bindingColumns: ColumnsType<SceneNodeView> = [
    {
      title: t('editor.col.node'),
      key: 'node',
      render: (_value, record) => (
        <Space direction="vertical" size={0}>
          <Typography.Text strong>{record.name}</Typography.Text>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {record.nodeKey}
          </Typography.Text>
        </Space>
      ),
    },
    {
      title: t('editor.col.entryType'),
      key: 'entryType',
      width: 120,
      render: (_value, record) => {
        const binding = bindingByNodeId.get(record.id);
        return binding ? t(ENTRY_TYPE_LABEL[binding.entryType]) : '—';
      },
    },
    {
      title: t('editor.col.targetPath'),
      key: 'targetPath',
      render: (_value, record) => {
        const binding = bindingByNodeId.get(record.id);
        return binding?.targetPath ?? t('common.notBound');
      },
    },
    {
      title: t('editor.col.permissionCode'),
      key: 'permissionCode',
      width: 200,
      render: (_value, record) => bindingByNodeId.get(record.id)?.permissionCode || '—',
    },
    {
      title: t('common.status'),
      key: 'enabled',
      width: 90,
      render: (_value, record) => {
        const binding = bindingByNodeId.get(record.id);
        if (!binding) {
          return <Tag>{t('common.notBound')}</Tag>;
        }
        return (
          <Tag color={binding.enabled ? 'green' : 'default'}>
            {binding.enabled ? t('common.enable') : t('common.disable')}
          </Tag>
        );
      },
    },
    {
      title: t('common.action'),
      key: 'actions',
      width: 120,
      render: (_value, record) =>
        canBinding ? (
          <Button
            type="link"
            onClick={() => {
              setBindingNode(record);
              setBindingModalOpen(true);
            }}
          >
            {bindingByNodeId.has(record.id) ? t('editor.editEntry') : t('editor.bindEntry')}
          </Button>
        ) : null,
    },
  ];

  const ruleColumns: ColumnsType<RuleRow> = [
    {
      title: t('editor.form.nodeId'),
      key: 'node',
      width: 220,
      render: (_value, record) =>
        record.nodeId && record.nodeId > 0
          ? (nodeNameById.get(record.nodeId) ?? t('editor.col.nodeFallback', { id: record.nodeId }))
          : t('common.sceneLevel'),
    },
    {
      title: t('editor.col.subject'),
      key: 'subject',
      width: 200,
      render: (_value, record) => {
        const label = t(SUBJECT_TYPE_LABEL[record.subjectType] ?? 'enum.subject.role');
        return record.subjectType === 'ALL' || !record.subjectId
          ? label
          : t('editor.subjectWithId', { label, id: record.subjectId });
      },
    },
    {
      title: t('common.effect'),
      dataIndex: 'effect',
      key: 'effect',
      width: 140,
      render: (value: VisibilityEffect) => {
        const meta = EFFECT_META[value];
        return <Tag color={meta?.color}>{t(meta?.text ?? 'enum.effect.allow')}</Tag>;
      },
    },
    {
      title: t('common.action'),
      key: 'actions',
      width: 100,
      render: (_value, record) => (
        <Button
          type="link"
          danger
          onClick={() =>
            setRules((prev) => prev.filter((rule) => rule.localKey !== record.localKey))
          }
        >
          {t('common.delete')}
        </Button>
      ),
    },
  ];

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Card
        size="small"
        loading={loading}
        title={
          <Space wrap>
            <span>{scene?.name ?? t('editor.sceneFallback')}</span>
            {scene ? (
              <Tag color={SCENE_STATUS_META[scene.status]?.color}>
                {t(SCENE_STATUS_META[scene.status]?.text ?? 'enum.sceneStatus.draft')}
              </Tag>
            ) : null}
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {scene?.sceneKey}
            </Typography.Text>
          </Space>
        }
        extra={
          <Space wrap>
            {canEditScene ? (
              <Button onClick={() => setSceneModalOpen(true)}>{t('editor.editScene')}</Button>
            ) : null}
            {canPublish && scene?.status !== 'PUBLISHED' ? (
              <Button type="primary" onClick={handlePublish}>
                {t('common.publish')}
              </Button>
            ) : null}
            {canOffline && scene?.status === 'PUBLISHED' ? (
              <Button danger onClick={handleOffline}>
                {t('common.offline')}
              </Button>
            ) : null}
          </Space>
        }
      >
        <Descriptions size="small" column={2}>
          <Descriptions.Item label={t('editor.label.description')} span={2}>
            {scene?.description || '—'}
          </Descriptions.Item>
          <Descriptions.Item label={t('editor.label.layoutVersion')}>
            {scene?.layoutVersion ?? t('common.notPublished')}
          </Descriptions.Item>
          <Descriptions.Item label={t('editor.label.publishedAt')}>
            {formatDateTime(scene?.publishedAt)}
          </Descriptions.Item>
          <Descriptions.Item label={t('editor.label.checksum')} span={2}>
            {detail?.latestLayout?.checksum ? (
              <Typography.Text copyable style={{ fontSize: 12 }}>
                {detail.latestLayout.checksum}
              </Typography.Text>
            ) : (
              '—'
            )}
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Tabs
        activeKey={tab}
        onChange={(key) => setSearchParams({ tab: key })}
        items={[
          { key: 'nodes', label: t('editor.tab.nodes', { count: nodes.length }) },
          { key: 'bindings', label: t('editor.tab.bindings', { count: bindings.length }) },
          { key: 'visibility', label: t('editor.tab.visibility', { count: rules.length }) },
        ]}
      />

      {tab === 'nodes' ? (
        <Card
          size="small"
          title={t('editor.card.nodeTree')}
          extra={
            canNode ? (
              <Button
                type="primary"
                onClick={() => {
                  setEditingNode(null);
                  setNodeModalOpen(true);
                }}
              >
                {t('editor.newNode')}
              </Button>
            ) : null
          }
        >
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 12 }}
            message={t('editor.alert.nodes')}
          />
          <Table<SceneNodeView>
            rowKey="id"
            size="small"
            loading={loading}
            columns={nodeColumns}
            dataSource={nodes}
            pagination={false}
            locale={{ emptyText: t('editor.empty.nodes') }}
          />
        </Card>
      ) : null}

      {tab === 'bindings' ? (
        <Card size="small" title={t('editor.card.nodeEntry')}>
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 12 }}
            message={t('editor.alert.bindings')}
          />
          <Table<SceneNodeView>
            rowKey="id"
            size="small"
            loading={loading}
            columns={bindingColumns}
            dataSource={nodes}
            pagination={false}
            locale={{ emptyText: t('editor.empty.bindings') }}
          />
        </Card>
      ) : null}

      {tab === 'visibility' ? (
        <Card
          size="small"
          title={t('editor.card.visibility')}
          extra={
            canVisibility ? (
              <Button type="primary" loading={savingRules} onClick={handleSaveRules}>
                {t('editor.saveRules')}
              </Button>
            ) : null
          }
        >
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 12 }}
            message={t('editor.alert.visibility')}
          />
          <Table<RuleRow>
            rowKey={(record) => record.localKey}
            size="small"
            loading={loading}
            columns={ruleColumns}
            dataSource={rules}
            pagination={false}
            locale={{ emptyText: t('editor.empty.rules') }}
            style={{ marginBottom: 16 }}
          />
          {canVisibility ? (
            <Form<SceneVisibilityCommand>
              form={addRuleForm}
              layout="inline"
              initialValues={{
                nodeId: 0,
                subjectType: 'ROLE' as VisibilitySubjectType,
                effect: 'DENY' as VisibilityEffect,
              }}
            >
              <Form.Item name="nodeId" label={t('editor.form.nodeId')}>
                <Select
                  style={{ width: 200 }}
                  options={[
                    { label: t('common.sceneLevel'), value: 0 },
                    ...nodes.map((node) => ({
                      label: t('form.node.parentOption', { name: node.name, key: node.nodeKey }),
                      value: node.id,
                    })),
                  ]}
                />
              </Form.Item>
              <Form.Item
                name="subjectType"
                label={t('editor.form.subjectType')}
                rules={[{ required: true }]}
              >
                <Select
                  style={{ width: 170 }}
                  options={SUBJECT_TYPE_OPTIONS.map((item) => ({ ...item, label: t(item.label) }))}
                  onChange={(value: VisibilitySubjectType) => {
                    if (value === 'ALL') {
                      addRuleForm.setFieldsValue({ subjectId: undefined });
                    }
                  }}
                />
              </Form.Item>
              <Form.Item
                name="subjectId"
                label={t('editor.form.subjectId')}
                rules={[
                  {
                    validator: (_rule, value) =>
                      subjectType === 'ALL' || value
                        ? Promise.resolve()
                        : Promise.reject(new Error(t('editor.form.subjectIdError'))),
                  },
                ]}
              >
                <Input
                  style={{ width: 180 }}
                  disabled={subjectType === 'ALL'}
                  placeholder={t('editor.form.subjectIdPlaceholder')}
                />
              </Form.Item>
              <Form.Item name="effect" label={t('common.effect')} rules={[{ required: true }]}>
                <Select
                  style={{ width: 140 }}
                  options={EFFECT_OPTIONS.map((item) => ({ ...item, label: t(item.label) }))}
                />
              </Form.Item>
              <Form.Item>
                <Button onClick={handleAddRule}>{t('editor.addRule')}</Button>
              </Form.Item>
            </Form>
          ) : null}
        </Card>
      ) : null}

      <Modal
        title={t('editor.editScene')}
        open={sceneModalOpen}
        onOk={handleSceneSave}
        onCancel={() => setSceneModalOpen(false)}
        destroyOnHidden
      >
        <Form<SceneSaveCommand> form={sceneForm} layout="vertical">
          <Form.Item
            name="sceneKey"
            label={t('form.sceneKey')}
            extra={t('editor.editScene.extra')}
            rules={[
              { required: true, message: t('form.sceneKey.required') },
              { pattern: /^[a-z][a-z0-9-]{1,63}$/, message: t('form.sceneKey.invalid') },
            ]}
          >
            <Input disabled={scene?.status === 'PUBLISHED'} />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('form.sceneName')}
            rules={[
              { required: true, message: t('form.sceneName.required') },
              { max: 128, message: t('form.sceneName.max') },
            ]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="description"
            label={t('form.sceneDesc')}
            rules={[{ max: 500, message: t('form.sceneDesc.max') }]}
          >
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>

      {scene ? (
        <NodeFormModal
          open={nodeModalOpen}
          scene={scene}
          nodes={nodes}
          node={editingNode}
          onCancel={() => setNodeModalOpen(false)}
          onSaved={load}
        />
      ) : null}

      <BindingFormModal
        open={bindingModalOpen}
        node={bindingNode}
        binding={bindingNode ? (bindingByNodeId.get(bindingNode.id) ?? null) : null}
        onCancel={() => setBindingModalOpen(false)}
        onSaved={load}
      />
    </Space>
  );
}
