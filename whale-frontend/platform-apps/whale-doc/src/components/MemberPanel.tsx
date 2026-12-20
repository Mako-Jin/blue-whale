// 空间成员管理：查看成员、批量添加、调整角色、移除

import { parseEntityId } from '@bluewhale/whale-common-tools';
import { useCallback, useEffect, useState } from 'react';
import {
  App,
  Button,
  Form,
  Input,
  List,
  Modal,
  Popconfirm,
  Select,
  Space,
  Tag,
  Typography,
} from 'antd';
import { spaceApi } from '../api/space';
import type { DocMember, DocMemberRole, DocSpace } from '../api/types';
import { useI18n } from '../i18n';
import { roleLabel } from '../utils/docLabels';

const { Text } = Typography;

/** 可分配角色（不含 OWNER，所有者仅能转让） */
const ROLE_VALUES: DocMemberRole[] = ['ADMIN', 'EDITOR', 'READER'];

/** 成员面板属性 */
interface MemberPanelProps {
  space: DocSpace | null;
  open: boolean;
  onClose: () => void;
}

export default function MemberPanel({ space, open, onClose }: MemberPanelProps) {
  const { message } = App.useApp();
  const { t } = useI18n();
  // 选项在组件体内构造，语言切换后随渲染刷新
  const roleOptions = ROLE_VALUES.map((value) => ({ value, label: roleLabel(value) }));
  const [form] = Form.useForm<{ userIds: string; role: DocMemberRole }>();
  const [members, setMembers] = useState<DocMember[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const isOwner = space?.memberRole === 'OWNER';
  const canManage = isOwner || space?.memberRole === 'ADMIN';

  const load = useCallback(async () => {
    if (!space) {
      return;
    }
    setLoading(true);
    try {
      setMembers(await spaceApi.members(space.id));
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoading(false);
    }
  }, [space, message]);

  useEffect(() => {
    if (open) {
      form.resetFields();
      form.setFieldsValue({ role: 'EDITOR' });
      void load();
    }
  }, [open, form, load]);

  const addMembers = async () => {
    if (!space) {
      return;
    }
    const values = await form.validateFields();
    const userIds = values.userIds
      .split(/[,，\s]+/)
      .map((text) => parseEntityId(text.trim()))
      .filter((value): value is string => Boolean(value));
    if (userIds.length === 0) {
      message.warning(t('member.userIdEmpty'));
      return;
    }
    setSubmitting(true);
    try {
      await spaceApi.addMembers(space.id, userIds, values.role);
      message.success(t('member.added'));
      form.resetFields();
      form.setFieldsValue({ role: 'EDITOR' });
      await load();
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const changeRole = async (member: DocMember, role: DocMemberRole) => {
    if (!space) {
      return;
    }
    try {
      await spaceApi.updateMember(space.id, member.id, role);
      message.success(t('member.roleUpdated'));
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const removeMember = async (member: DocMember) => {
    if (!space) {
      return;
    }
    try {
      await spaceApi.removeMember(space.id, member.id);
      message.success(t('member.removed'));
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  return (
    <Modal
      title={t('member.title', { space: space?.name ?? '' })}
      open={open}
      onCancel={onClose}
      footer={null}
      width={640}
    >
      {canManage && (
        <Form form={form} layout="inline" style={{ marginBottom: 16, rowGap: 8 }}>
          <Form.Item
            name="userIds"
            rules={[{ required: true, message: t('member.userIdRequired') }]}
            style={{ flex: 1, minWidth: 220 }}
          >
            <Input placeholder={t('member.userIdsPlaceholder')} />
          </Form.Item>
          <Form.Item name="role" rules={[{ required: true }]}>
            <Select options={roleOptions} style={{ width: 120 }} />
          </Form.Item>
          <Button type="primary" loading={submitting} onClick={() => void addMembers()}>
            {t('member.add')}
          </Button>
        </Form>
      )}
      <List
        loading={loading}
        dataSource={members}
        locale={{ emptyText: t('member.empty') }}
        renderItem={(member) => (
          <List.Item
            actions={
              canManage && member.memberRole !== 'OWNER'
                ? [
                    <Select
                      key="role"
                      size="small"
                      value={member.memberRole}
                      style={{ width: 100 }}
                      options={
                        isOwner
                          ? [...roleOptions, { value: 'OWNER', label: roleLabel('OWNER') }]
                          : roleOptions
                      }
                      onChange={(role) => void changeRole(member, role as DocMemberRole)}
                    />,
                    <Popconfirm
                      key="remove"
                      title={t('member.removeConfirm')}
                      okText={t('member.remove')}
                      onConfirm={() => void removeMember(member)}
                    >
                      <Button size="small" danger type="link">
                        {t('member.remove')}
                      </Button>
                    </Popconfirm>,
                  ]
                : undefined
            }
          >
            <Space direction="vertical" size={2}>
              <Space>
                <Text strong>{t('member.user', { id: member.userId })}</Text>
                <Tag color={member.memberRole === 'OWNER' ? 'gold' : 'blue'}>
                  {roleLabel(member.memberRole)}
                </Tag>
              </Space>
              <Text type="secondary">
                {t('member.joinedAt', { time: member.createTime ?? '-' })}
              </Text>
            </Space>
          </List.Item>
        )}
      />
      {!canManage && <Text type="secondary">{t('member.onlyAdminHint')}</Text>}
    </Modal>
  );
}
