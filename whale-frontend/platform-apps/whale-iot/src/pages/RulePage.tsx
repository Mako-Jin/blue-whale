// 规则引擎：条件（属性 op 阈值 + 持续时长）→ 动作（告警到 whale-alert）
//
// 命中判定在遥测链路内完成：连续满足 durationSec 才触发，同规则受静默期保护；
// 本页只做规则配置与状态查看，历史告警在 whale-alert 的告警记录里查。

import { useEffect, useRef, useState } from 'react';
import {
  App,
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import type { TableProps } from 'antd';
import { ProTable, SearchForm, type ProTableRef } from '@bluewhale/whale-ui';
import {
  deviceApi,
  productApi,
  ruleApi,
  type DeviceVO,
  type ProductVO,
  type RuleVO,
} from '../api/iot';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';
import type { MessageKey } from '../i18n/messages';

interface RuleFormValues {
  name: string;
  productId?: string;
  deviceId?: string;
  identifier: string;
  op: string;
  value: number;
  durationSec: number;
  level: string;
  silenceSeconds?: number;
  enabled: boolean;
}

const LEVEL_META: Record<string, { color: string; key: MessageKey }> = {
  INFO: { color: 'default', key: 'common.levelInfo' },
  WARN: { color: 'warning', key: 'common.levelWarn' },
  ERROR: { color: 'error', key: 'common.levelError' },
  CRITICAL: { color: 'magenta', key: 'common.levelCritical' },
};

export default function RulePage() {
  const { t } = useI18n();
  const { message } = App.useApp();
  const tableRef = useRef<ProTableRef>(null);
  const [filters, setFilters] = useState<{ productId?: string; keyword?: string }>({});
  const [products, setProducts] = useState<ProductVO[]>([]);
  const [devices, setDevices] = useState<DeviceVO[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<RuleVO | null>(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<RuleFormValues>();
  const productId = Form.useWatch('productId', form);

  useEffect(() => {
    productApi
      .page({ current: 1, size: 100 })
      .then((page) => setProducts(page.records ?? []))
      .catch(() => setProducts([]));
    deviceApi
      .page({ current: 1, size: 200 })
      .then((page) => setDevices(page.records ?? []))
      .catch(() => setDevices([]));
  }, []);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ op: '>', durationSec: 0, level: 'WARN', enabled: true });
    setFormOpen(true);
  };

  const openEdit = (record: RuleVO) => {
    setEditing(record);
    form.setFieldsValue({
      name: record.name,
      productId: record.productId,
      deviceId: record.deviceId,
      identifier: record.condition?.identifier ?? '',
      op: record.condition?.op ?? '>',
      value: record.condition?.value ?? 0,
      durationSec: record.condition?.durationSec ?? 0,
      level: record.actionConfig?.level ?? 'WARN',
      silenceSeconds: record.actionConfig?.silenceSeconds,
      enabled: record.enabled === 1,
    });
    setFormOpen(true);
  };

  const submitForm = async () => {
    const values = await form.validateFields();
    const body = {
      name: values.name,
      productId: values.productId || null,
      deviceId: values.deviceId || null,
      condition: {
        identifier: values.identifier,
        op: values.op,
        value: values.value,
        durationSec: values.durationSec ?? 0,
      },
      actionType: 'alert',
      actionConfig: {
        level: values.level,
        silenceSeconds: values.silenceSeconds ?? null,
      },
      enabled: values.enabled,
    };
    setSaving(true);
    try {
      if (editing) {
        await ruleApi.update(editing.id, body);
        message.success(tt('rule.updated'));
      } else {
        await ruleApi.create(body);
        message.success(tt('rule.created'));
      }
      setFormOpen(false);
      tableRef.current?.reload();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('common.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (record: RuleVO) => {
    try {
      await ruleApi.enable(record.id, record.enabled !== 1);
      message.success(record.enabled === 1 ? tt('rule.disabled') : tt('rule.enabled'));
      tableRef.current?.reload();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('common.operationFailed'));
    }
  };

  const remove = async (record: RuleVO) => {
    try {
      await ruleApi.remove(record.id);
      message.success(tt('rule.deleted'));
      tableRef.current?.reload();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('common.deleteFailed'));
    }
  };

  const columns: TableProps<RuleVO>['columns'] = [
    { title: t('rule.name'), dataIndex: 'name', width: 180 },
    {
      title: t('rule.scope'),
      key: 'scope',
      width: 200,
      render: (_, record) => {
        if (record.deviceId) {
          return t('rule.scopeDevice', { name: record.deviceName ?? record.deviceId });
        }
        if (record.productId) {
          return t('rule.scopeProduct', { name: record.productName ?? record.productId });
        }
        return <Tag>{t('rule.allDevices')}</Tag>;
      },
    },
    {
      title: t('rule.condition'),
      key: 'condition',
      render: (_, record) => {
        const condition = record.condition;
        if (!condition) {
          return <Tag color="error">{t('rule.conditionMissing')}</Tag>;
        }
        const duration = condition.durationSec
          ? t('rule.duration', { seconds: condition.durationSec })
          : t('rule.instant');
        return (
          <span className="iot-mono">
            {condition.identifier} {condition.op} {condition.value}
            {duration}
          </span>
        );
      },
    },
    {
      title: t('common.level'),
      key: 'level',
      width: 90,
      render: (_, record) => {
        const level = record.actionConfig?.level ?? 'WARN';
        const meta = LEVEL_META[level] ?? { color: 'default', key: level as MessageKey };
        return <Tag color={meta.color}>{t(meta.key)}</Tag>;
      },
    },
    {
      title: t('rule.silence'),
      key: 'silence',
      width: 100,
      render: (_, record) => `${record.actionConfig?.silenceSeconds ?? '-'}s`,
    },
    {
      title: t('common.status'),
      dataIndex: 'enabled',
      width: 90,
      render: (enabled: number) =>
        enabled === 1 ? (
          <Tag color="success">{t('common.enable')}</Tag>
        ) : (
          <Tag>{t('common.disable')}</Tag>
        ),
    },
    { title: t('rule.firedCount'), dataIndex: 'firedCount', width: 100 },
    { title: t('rule.lastFired'), dataIndex: 'lastFiredTime', width: 180 },
    {
      title: t('common.action'),
      key: 'action',
      width: 200,
      render: (_, record) => (
        <Space size={4}>
          <Button size="small" type="link" onClick={() => openEdit(record)}>
            {t('common.edit')}
          </Button>
          <Button size="small" type="link" onClick={() => toggle(record)}>
            {record.enabled === 1 ? t('common.disable') : t('common.enable')}
          </Button>
          <Popconfirm title={t('common.confirmDeleteRule')} onConfirm={() => remove(record)}>
            <Button size="small" type="link" danger>
              {t('common.delete')}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const scopeDevices = productId ? devices.filter((item) => item.productId === productId) : devices;

  return (
    <>
      <h2 className="iot-page-title">{t('shell.navRule')}</h2>
      <p className="iot-page-desc">
        {t('rule.desc1')} <b>{t('rule.desc2')}</b>
        {t('rule.desc3')}
      </p>
      <ProTable<RuleVO, { productId?: string; keyword?: string }>
        ref={tableRef}
        rowKey="id"
        columns={columns}
        params={filters}
        request={async (query) => {
          const result = await ruleApi.page({
            productId: query.productId,
            keyword: query.keyword,
            current: query.current,
            size: query.size,
          });
          return result;
        }}
        search={
          <SearchForm
            items={[
              {
                name: 'productId',
                label: t('common.product'),
                element: (
                  <Select
                    style={{ width: 180 }}
                    placeholder={t('common.allProducts')}
                    allowClear
                    options={products.map((item) => ({ value: item.id, label: item.name }))}
                  />
                ),
              },
              {
                name: 'keyword',
                label: t('common.keyword'),
                element: <Input placeholder={t('rule.name')} allowClear />,
              },
            ]}
            onSearch={(values) =>
              setFilters({
                productId: values.productId as string,
                keyword: values.keyword as string,
              })
            }
            onReset={() => setFilters({})}
          />
        }
        toolbar={
          <Button type="primary" onClick={openCreate}>
            {t('rule.new')}
          </Button>
        }
        onError={(error) =>
          message.error(error instanceof Error ? error.message : tt('common.queryFailed'))
        }
      />

      <Modal
        title={editing ? t('rule.edit') : t('rule.new')}
        open={formOpen}
        onCancel={() => setFormOpen(false)}
        onOk={submitForm}
        confirmLoading={saving}
        width={640}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" style={{ marginTop: 12 }}>
          <Form.Item
            name="name"
            label={t('rule.name')}
            rules={[{ required: true, message: t('rule.nameRequired') }]}
          >
            <Input placeholder={t('rule.namePlaceholder')} maxLength={128} />
          </Form.Item>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item
              name="productId"
              label={t('rule.limitProduct')}
              style={{ flex: 1 }}
              extra={t('rule.limitProductExtra')}
            >
              <Select
                allowClear
                placeholder={t('common.allProducts')}
                options={products.map((item) => ({ value: item.id, label: item.name }))}
                onChange={() => form.setFieldValue('deviceId', undefined)}
              />
            </Form.Item>
            <Form.Item
              name="deviceId"
              label={t('rule.limitDevice')}
              style={{ flex: 1 }}
              extra={t('rule.limitDeviceExtra')}
            >
              <Select
                allowClear
                placeholder={t('common.allDevices')}
                showSearch
                optionFilterProp="label"
                options={scopeDevices.map((item) => ({ value: item.id, label: item.deviceName }))}
              />
            </Form.Item>
          </Space>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item
              name="identifier"
              label={t('rule.identifier')}
              style={{ flex: 1 }}
              rules={[{ required: true, message: t('rule.identifierRequired') }]}
              extra={t('rule.identifierExtra')}
            >
              <Input placeholder="temperature" />
            </Form.Item>
            <Form.Item name="op" label={t('rule.operator')} style={{ width: 100 }}>
              <Select
                options={['>', '>=', '<', '<=', '==', '!='].map((op) => ({ value: op, label: op }))}
              />
            </Form.Item>
            <Form.Item
              name="value"
              label={t('rule.threshold')}
              style={{ width: 120 }}
              rules={[{ required: true }]}
            >
              <InputNumber style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item
              name="durationSec"
              label={t('rule.durationField')}
              style={{ width: 120 }}
              extra={t('rule.durationExtra')}
            >
              <InputNumber min={0} max={86400} style={{ width: '100%' }} />
            </Form.Item>
          </Space>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="level" label={t('rule.alertLevel')} style={{ flex: 1 }}>
              <Select
                options={[
                  { value: 'INFO', label: t('common.levelInfo') },
                  { value: 'WARN', label: t('common.levelWarn') },
                  { value: 'ERROR', label: t('common.levelError') },
                  { value: 'CRITICAL', label: t('common.levelCritical') },
                ]}
              />
            </Form.Item>
            <Form.Item
              name="silenceSeconds"
              label={t('rule.silenceField')}
              style={{ flex: 1 }}
              extra={t('rule.silenceExtra')}
            >
              <InputNumber min={0} max={86400} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item
              name="enabled"
              label={t('common.enable')}
              valuePropName="checked"
              style={{ width: 100 }}
            >
              <Switch />
            </Form.Item>
          </Space>
          <Tooltip title={t('rule.actionHint')}>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {t('rule.actionLabel')}
            </Typography.Text>
          </Tooltip>
        </Form>
      </Modal>
    </>
  );
}
