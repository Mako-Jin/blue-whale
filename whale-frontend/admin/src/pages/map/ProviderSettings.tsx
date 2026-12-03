// 地图供应商配置页：Key / 基址 / 月度配额 + 调用方 IP 白名单
// 配置为平台级共享，保存后即时生效；Key 只显示脱敏值，留空表示不修改
// 权限码：sys:map:provider:view（查看）/ sys:map:provider:manage（保存）

import {
  App,
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Select,
  Space,
  Table,
  Tag,
  type TableProps,
} from 'antd';
import { useEffect, useState } from 'react';
import { FormModal, usePermission } from '@bluewhale/whale-ui';
import {
  getMapAccessSetting,
  listMapProviderSettings,
  saveMapAccessSetting,
  saveMapProviderSetting,
  type MapAccessSettingVO,
  type MapProviderSettingVO,
} from '../../api/map';
import { useI18n } from '../../i18n';

interface ProviderFormValues {
  apiKey?: string;
  baseUrl?: string;
  monthlyQuota?: number;
  status?: number;
}

const KEY_SOURCE_COLORS: Record<string, string> = {
  DB: 'green',
  ENV: 'blue',
  NONE: 'default',
};

export default function ProviderSettings() {
  const { message } = App.useApp();
  const { t } = useI18n();
  const { has } = usePermission();
  const canManage = has('sys:map:provider:manage');

  const [providers, setProviders] = useState<MapProviderSettingVO[]>([]);
  const [access, setAccess] = useState<MapAccessSettingVO | undefined>(undefined);
  const [whitelist, setWhitelist] = useState('');
  const [loading, setLoading] = useState(false);
  const [savingAccess, setSavingAccess] = useState(false);

  const [editing, setEditing] = useState<MapProviderSettingVO | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formInitial, setFormInitial] = useState<Partial<ProviderFormValues> | undefined>(undefined);
  const [form] = Form.useForm<ProviderFormValues>();

  const showError = (error: unknown, fallback: string) => {
    message.error(error instanceof Error ? error.message : fallback);
  };

  const load = () => {
    setLoading(true);
    Promise.all([listMapProviderSettings(), getMapAccessSetting()])
      .then(([providerList, accessSetting]) => {
        setProviders(providerList ?? []);
        setAccess(accessSetting);
        setWhitelist(accessSetting?.ipWhitelist ?? '');
      })
      .catch((error: unknown) => showError(error, t('map.settings.loadFailed')))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load only on first mount
  }, []);

  const openEdit = (record: MapProviderSettingVO) => {
    setEditing(record);
    setFormInitial({
      apiKey: '',
      baseUrl: record.baseUrl,
      monthlyQuota: record.monthlyQuota,
      status: record.status,
    });
    setFormOpen(true);
  };

  const handleSaveProvider = async (values: ProviderFormValues) => {
    if (!editing) {
      return;
    }
    try {
      await saveMapProviderSetting(editing.provider, {
        apiKey: values.apiKey?.trim() || undefined,
        baseUrl: values.baseUrl?.trim() || undefined,
        monthlyQuota: values.monthlyQuota,
        status: values.status,
      });
      message.success(t('map.settings.saved'));
      setFormOpen(false);
      load();
    } catch (error) {
      showError(error, t('map.settings.saveFailed'));
      throw error;
    }
  };

  const handleSaveAccess = async () => {
    setSavingAccess(true);
    try {
      const saved = await saveMapAccessSetting({ ipWhitelist: whitelist });
      setAccess(saved);
      setWhitelist(saved?.ipWhitelist ?? '');
      message.success(t('map.settings.saved'));
    } catch (error) {
      showError(error, t('map.settings.saveFailed'));
    } finally {
      setSavingAccess(false);
    }
  };

  const providerName = (provider: string) => t(`map.provider.${provider}` as 'map.provider.amap');

  const statusOptions = [
    { value: 1, label: t('map.status.enabled') },
    { value: 0, label: t('map.status.disabled') },
  ];

  const columns: TableProps<MapProviderSettingVO>['columns'] = [
    {
      title: t('map.col.provider'),
      dataIndex: 'provider',
      width: 150,
      render: (value: string) => (
        <Space size={4}>
          <span>{providerName(value)}</span>
          <Tag color={value === 'amap' ? 'geekblue' : 'cyan'}>{value}</Tag>
        </Space>
      ),
    },
    {
      title: t('map.col.key'),
      key: 'key',
      width: 220,
      render: (_, row) => (
        <Space size={4}>
          <span>{row.keyMasked ?? '-'}</span>
          <Tag color={KEY_SOURCE_COLORS[row.keySource ?? 'NONE'] ?? 'default'}>
            {t(`map.keySource.${row.keySource ?? 'NONE'}` as 'map.keySource.DB')}
          </Tag>
        </Space>
      ),
    },
    {
      title: t('map.col.baseUrl'),
      dataIndex: 'baseUrl',
      ellipsis: true,
      render: (value: string | undefined) => value ?? '-',
    },
    {
      title: t('map.col.monthlyQuota'),
      dataIndex: 'monthlyQuota',
      width: 120,
      render: (value: number) => (value > 0 ? value : '∞'),
    },
    {
      title: t('map.col.usage'),
      key: 'usage',
      width: 150,
      render: (_, row) => `${row.usedThisMonth} / ${row.monthlyLimit > 0 ? row.monthlyLimit : '∞'}`,
    },
    {
      title: t('map.col.status'),
      dataIndex: 'status',
      width: 100,
      render: (value: number, row) =>
        value === 0 ? (
          <Tag color="default">{t('map.status.disabled')}</Tag>
        ) : (
          <Tag color={row.configured ? 'success' : 'warning'}>
            {t(row.configured ? 'map.tag.configured' : 'map.tag.unconfigured')}
          </Tag>
        ),
    },
    {
      title: t('map.col.action'),
      key: 'action',
      width: 90,
      render: (_, row) =>
        canManage ? (
          <Button type="link" size="small" onClick={() => openEdit(row)}>
            {t('map.action.edit')}
          </Button>
        ) : (
          '-'
        ),
    },
  ];

  return (
    <>
      <Card
        size="small"
        title={t('map.settings.title')}
        extra={<span style={{ color: '#999' }}>{t('map.settings.subtitle')}</span>}
        style={{ marginBottom: 12 }}
      >
        <Table<MapProviderSettingVO>
          rowKey="provider"
          size="small"
          columns={columns}
          dataSource={providers}
          loading={loading}
          pagination={false}
        />
      </Card>

      <Card
        size="small"
        title={t('map.access.title')}
        extra={
          canManage && (
            <Button type="primary" loading={savingAccess} onClick={() => void handleSaveAccess()}>
              {t('map.access.save')}
            </Button>
          )
        }
      >
        <p style={{ color: '#999', marginTop: 0 }}>{t('map.access.hint')}</p>
        {!access?.ipWhitelist && <p style={{ color: '#999' }}>{t('map.access.empty')}</p>}
        <Input.TextArea
          rows={8}
          value={whitelist}
          disabled={!canManage}
          placeholder={'10.0.0.0/8\n192.168.1.10\n# 每行一个 IP 或 CIDR'}
          onChange={(event) => setWhitelist(event.target.value)}
        />
      </Card>

      <FormModal<ProviderFormValues>
        open={formOpen}
        title={
          editing
            ? t('map.form.editTitle', { provider: providerName(editing.provider) })
            : t('map.settings.title')
        }
        form={form}
        initialValues={formInitial}
        onOk={handleSaveProvider}
        onCancel={() => setFormOpen(false)}
      >
        <Form.Item
          name="apiKey"
          label={t('map.form.apiKey')}
          extra={t('map.form.apiKeyExtra')}
        >
          <Input.Password
            autoComplete="new-password"
            placeholder={t('map.form.apiKeyPlaceholder')}
            maxLength={128}
          />
        </Form.Item>
        <Form.Item name="baseUrl" label={t('map.form.baseUrl')}>
          <Input placeholder="https://restapi.amap.com" maxLength={255} />
        </Form.Item>
        <Form.Item
          name="monthlyQuota"
          label={t('map.form.monthlyQuota')}
          extra={t('map.form.monthlyQuotaExtra')}
        >
          <InputNumber min={0} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="status" label={t('map.form.status')}>
          <Select options={statusOptions} />
        </Form.Item>
      </FormModal>
    </>
  );
}
