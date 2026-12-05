// 租户配置页（Wave 6.19）：权限中心通用配置的租户默认值层
//
// 读取优先级：用户配置 > 租户配置 > 消费方默认（用户层在基座「通知偏好」页自助维护）。
// auth 侧只存取不解释语义：键必须以两段以上的小写前缀命名（如 notify.twin.alert），
// 值必须是合法 JSON 且不超过 8KB，具体含义由消费方（message / twin / 前端）自行解释。
//
// 权限码：sys:tenant:config:list（页面可见）/ sys:tenant:config:edit（保存按钮）

import { Alert, App, Button, Card, Form, Input, Modal, Select, Space, Switch, Table, Tooltip, Typography } from 'antd';
import type { TableProps } from 'antd';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePermission } from '@bluewhale/whale-ui';
import { listTenantConfig, upsertTenantConfig, type TenantConfigEntry } from '../../api/tenant';
import { listRoleGroups, type RoleGroupVO } from '../../api/role';
import { useI18n } from '../../i18n';

/** 值长度上限（与 auth ConfigKeyValidator.MAX_VALUE_LENGTH 对齐） */
const MAX_VALUE_LENGTH = 8192;

/** 配置键形态（与 auth CONFIG_KEY_PATTERN 对齐：至少两段，小写字母开头） */
const KEY_PATTERN = /^[a-z][a-z0-9-]*(\.[a-z0-9][a-z0-9-]*)+$/;

/** 编辑表单值 */
interface ConfigFormValues {
  configKey: string;
  configValue: string;
}

/** 常用配置键（当前仅通知域有消费方；新增域在此登记后页面给出建议项） */
const KEY_HINTS: readonly string[] = ['notify.twin.alert'];

/** 租户自助注册开关配置键（与后端 RegistrationAppServiceImpl 保持一致） */
const SELF_REGISTER_KEY = 'auth.register.self-service-enabled';

/** 默认角色组配置键（与后端 DefaultRoleGroupKeys 保持一致） */
const REGISTER_ROLE_GROUP_KEY = 'auth.register.default-role-group-id';
const ADMIN_ROLE_GROUP_KEY = 'auth.user.default-role-group-id';

/** 解析并格式化 JSON，非法时返回 null（仅用于展示美化） */
function prettyJson(raw: string): string | null {
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return null;
  }
}

/** 解析默认角色组配置值：支持逗号分隔的多个组，空 / 0 / null 均忽略 */
function toGroupIds(entries: TenantConfigEntry[] | undefined, key: string): string[] {
  const raw = entries?.find((entry) => entry.configKey === key)?.configValue?.trim();
  if (!raw) {
    return [];
  }
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item && item !== '0' && item !== 'null');
}

export default function TenantConfigList() {
  const { message } = App.useApp();
  const { has } = usePermission();
  const { t } = useI18n();
  const canEdit = has('sys:tenant:config:edit');

  const [rows, setRows] = useState<TenantConfigEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [prefix, setPrefix] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [form] = Form.useForm<ConfigFormValues>();
  /** 是否允许本租户用户自助注册 */
  const [selfRegisterEnabled, setSelfRegisterEnabled] = useState(false);
  /** 注册策略是否已加载（未加载完成前禁用开关，避免误写默认值） */
  const [registerLoaded, setRegisterLoaded] = useState(false);
  const [registerSaving, setRegisterSaving] = useState(false);
  /** 默认角色组：可选组列表与两个入口当前选择（可多选） */
  const [roleGroups, setRoleGroups] = useState<RoleGroupVO[]>([]);
  const [registerGroupIds, setRegisterGroupIds] = useState<string[]>([]);
  const [adminGroupIds, setAdminGroupIds] = useState<string[]>([]);
  const [defaultRoleLoaded, setDefaultRoleLoaded] = useState(false);
  const [defaultRoleSaving, setDefaultRoleSaving] = useState(false);

  /** 拉取配置列表（按前缀过滤） */
  const load = useCallback(
    async (keyword?: string) => {
      setLoading(true);
      try {
        const list = await listTenantConfig(keyword || undefined);
        setRows(list ?? []);
      } catch (error) {
        message.error(error instanceof Error ? error.message : t('tenant.config.loadFailed'));
      } finally {
        setLoading(false);
      }
    },
    [message, t],
  );

  useEffect(() => {
    void load();
  }, [load]);

  // 读取注册策略开关（独立于列表加载：即使当前列表按其它前缀过滤也要显示当前值）
  useEffect(() => {
    let cancelled = false;
    listTenantConfig('auth.register')
      .then((list) => {
        if (cancelled) {
          return;
        }
        const entry = (list ?? []).find((item) => item.configKey === SELF_REGISTER_KEY);
        setSelfRegisterEnabled(entry?.configValue.trim() === 'true');
        setRegisterLoaded(true);
      })
      .catch((error) => {
        if (!cancelled) {
          message.error(
            error instanceof Error ? error.message : t('tenant.config.registerLoadFailed'),
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [message, t]);

  /** 保存注册策略开关（值固定为 JSON 布尔） */
  const saveRegisterPolicy = useCallback(
    async (enabled: boolean) => {
      setRegisterSaving(true);
      try {
        await upsertTenantConfig({
          configKey: SELF_REGISTER_KEY,
          configValue: enabled ? 'true' : 'false',
        });
        setSelfRegisterEnabled(enabled);
        message.success(t('tenant.config.registerSaved'));
      } catch (error) {
        message.error(
          error instanceof Error ? error.message : t('tenant.config.registerSaveFailed'),
        );
      } finally {
        setRegisterSaving(false);
      }
    },
    [message, t],
  );

  const openCreate = useCallback(() => {
    setEditingKey(null);
    form.setFieldsValue({ configKey: '', configValue: '{\n  \n}' });
    setFormOpen(true);
  }, [form]);

  const openEdit = useCallback(
    (row: TenantConfigEntry) => {
      setEditingKey(row.configKey);
      form.setFieldsValue({
        configKey: row.configKey,
        configValue: prettyJson(row.configValue) ?? row.configValue,
      });
      setFormOpen(true);
    },
    [form],
  );

  const handleSave = useCallback(async () => {
    const values = await form.validateFields();
    setSaving(true);
    try {
      await upsertTenantConfig({
        configKey: values.configKey.trim(),
        configValue: values.configValue,
      });
      message.success(t('tenant.config.saved'));
      setFormOpen(false);
      await load(prefix);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('tenant.config.saveFailed'));
    } finally {
      setSaving(false);
    }
  }, [form, load, message, prefix, t]);

  // 读取角色组与两个默认角色组配置（值为 "0" 或空表示不绑定）
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      listRoleGroups(),
      listTenantConfig(REGISTER_ROLE_GROUP_KEY),
      listTenantConfig(ADMIN_ROLE_GROUP_KEY),
    ])
      .then(([groups, registerEntries, adminEntries]) => {
        if (cancelled) {
          return;
        }
        setRoleGroups((groups ?? []).filter((group) => group.status === 1));
        setRegisterGroupIds(toGroupIds(registerEntries, REGISTER_ROLE_GROUP_KEY));
        setAdminGroupIds(toGroupIds(adminEntries, ADMIN_ROLE_GROUP_KEY));
        setDefaultRoleLoaded(true);
      })
      .catch((error) => {
        if (!cancelled) {
          message.error(
            error instanceof Error ? error.message : t('tenant.config.defaultRoleLoadFailed'),
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [message, t]);

  /** 保存两个入口的默认角色组（同一组或不同组、单组或多组均可） */
  const saveDefaultRoleGroups = async () => {
    setDefaultRoleSaving(true);
    try {
      await Promise.all([
        upsertTenantConfig({
          configKey: REGISTER_ROLE_GROUP_KEY,
          configValue: registerGroupIds.length > 0 ? registerGroupIds.join(',') : '0',
        }),
        upsertTenantConfig({
          configKey: ADMIN_ROLE_GROUP_KEY,
          configValue: adminGroupIds.length > 0 ? adminGroupIds.join(',') : '0',
        }),
      ]);
      message.success(t('tenant.config.defaultRoleSaved'));
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('tenant.config.registerSaveFailed'));
    } finally {
      setDefaultRoleSaving(false);
    }
  };

  const columns: TableProps<TenantConfigEntry>['columns'] = useMemo(
    () => [
      {
        title: t('tenant.config.col.key'),
        dataIndex: 'configKey',
        width: 260,
        render: (value: string) => <Typography.Text code>{value}</Typography.Text>,
      },
      {
        title: t('tenant.config.col.value'),
        dataIndex: 'configValue',
        render: (value: string) => {
          const pretty = prettyJson(value) ?? value;
          const oneLine = pretty.replace(/\s+/g, ' ');
          const truncated = oneLine.length > 120 ? `${oneLine.slice(0, 120)}…` : oneLine;
          return (
            <Tooltip title={<pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{pretty}</pre>}>
              <span>{truncated}</span>
            </Tooltip>
          );
        },
      },
      {
        title: t('tenant.col.action'),
        key: 'action',
        width: 100,
        render: (_, row) =>
          canEdit ? (
            <Button type="link" size="small" onClick={() => openEdit(row)}>
              {t('tenant.action.edit')}
            </Button>
          ) : (
            '-'
          ),
      },
    ],
    [canEdit, openEdit, t],
  );

  return (
    <>
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message={t('tenant.config.alertTitle')}
        description={<span>{t('tenant.config.alertDescription')}</span>}
      />

      <Card
        size="small"
        style={{ marginBottom: 16 }}
        title={t('tenant.config.registerTitle')}
        extra={
          <Switch
            checked={selfRegisterEnabled}
            loading={!registerLoaded || registerSaving}
            disabled={!canEdit || !registerLoaded}
            onChange={(checked) => void saveRegisterPolicy(checked)}
          />
        }
      >
        <Typography.Text type="secondary">
          {`${t('tenant.config.registerEnabled')}：${t('tenant.config.registerDescription')}`}
        </Typography.Text>
      </Card>

      <Card
        size="small"
        style={{ marginBottom: 16 }}
        title={t('tenant.config.defaultRoleTitle')}
      >
        <Typography.Paragraph type="secondary" style={{ marginBottom: 12 }}>
          {t('tenant.config.defaultRoleDescription')}
        </Typography.Paragraph>
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          <div>
            <div style={{ marginBottom: 4 }}>{t('tenant.config.registerDefaultRole')}</div>
            <Select
              allowClear
              mode="multiple"
              style={{ width: '100%' }}
              loading={!defaultRoleLoaded}
              value={registerGroupIds}
              onChange={(values: string[]) => setRegisterGroupIds(values)}
              placeholder={t('tenant.config.defaultRoleNone')}
              options={roleGroups.map((group) => ({
                label: `${group.groupName} (${group.groupCode})`,
                value: group.id,
              }))}
            />
          </div>
          <div>
            <div style={{ marginBottom: 4 }}>{t('tenant.config.adminDefaultRole')}</div>
            <Select
              allowClear
              mode="multiple"
              style={{ width: '100%' }}
              loading={!defaultRoleLoaded}
              value={adminGroupIds}
              onChange={(values: string[]) => setAdminGroupIds(values)}
              placeholder={t('tenant.config.defaultRoleNone')}
              options={roleGroups.map((group) => ({
                label: `${group.groupName} (${group.groupCode})`,
                value: group.id,
              }))}
            />
          </div>
          <Button
            type="primary"
            loading={defaultRoleSaving}
            disabled={!canEdit || !defaultRoleLoaded}
            onClick={() => void saveDefaultRoleGroups()}
          >
            {t('tenant.config.defaultRoleSave')}
          </Button>
        </Space>
      </Card>

      <Space style={{ marginBottom: 16 }} wrap>
        <Input.Search
          allowClear
          placeholder={t('tenant.config.searchPlaceholder')}
          style={{ width: 320 }}
          onSearch={(value) => {
            setPrefix(value.trim());
            void load(value.trim());
          }}
        />
        {canEdit ? (
          <Button type="primary" onClick={openCreate}>
            {t('tenant.config.create')}
          </Button>
        ) : null}
        <Button onClick={() => void load(prefix)}>{t('tenant.config.refresh')}</Button>
      </Space>

      <Table<TenantConfigEntry>
        rowKey="configKey"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={false}
        locale={{ emptyText: t('tenant.config.empty') }}
      />

      <Modal
        title={
          editingKey
            ? t('tenant.config.editTitle', { key: editingKey })
            : t('tenant.config.createTitle')
        }
        open={formOpen}
        onOk={() => void handleSave()}
        confirmLoading={saving}
        onCancel={() => setFormOpen(false)}
        width={640}
        destroyOnClose
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item
            name="configKey"
            label={t('tenant.config.col.key')}
            rules={[
              { required: true, message: t('tenant.config.keyRequired') },
              {
                pattern: KEY_PATTERN,
                message: t('tenant.config.keyPattern'),
              },
            ]}
            extra={
              editingKey
                ? t('tenant.config.keyImmutable')
                : t('tenant.config.keyHints', {
                    keys: KEY_HINTS.join(' / '),
                  })
            }
          >
            <Input placeholder="notify.twin.alert" disabled={Boolean(editingKey)} maxLength={128} />
          </Form.Item>
          <Form.Item
            name="configValue"
            label={t('tenant.config.col.value')}
            rules={[
              { required: true, message: t('tenant.config.valueRequired') },
              {
                validator: (_rule, value: string) => {
                  if (!value) {
                    return Promise.resolve();
                  }
                  if (value.length > MAX_VALUE_LENGTH) {
                    return Promise.reject(
                      new Error(t('tenant.config.valueTooLong', { max: MAX_VALUE_LENGTH })),
                    );
                  }
                  try {
                    JSON.parse(value);
                    return Promise.resolve();
                  } catch {
                    return Promise.reject(new Error(t('tenant.config.valueInvalidJson')));
                  }
                },
              },
            ]}
          >
            <Input.TextArea
              rows={8}
              spellCheck={false}
              placeholder={'{\n  "channels": ["INAPP"]\n}'}
            />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
