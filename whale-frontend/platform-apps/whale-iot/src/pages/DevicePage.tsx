// 设备管理：注册（三元组 + 一次性 secret）、状态维护、密钥重置与实时态查看
//
// secret 仅在「注册/重置」响应中出现一次，服务端只存不可逆凭据，页面必须提示用户立即保存。

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  App,
  Button,
  Descriptions,
  Drawer,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { TableProps } from 'antd';
import { ProTable, SearchForm, type ProTableRef } from '@bluewhale/whale-ui';
import {
  deviceApi,
  productApi,
  type DeviceCreateVO,
  type DeviceVO,
  type ProductVO,
  type ShadowVO,
  type TelemetryVO,
} from '../api/iot';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';

interface CredentialInfo {
  title: string;
  productCode?: string;
  deviceName: string;
  secret?: string;
}

export default function DevicePage() {
  const { t } = useI18n();
  const { message } = App.useApp();
  const tableRef = useRef<ProTableRef>(null);
  const [filters, setFilters] = useState<{ productId?: string; keyword?: string; status?: string }>(
    {},
  );
  const [products, setProducts] = useState<ProductVO[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [credential, setCredential] = useState<CredentialInfo | null>(null);
  const [detail, setDetail] = useState<DeviceVO | null>(null);
  const [shadow, setShadow] = useState<ShadowVO | null>(null);
  const [recent, setRecent] = useState<TelemetryVO[]>([]);
  const [form] = Form.useForm<{ productId: string; deviceName: string; nickname?: string }>();

  useEffect(() => {
    productApi
      .page({ current: 1, size: 100 })
      .then((page) => setProducts(page.records ?? []))
      .catch(() => setProducts([]));
  }, []);

  const openCreate = () => {
    form.resetFields();
    setFormOpen(true);
  };

  const submitForm = async () => {
    const values = await form.validateFields();
    setSaving(true);
    try {
      const created = await deviceApi.create(values);
      setFormOpen(false);
      tableRef.current?.reset();
      showCredential(tt('device.registered'), created);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('device.registerFailed'));
    } finally {
      setSaving(false);
    }
  };

  const showCredential = (title: string, device: DeviceCreateVO) => {
    setCredential({
      title,
      productCode: device.productCode,
      deviceName: device.deviceName,
      secret: device.secret,
    });
  };

  const resetSecret = async (record: DeviceVO) => {
    try {
      const result = await deviceApi.resetSecret(record.id);
      showCredential(tt('device.secretReset'), { ...result, deviceName: record.deviceName });
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('device.resetFailed'));
    }
  };

  const toggleStatus = async (record: DeviceVO) => {
    const next = record.status === 'active' ? 'disabled' : 'active';
    try {
      await deviceApi.update(record.id, { nickname: record.nickname, status: next });
      message.success(next === 'active' ? tt('device.enabled') : tt('device.disabled'));
      tableRef.current?.reload();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('common.operationFailed'));
    }
  };

  const remove = async (record: DeviceVO) => {
    try {
      await deviceApi.remove(record.id);
      message.success(tt('device.deleted'));
      tableRef.current?.reload();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('common.deleteFailed'));
    }
  };

  const openDetail = useCallback(
    async (record: DeviceVO) => {
      setDetail(record);
      setShadow(null);
      setRecent([]);
      try {
        const [state, points] = await Promise.all([
          deviceApi.shadow(record.id),
          deviceApi.telemetry(record.id, { limit: 20 }),
        ]);
        setShadow(state);
        setRecent(points ?? []);
      } catch (error) {
        message.error(error instanceof Error ? error.message : tt('device.realtimeLoadFailed'));
      }
    },
    [message],
  );

  const columns: TableProps<DeviceVO>['columns'] = [
    {
      title: t('common.deviceName'),
      dataIndex: 'deviceName',
      width: 160,
      render: (v: string) => <code>{v}</code>,
    },
    { title: t('common.nickname'), dataIndex: 'nickname', width: 140 },
    { title: t('common.productName'), dataIndex: 'productName', width: 160 },
    {
      title: t('common.online'),
      dataIndex: 'online',
      width: 90,
      render: (online: number) =>
        online === 1 ? (
          <Tag color="success">{t('common.online')}</Tag>
        ) : (
          <Tag>{t('common.offline')}</Tag>
        ),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 90,
      render: (status: string) =>
        status === 'active' ? (
          <Tag color="processing">{t('common.enable')}</Tag>
        ) : (
          <Tag>{t('common.disable')}</Tag>
        ),
    },
    { title: t('device.lastReport'), dataIndex: 'lastReportTime', width: 180 },
    {
      title: t('common.action'),
      key: 'action',
      width: 280,
      render: (_, record) => (
        <Space size={4} wrap>
          <Button size="small" type="link" onClick={() => openDetail(record)}>
            {t('device.realtime')}
          </Button>
          <Button size="small" type="link" onClick={() => resetSecret(record)}>
            {t('device.resetSecret')}
          </Button>
          <Button size="small" type="link" onClick={() => toggleStatus(record)}>
            {record.status === 'active' ? t('common.disable') : t('common.enable')}
          </Button>
          <Popconfirm title={t('common.confirmDeleteDevice')} onConfirm={() => remove(record)}>
            <Button size="small" type="link" danger>
              {t('common.delete')}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const reported = Object.entries(shadow?.reported ?? {});
  const desired = Object.entries(shadow?.desired ?? {});

  return (
    <>
      <h2 className="iot-page-title">{t('shell.navDevice')}</h2>
      <p className="iot-page-desc">
        {t('device.desc1')}
        <code> {`{productCode}/{deviceName}`}</code>
        {t('device.desc2')}
      </p>
      <ProTable<DeviceVO, { productId?: string; keyword?: string; status?: string }>
        ref={tableRef}
        rowKey="id"
        columns={columns}
        params={filters}
        request={async (query) => {
          const result = await deviceApi.page({
            productId: query.productId,
            keyword: query.keyword,
            status: query.status,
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
                element: <Input placeholder={t('device.searchPlaceholder')} allowClear />,
              },
              {
                name: 'status',
                label: t('common.status'),
                element: (
                  <Select
                    style={{ width: 110 }}
                    placeholder={t('common.all')}
                    allowClear
                    options={[
                      { value: 'active', label: t('common.enable') },
                      { value: 'disabled', label: t('common.disable') },
                    ]}
                  />
                ),
              },
            ]}
            onSearch={(values) =>
              setFilters({
                productId: values.productId as string,
                keyword: values.keyword as string,
                status: values.status as string,
              })
            }
            onReset={() => setFilters({})}
          />
        }
        toolbar={
          <Button type="primary" onClick={openCreate}>
            {t('device.register')}
          </Button>
        }
        onError={(error) =>
          message.error(error instanceof Error ? error.message : tt('common.queryFailed'))
        }
      />

      <Modal
        title={t('device.register')}
        open={formOpen}
        onCancel={() => setFormOpen(false)}
        onOk={submitForm}
        confirmLoading={saving}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" style={{ marginTop: 12 }}>
          <Form.Item
            name="productId"
            label={t('common.productName')}
            rules={[{ required: true, message: t('device.selectProduct') }]}
          >
            <Select
              placeholder={t('device.productPlaceholder')}
              options={products.map((item) => ({
                value: item.id,
                label: `${item.name}（${item.code}）`,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="deviceName"
            label={t('common.deviceName')}
            rules={[
              { required: true, message: t('device.nameRequired') },
              {
                pattern: /^[a-zA-Z0-9][a-zA-Z0-9._-]{1,63}$/,
                message: t('device.namePattern'),
              },
            ]}
          >
            <Input placeholder="sensor-001" />
          </Form.Item>
          <Form.Item name="nickname" label={t('common.nickname')}>
            <Input placeholder={t('device.nicknamePlaceholder')} maxLength={128} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={credential?.title ?? t('device.credential')}
        open={Boolean(credential)}
        onCancel={() => setCredential(null)}
        footer={
          <Button type="primary" onClick={() => setCredential(null)}>
            {t('device.saved')}
          </Button>
        }
      >
        <Typography.Paragraph type="warning" style={{ marginTop: 12 }}>
          {t('device.secretHint')}
        </Typography.Paragraph>
        <Descriptions column={1} size="small" bordered>
          <Descriptions.Item label={t('device.username')}>
            <code>
              {credential?.productCode
                ? `${credential.productCode}/${credential.deviceName}`
                : credential?.deviceName}
            </code>
          </Descriptions.Item>
          <Descriptions.Item label={t('common.deviceName')}>
            <code>{credential?.deviceName}</code>
          </Descriptions.Item>
          <Descriptions.Item label={t('device.secret')}>
            <span className="iot-mono">{credential?.secret}</span>
          </Descriptions.Item>
        </Descriptions>
      </Modal>

      <Drawer
        title={t('device.drawerTitle', { name: detail?.deviceName ?? '' })}
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        width={760}
      >
        <Descriptions column={2} size="small" bordered style={{ marginBottom: 16 }}>
          <Descriptions.Item label={t('common.product')}>
            {detail?.productName ?? '-'}
          </Descriptions.Item>
          <Descriptions.Item label={t('common.status')}>{detail?.status}</Descriptions.Item>
          <Descriptions.Item label={t('common.online')}>
            {detail?.online === 1 ? t('common.online') : t('common.offline')}
          </Descriptions.Item>
          <Descriptions.Item label={t('device.shadowVersion')}>
            {shadow?.version ?? '-'}
          </Descriptions.Item>
          <Descriptions.Item label={t('device.lastReport')}>
            {detail?.lastReportTime ?? '-'}
          </Descriptions.Item>
          <Descriptions.Item label={t('device.shadowUpdated')}>
            {shadow?.updatedTime ?? '-'}
          </Descriptions.Item>
        </Descriptions>

        <Typography.Title level={5}>{t('device.reported')}</Typography.Title>
        {reported.length === 0 ? (
          <Typography.Text type="secondary">{t('device.noReportedData')}</Typography.Text>
        ) : (
          <div className="iot-shadow-grid">
            {reported.map(([key, value]) => (
              <div className="iot-shadow-item" key={key}>
                <div className="iot-shadow-label">{key}</div>
                <div className="iot-shadow-value">{String(value)}</div>
              </div>
            ))}
          </div>
        )}

        <Typography.Title level={5} style={{ marginTop: 20 }}>
          {t('device.desired')}
        </Typography.Title>
        {desired.length === 0 ? (
          <Typography.Text type="secondary">{t('device.noDesired')}</Typography.Text>
        ) : (
          <div className="iot-shadow-grid">
            {desired.map(([key, value]) => (
              <div className="iot-shadow-item" key={key}>
                <div className="iot-shadow-label">{key}</div>
                <div className="iot-shadow-value">{String(value)}</div>
              </div>
            ))}
          </div>
        )}

        <Typography.Title level={5} style={{ marginTop: 20 }}>
          {t('device.recentTelemetry')}
        </Typography.Title>
        <Table<TelemetryVO>
          size="small"
          rowKey={(row) => `${row.identifier}:${row.ts}`}
          dataSource={recent}
          pagination={false}
          locale={{ emptyText: t('device.noTelemetry') }}
          columns={[
            { title: t('common.identifier'), dataIndex: 'identifier', width: 180 },
            {
              title: t('device.value'),
              key: 'value',
              render: (_, row) =>
                row.value === null || row.value === undefined ? row.valueText : row.value,
            },
            { title: t('common.time'), dataIndex: 'ts', width: 200 },
          ]}
        />
      </Drawer>
    </>
  );
}
