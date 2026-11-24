// 场景列表：场景管理 / 入口绑定 / 可见性三个入口共用的场景选择页
//
// - manage：新建、编辑、发布、下线场景
// - bindings：跳到场景编辑页的「入口绑定」页签
// - visibility：跳到场景编辑页的「可见性」页签

import { App, Button, Card, Form, Input, Modal, Select, Space, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { hasPermission } from '../api/client';
import {
  createScene,
  fetchScenePage,
  offlineScene,
  publishScene,
  type SceneSaveCommand,
  type SceneView,
} from '../api/scene';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';
import { tt } from '../i18n/t';
import { SCENE_STATUS_META, formatDateTime } from '../utils/sceneDisplay';

type SceneListMode = 'manage' | 'bindings' | 'visibility';

const PAGE_TITLE: Record<SceneListMode, MessageKey> = {
  manage: 'manage.title.manage',
  bindings: 'manage.title.bindings',
  visibility: 'manage.title.visibility',
};

const PAGE_DESCRIPTION: Record<SceneListMode, MessageKey> = {
  manage: 'manage.desc.manage',
  bindings: 'manage.desc.bindings',
  visibility: 'manage.desc.visibility',
};

export default function SceneListPage({ mode = 'manage' }: { mode?: SceneListMode }) {
  const { t } = useI18n();
  const { message, modal } = App.useApp();
  const navigate = useNavigate();

  const [records, setRecords] = useState<SceneView[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(20);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm<SceneSaveCommand>();

  const canAdd = hasPermission('sys:scene:add');
  const canPublish = hasPermission('sys:scene:publish');
  const canOffline = hasPermission('sys:scene:offline');

  const load = useCallback(() => {
    setLoading(true);
    fetchScenePage({ keyword: keyword.trim(), status, current, size })
      .then((data) => {
        setRecords(data.records);
        setTotal(data.total);
      })
      .catch((reason: unknown) => {
        message.error(reason instanceof Error ? reason.message : tt('runtime.sceneListLoadFailed'));
      })
      .finally(() => setLoading(false));
  }, [keyword, status, current, size, message]);

  useEffect(() => {
    load();
  }, [load]);

  const openEditor = (scene: SceneView, tab: 'nodes' | 'bindings' | 'visibility') => {
    navigate(`/manage/${scene.id}?tab=${tab}`);
  };

  const handlePublish = (scene: SceneView) => {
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

  const handleOffline = (scene: SceneView) => {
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

  const handleCreate = async () => {
    const values = await form.validateFields();
    setSubmitting(true);
    try {
      await createScene(values);
      message.success(tt('runtime.sceneCreated'));
      setCreateOpen(false);
      form.resetFields();
      setCurrent(1);
      load();
    } catch (reason) {
      message.error(reason instanceof Error ? reason.message : tt('runtime.sceneCreateFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  const columns: ColumnsType<SceneView> = [
    {
      title: t('manage.col.sceneKey'),
      dataIndex: 'sceneKey',
      key: 'sceneKey',
      render: (value: string, record) => (
        <Space direction="vertical" size={0}>
          <Typography.Text strong>{record.name}</Typography.Text>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {value}
          </Typography.Text>
        </Space>
      ),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (value: SceneView['status']) => {
        const meta = SCENE_STATUS_META[value];
        return <Tag color={meta?.color}>{t(meta?.text ?? 'enum.sceneStatus.draft')}</Tag>;
      },
    },
    {
      title: t('manage.col.layoutVersion'),
      dataIndex: 'layoutVersion',
      key: 'layoutVersion',
      width: 100,
      render: (value?: number | null) => value ?? '—',
    },
    {
      title: t('manage.col.publishedAt'),
      dataIndex: 'publishedAt',
      key: 'publishedAt',
      width: 180,
      render: (value?: string | null) => formatDateTime(value),
    },
    {
      title: t('manage.col.updateTime'),
      dataIndex: 'updateTime',
      key: 'updateTime',
      width: 180,
      render: (value?: string) => formatDateTime(value),
    },
    {
      title: t('common.action'),
      key: 'actions',
      width: mode === 'manage' ? 280 : 140,
      render: (_value, record) => {
        if (mode === 'bindings') {
          return (
            <Button type="link" onClick={() => openEditor(record, 'bindings')}>
              {t('manage.action.entry')}
            </Button>
          );
        }
        if (mode === 'visibility') {
          return (
            <Button type="link" onClick={() => openEditor(record, 'visibility')}>
              {t('manage.action.visibility')}
            </Button>
          );
        }
        return (
          <Space size={0} wrap>
            <Button type="link" onClick={() => openEditor(record, 'nodes')}>
              {t('common.edit')}
            </Button>
            {canPublish ? (
              <Button type="link" onClick={() => handlePublish(record)}>
                {t('common.publish')}
              </Button>
            ) : null}
            {canOffline ? (
              <Button type="link" danger onClick={() => handleOffline(record)}>
                {t('common.offline')}
              </Button>
            ) : null}
          </Space>
        );
      },
    },
  ];

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Typography.Title level={3} style={{ margin: 0 }}>
        {t(PAGE_TITLE[mode])}
      </Typography.Title>
      <Typography.Text type="secondary">{t(PAGE_DESCRIPTION[mode])}</Typography.Text>

      <Card
        size="small"
        title={
          <Space wrap>
            <Input.Search
              allowClear
              placeholder={t('manage.search')}
              style={{ width: 240 }}
              onSearch={(value) => {
                setKeyword(value);
                setCurrent(1);
              }}
            />
            <Select
              allowClear
              placeholder={t('manage.statusAll')}
              style={{ width: 140 }}
              value={status}
              onChange={(value) => {
                setStatus(value);
                setCurrent(1);
              }}
              options={[
                { label: t('enum.sceneStatus.draft'), value: 'DRAFT' },
                { label: t('enum.sceneStatus.published'), value: 'PUBLISHED' },
                { label: t('enum.sceneStatus.offline'), value: 'OFFLINE' },
              ]}
            />
          </Space>
        }
        extra={
          mode === 'manage' && canAdd ? (
            <Button type="primary" onClick={() => setCreateOpen(true)}>
              {t('manage.new')}
            </Button>
          ) : null
        }
      >
        <Table<SceneView>
          rowKey="id"
          size="small"
          loading={loading}
          columns={columns}
          dataSource={records}
          pagination={{
            current,
            pageSize: size,
            total,
            showSizeChanger: true,
            onChange: (page, pageSize) => {
              setCurrent(page);
              setSize(pageSize);
            },
          }}
        />
      </Card>

      <Modal
        title={t('manage.create.title')}
        open={createOpen}
        confirmLoading={submitting}
        onOk={handleCreate}
        onCancel={() => {
          setCreateOpen(false);
          form.resetFields();
        }}
        destroyOnHidden
      >
        <Form<SceneSaveCommand> form={form} layout="vertical" initialValues={{}}>
          <Form.Item
            name="sceneKey"
            label={t('form.sceneKey')}
            rules={[
              { required: true, message: t('form.sceneKey.required') },
              {
                pattern: /^[a-z][a-z0-9-]{1,63}$/,
                message: t('form.sceneKey.pattern'),
              },
            ]}
          >
            <Input placeholder={t('form.sceneKey.placeholder')} />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('form.sceneName')}
            rules={[
              { required: true, message: t('form.sceneName.required') },
              { max: 128, message: t('form.sceneName.max') },
            ]}
          >
            <Input placeholder={t('form.sceneName.placeholder')} />
          </Form.Item>
          <Form.Item
            name="description"
            label={t('form.sceneDesc')}
            rules={[{ max: 500, message: t('form.sceneDesc.max') }]}
          >
            <Input.TextArea rows={3} placeholder={t('form.sceneDesc.placeholder')} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
