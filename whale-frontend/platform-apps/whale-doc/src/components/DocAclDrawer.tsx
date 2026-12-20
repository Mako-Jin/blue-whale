// 页面级权限配置：受限开关 + ACL 授权列表（M2-4）

import { toEntityIdString, type EntityId } from '@bluewhale/whale-common-tools';
import { useCallback, useEffect, useState } from 'react';
import {
  App,
  Button,
  Divider,
  Input,
  List,
  Modal,
  Select,
  Space,
  Spin,
  Switch,
  Typography,
} from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { aclApi } from '../api/acl';
import type { DocAclRole } from '../api/types';
import { useI18n } from '../i18n';
import { aclRoleLabel } from '../utils/docLabels';

const { Text } = Typography;

/** 页面 ACL 编辑行 */
interface AclRow {
  userId: EntityId;
  aclRole: DocAclRole;
}

/** 组件属性 */
interface DocAclDrawerProps {
  pageId: EntityId;
  pageTitle: string;
  open: boolean;
  onClose: () => void;
  /** 保存成功后触发页面刷新 */
  onUpdated: () => void;
}

export default function DocAclDrawer({
  pageId,
  pageTitle,
  open,
  onClose,
  onUpdated,
}: DocAclDrawerProps) {
  const { message } = App.useApp();
  const { t } = useI18n();
  const [restricted, setRestricted] = useState(false);
  const [rows, setRows] = useState<AclRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const acl = await aclApi.get(pageId);
      setRestricted(acl.restricted);
      setRows(acl.items.map((item) => ({ userId: item.userId, aclRole: item.aclRole })));
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoading(false);
    }
  }, [pageId, message]);

  useEffect(() => {
    if (open) {
      void load();
    }
  }, [open, load]);

  const updateRow = (index: number, patch: Partial<AclRow>) => {
    setRows((prev) => prev.map((row, current) => (current === index ? { ...row, ...patch } : row)));
  };

  const removeRow = (index: number) => {
    setRows((prev) => prev.filter((_, current) => current !== index));
  };

  const save = async () => {
    const unique = new Map<string, DocAclRole>();
    rows.forEach((row) => {
      const userId = toEntityIdString(row.userId);
      if (userId && /^\d+$/.test(userId)) {
        unique.set(userId, row.aclRole);
      }
    });
    if (restricted && unique.size === 0) {
      message.warning(t('acl.requireUser'));
      return;
    }
    setSaving(true);
    try {
      await aclApi.update(pageId, {
        restricted,
        items: Array.from(unique.entries()).map(([userId, aclRole]) => ({ userId, aclRole })),
      });
      message.success(t('acl.updated'));
      onUpdated();
      onClose();
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={t('acl.title', { title: pageTitle })}
      open={open}
      confirmLoading={saving}
      onOk={() => void save()}
      onCancel={onClose}
      okText={t('common.save')}
      width={600}
      destroyOnHidden
    >
      <Spin spinning={loading}>
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          <Space>
            <Switch checked={restricted} onChange={setRestricted} />
            <Text>{restricted ? t('acl.restricted') : t('acl.inherited')}</Text>
          </Space>
          <Text type="secondary">{t('acl.hint')}</Text>
          <Divider style={{ margin: '4px 0' }} />
          <List
            dataSource={rows}
            locale={{ emptyText: t('acl.empty') }}
            renderItem={(row, index) => (
              <List.Item
                actions={[
                  <Button
                    key="remove"
                    type="link"
                    danger
                    size="small"
                    icon={<DeleteOutlined />}
                    onClick={() => removeRow(index)}
                  />,
                ]}
              >
                <Space>
                  <Input
                    placeholder={t('acl.userIdPlaceholder')}
                    value={row.userId}
                    onChange={(event) => updateRow(index, { userId: event.target.value.trim() })}
                  />
                  <Select<DocAclRole>
                    style={{ width: 120 }}
                    value={row.aclRole}
                    options={[
                      { value: 'READ', label: aclRoleLabel('READ') },
                      { value: 'EDIT', label: aclRoleLabel('EDIT') },
                    ]}
                    onChange={(value) => updateRow(index, { aclRole: value })}
                  />
                </Space>
              </List.Item>
            )}
          />
          <Button
            type="dashed"
            block
            icon={<PlusOutlined />}
            disabled={rows.length >= 100}
            onClick={() => setRows((prev) => [...prev, { userId: 0, aclRole: 'READ' }])}
          >
            {t('acl.addUser')}
          </Button>
        </Space>
      </Spin>
    </Modal>
  );
}
