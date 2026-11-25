// 图文档 ACL 弹窗：目录/文档共用，维护主体、动作与效果

import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Table,
  Tag,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import {
  deleteAcl,
  listAcl,
  saveAcl,
  type AclAction,
  type AclEffect,
  type AclResourceType,
  type AclSubjectType,
  type PdmDocAcl,
} from '../../api/document';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';
import { showError } from './utils';

/** 主体类型 → 词条键（模块级只存键，渲染期现翻） */
const SUBJECT_LABEL_KEYS: Record<AclSubjectType, MessageKey> = {
  ALL: 'doc.subjectAll',
  USER: 'doc.subjectUser',
  ROLE: 'doc.subjectRole',
};

/** 动作 → 词条键 */
const ACTION_LABEL_KEYS: Record<AclAction, MessageKey> = {
  VIEW: 'doc.actionView',
  EDIT: 'doc.actionEdit',
  DOWNLOAD: 'doc.actionDownload',
  DELETE: 'doc.actionDelete',
  MANAGE: 'doc.actionManage',
};

/** 效果 → 词条键 */
const EFFECT_LABEL_KEYS: Record<AclEffect, MessageKey> = {
  ALLOW: 'doc.effectAllow',
  DENY: 'doc.effectDeny',
};

/** 新增规则表单值 */
interface AclFormValues {
  subjectType: AclSubjectType;
  subjectId?: string;
  action: AclAction;
  effect: AclEffect;
}

interface AclModalProps {
  open: boolean;
  resourceType: AclResourceType;
  /** 资源 ID；未选择时为 undefined，弹窗不加载 */
  resourceId?: number;
  title: string;
  onClose: () => void;
  /** 规则变更后回调（刷新文档列表等） */
  onChanged?: () => void;
}

export default function AclModal({
  open,
  resourceType,
  resourceId,
  title,
  onClose,
  onChanged,
}: AclModalProps) {
  const { t } = useI18n();
  const subjectOptions = ['USER', 'ROLE', 'ALL'].map((value) => ({
    value: value as AclSubjectType,
    label: t(SUBJECT_LABEL_KEYS[value as AclSubjectType]),
  }));
  const actionOptions = (Object.keys(ACTION_LABEL_KEYS) as AclAction[]).map((value) => ({
    value,
    label: t(ACTION_LABEL_KEYS[value]),
  }));
  const effectOptions = (Object.keys(EFFECT_LABEL_KEYS) as AclEffect[]).map((value) => ({
    value,
    label: t(EFFECT_LABEL_KEYS[value]),
  }));
  const [rules, setRules] = useState<PdmDocAcl[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<AclFormValues>();
  const canManage = hasPermission('sys:pdm:doc:acl:manage');
  const subjectType = Form.useWatch('subjectType', form) ?? 'USER';

  const loadRules = useCallback(async () => {
    if (!open || resourceId === undefined) {
      return;
    }
    setLoading(true);
    try {
      setRules(await listAcl(resourceType, resourceId));
    } catch (error) {
      showError(error);
    } finally {
      setLoading(false);
    }
  }, [open, resourceId, resourceType]);

  useEffect(() => {
    if (!open) {
      setRules([]);
      form.resetFields();
      form.setFieldsValue({ subjectType: 'USER', action: 'VIEW', effect: 'DENY' });
      return;
    }
    form.setFieldsValue({ subjectType: 'USER', action: 'VIEW', effect: 'DENY' });
    void loadRules();
  }, [open, form, loadRules]);

  const handleAdd = async () => {
    if (resourceId === undefined) {
      message.warning(t('doc.selectResourceFirst'));
      return;
    }
    const values = await form.validateFields();
    const normalizedSubjectId =
      values.subjectType === 'ALL' ? '0' : (values.subjectId ?? '').trim();
    if (values.subjectType !== 'ALL' && !normalizedSubjectId) {
      message.warning(t('doc.subjectIdRule'));
      return;
    }
    setSaving(true);
    try {
      await saveAcl({
        resourceType,
        resourceId,
        subjectType: values.subjectType,
        subjectId: normalizedSubjectId,
        action: values.action,
        effect: values.effect,
      });
      message.success(t('doc.aclSaved'));
      form.setFieldsValue({ subjectId: undefined });
      await loadRules();
      onChanged?.();
    } catch (error) {
      showError(error);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteAcl(id);
      message.success(t('doc.aclDeleted'));
      await loadRules();
      onChanged?.();
    } catch (error) {
      showError(error);
    }
  };

  const columns: TableProps<PdmDocAcl>['columns'] = [
    {
      title: t('doc.subject'),
      dataIndex: 'subjectType',
      key: 'subjectType',
      width: 110,
      render: (value: AclSubjectType) => {
        const key = SUBJECT_LABEL_KEYS[value];
        return key ? t(key) : value;
      },
    },
    { title: t('doc.subjectId'), dataIndex: 'subjectId', key: 'subjectId', width: 150 },
    {
      title: t('doc.action'),
      dataIndex: 'action',
      key: 'action',
      width: 110,
      render: (value: AclAction) => {
        const key = ACTION_LABEL_KEYS[value];
        return key ? t(key) : value;
      },
    },
    {
      title: t('doc.effect'),
      dataIndex: 'effect',
      key: 'effect',
      width: 90,
      render: (value: AclEffect) =>
        value === 'DENY' ? (
          <Tag color="red">{t('doc.effectDeny')}</Tag>
        ) : (
          <Tag color="green">{t('doc.effectAllow')}</Tag>
        ),
    },
    {
      title: t('common.actions'),
      key: 'actionButton',
      width: 90,
      render: (_, record) =>
        canManage ? (
          <Popconfirm
            title={t('doc.deleteRuleTitle')}
            description={t('doc.deleteRuleDesc')}
            onConfirm={() => void handleDelete(record.id)}
          >
            <Button type="link" size="small" danger>
              {t('common.delete')}
            </Button>
          </Popconfirm>
        ) : (
          '-'
        ),
    },
  ];

  return (
    <Modal
      open={open}
      title={t('doc.aclTitle', { name: title })}
      onCancel={onClose}
      width={760}
      destroyOnClose
      footer={<Button onClick={onClose}>{t('common.close')}</Button>}
    >
      {canManage ? (
        <Card size="small" title={t('doc.newRule')} style={{ marginBottom: 12 }}>
          <Form
            form={form}
            layout="inline"
            initialValues={{ subjectType: 'USER', action: 'VIEW', effect: 'DENY' }}
          >
            <Form.Item name="subjectType" label={t('doc.subjectType')}>
              <Select
                style={{ width: 120 }}
                options={subjectOptions}
                onChange={(value: AclSubjectType) => {
                  if (value === 'ALL') {
                    form.setFieldsValue({ subjectId: '0' });
                  }
                }}
              />
            </Form.Item>
            <Form.Item
              name="subjectId"
              label={t('doc.subjectId')}
              rules={[
                {
                  required: true,
                  message: t('doc.subjectIdRule'),
                },
              ]}
            >
              <Input
                style={{ width: 180 }}
                placeholder={
                  subjectType === 'USER'
                    ? t('doc.subjectIdPlaceholderUser')
                    : t('doc.subjectIdPlaceholderRole')
                }
                disabled={subjectType === 'ALL'}
                maxLength={64}
              />
            </Form.Item>
            <Form.Item name="action" label={t('doc.action')}>
              <Select style={{ width: 120 }} options={actionOptions} />
            </Form.Item>
            <Form.Item name="effect" label={t('doc.effect')}>
              <Select style={{ width: 100 }} options={effectOptions} />
            </Form.Item>
            <Form.Item>
              <Button type="primary" loading={saving} onClick={() => void handleAdd()}>
                {t('doc.add')}
              </Button>
            </Form.Item>
          </Form>
        </Card>
      ) : null}
      {rules.length > 0 ? (
        <Table<PdmDocAcl>
          rowKey="id"
          size="small"
          loading={loading}
          columns={columns}
          dataSource={rules}
          pagination={false}
        />
      ) : (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={loading ? t('common.loading') : t('doc.noRules')}
        />
      )}
    </Modal>
  );
}
