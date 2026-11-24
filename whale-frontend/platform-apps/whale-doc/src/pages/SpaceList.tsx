// 空间列表：全部 / 我的空间，创建、编辑、归档入口

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  App,
  Button,
  Card,
  Col,
  Dropdown,
  Empty,
  Form,
  Input,
  Modal,
  Pagination,
  Row,
  Segmented,
  Select,
  Space,
  Spin,
  Tag,
  Typography,
} from 'antd';
import { EllipsisOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import { hasPermission } from '../api/client';
import { spaceApi, type SpaceSavePayload } from '../api/space';
import type { DocSpace } from '../api/types';
import { useI18n } from '../i18n';
import { roleLabel, visibilityLabel } from '../utils/docLabels';

const { Text } = Typography;

/** 空间卡片：名称、描述、可见性、我的角色 */
export default function SpaceList() {
  const { message, modal } = App.useApp();
  const { t } = useI18n();
  const [form] = Form.useForm<SpaceSavePayload>();
  const [scope, setScope] = useState<'all' | 'mine'>('all');
  const [keyword, setKeyword] = useState('');
  const [current, setCurrent] = useState(1);
  const [spaces, setSpaces] = useState<DocSpace[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DocSpace | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const canCreate = useMemo(() => hasPermission('sys:doc:space:add'), []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await spaceApi.page({ current, size: 12, keyword, scope });
      setSpaces(result.records);
      setTotal(Number(result.total));
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoading(false);
    }
  }, [current, keyword, scope, message]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ visibility: 'MEMBER' });
    setModalOpen(true);
  };

  const openEdit = (space: DocSpace) => {
    setEditing(space);
    form.setFieldsValue({
      spaceKey: space.spaceKey,
      name: space.name,
      description: space.description ?? '',
      icon: space.icon ?? '',
      visibility: space.visibility,
    });
    setModalOpen(true);
  };

  const submit = async () => {
    const values = await form.validateFields();
    setSubmitting(true);
    try {
      if (editing) {
        await spaceApi.update(editing.id, values);
        message.success(t('space.updated'));
      } else {
        await spaceApi.create(values);
        message.success(t('space.created'));
      }
      setModalOpen(false);
      await load();
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const archive = (space: DocSpace) => {
    modal.confirm({
      title: t('space.archiveConfirmTitle', { name: space.name }),
      content: t('space.archiveConfirmContent'),
      okText: t('space.archive'),
      okButtonProps: { danger: true },
      onOk: async () => {
        await spaceApi.archive(space.id);
        message.success(t('space.archived'));
        await load();
      },
    });
  };

  return (
    <div>
      <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }} wrap>
        <Space wrap>
          <Segmented
            options={[
              { label: t('space.scopeAll'), value: 'all' },
              { label: t('space.scopeMine'), value: 'mine' },
            ]}
            value={scope}
            onChange={(value) => {
              setScope(value as 'all' | 'mine');
              setCurrent(1);
            }}
          />
          <Input.Search
            allowClear
            placeholder={t('space.searchPlaceholder')}
            prefix={<SearchOutlined />}
            style={{ width: 260 }}
            onSearch={(value) => {
              setKeyword(value.trim());
              setCurrent(1);
            }}
          />
        </Space>
        {canCreate && (
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            {t('space.create')}
          </Button>
        )}
      </Space>

      <Spin spinning={loading}>
        {spaces.length === 0 ? (
          <Empty
            description={scope === 'mine' ? t('space.emptyMine') : t('space.empty')}
            style={{ padding: 48 }}
          />
        ) : (
          <Row gutter={[16, 16]}>
            {spaces.map((space) => {
              const manage = space.memberRole === 'OWNER' || space.memberRole === 'ADMIN';
              const items = [
                ...(manage ? [{ key: 'edit', label: t('space.edit') }] : []),
                ...(space.memberRole === 'OWNER'
                  ? [{ key: 'archive', label: t('space.archive'), danger: true }]
                  : []),
              ];
              return (
                <Col key={space.id} xs={24} sm={12} lg={8} xl={6}>
                  <Card
                    hoverable
                    styles={{ body: { minHeight: 150 } }}
                    actions={
                      items.length > 0
                        ? [
                            <Dropdown
                              key="more"
                              menu={{
                                items,
                                onClick: ({ key, domEvent }) => {
                                  domEvent.stopPropagation();
                                  if (key === 'edit') {
                                    openEdit(space);
                                  } else {
                                    archive(space);
                                  }
                                },
                              }}
                            >
                              <Button type="text" icon={<EllipsisOutlined />} />
                            </Dropdown>,
                          ]
                        : undefined
                    }
                  >
                    <Card.Meta
                      title={
                        <Space size={8}>
                          <span>{space.icon || '📄'}</span>
                          <Link to={`/space/${space.id}`}>{space.name}</Link>
                        </Space>
                      }
                      description={
                        <Space direction="vertical" size={8} style={{ width: '100%' }}>
                          <Text type="secondary" ellipsis={{ tooltip: space.description }}>
                            {space.description || t('space.noDescription')}
                          </Text>
                          <Space size={4} wrap>
                            <Tag color={space.visibility === 'PUBLIC' ? 'blue' : 'default'}>
                              {visibilityLabel(space.visibility)}
                            </Tag>
                            {space.memberRole && (
                              <Tag color="green">{roleLabel(space.memberRole)}</Tag>
                            )}
                            {typeof space.memberCount === 'number' && (
                              <Text type="secondary">
                                {t('space.memberCount', { count: space.memberCount })}
                              </Text>
                            )}
                          </Space>
                        </Space>
                      }
                    />
                  </Card>
                </Col>
              );
            })}
          </Row>
        )}
      </Spin>

      {total > 0 && (
        <div style={{ marginTop: 24, textAlign: 'right' }}>
          <Pagination
            current={current}
            pageSize={12}
            total={total}
            showSizeChanger={false}
            onChange={(page) => setCurrent(page)}
          />
        </div>
      )}

      <Modal
        title={editing ? t('space.editTitle') : t('space.createTitle')}
        open={modalOpen}
        confirmLoading={submitting}
        onOk={() => void submit()}
        onCancel={() => setModalOpen(false)}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item
            name="spaceKey"
            label={t('space.fieldKey')}
            tooltip={t('space.keyTooltip')}
          >
            <Input
              disabled={Boolean(editing)}
              placeholder={t('space.keyPlaceholder')}
              maxLength={32}
            />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('space.fieldName')}
            rules={[
              { required: true, message: t('space.nameRequired') },
              { max: 100, message: t('common.maxChars', { count: 100 }) },
            ]}
          >
            <Input placeholder={t('space.namePlaceholder')} />
          </Form.Item>
          <Form.Item name="description" label={t('space.fieldDescription')}>
            <Input.TextArea
              rows={3}
              maxLength={500}
              showCount
              placeholder={t('space.descriptionPlaceholder')}
            />
          </Form.Item>
          <Form.Item name="icon" label={t('space.fieldIcon')}>
            <Input placeholder={t('space.iconPlaceholder')} maxLength={64} />
          </Form.Item>
          <Form.Item name="visibility" label={t('space.fieldVisibility')} initialValue="MEMBER">
            <Select
              options={[
                { value: 'MEMBER', label: t('space.visibilityMemberOption') },
                { value: 'PUBLIC', label: t('space.visibilityPublicOption') },
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
