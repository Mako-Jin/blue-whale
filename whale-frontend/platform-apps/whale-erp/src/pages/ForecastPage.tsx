// ERP 需求预测页：列表、新建（期间 + 物料分录）、发布与取消
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import {
  cancelForecast,
  createForecast,
  getForecast,
  getForecastAccuracy,
  pageForecasts,
  publishForecast,
  type ForecastAccuracyView,
  type ForecastLineView,
  type ForecastView,
} from '../api/mfg';
import { listErpItems, type ErpItem } from '../api/erp';
import { useI18n } from '../i18n';
import { hasPermission } from '../utils/permission';
import { quantity, scmStatusColor, scmStatusLabel } from '../utils/scm';

/** 预测分录表单值 */
interface ForecastLineFormValues {
  itemCode: string;
  quantity?: number;
  uom?: string;
}

/** 预测批次表单值 */
interface ForecastFormValues {
  period: Dayjs;
  version?: number;
  remark?: string;
  lines: ForecastLineFormValues[];
}

/** 需求预测页 */
export default function ForecastPage() {
  const { t } = useI18n();
  const [data, setData] = useState<ForecastView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<ForecastView | null>(null);
  const [items, setItems] = useState<ErpItem[]>([]);
  const [accuracyOpen, setAccuracyOpen] = useState(false);
  const [accuracyPeriod, setAccuracyPeriod] = useState<Dayjs>(dayjs());
  const [accuracyKeyword, setAccuracyKeyword] = useState('');
  const [accuracyRows, setAccuracyRows] = useState<ForecastAccuracyView[]>([]);
  const [accuracyLoading, setAccuracyLoading] = useState(false);
  const [form] = Form.useForm<ForecastFormValues>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageForecasts({ size: 50, keyword, status });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, status]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const openCreate = async () => {
    setItems(await listErpItems());
    form.resetFields();
    form.setFieldsValue({
      period: dayjs(),
      version: 1,
      lines: [{ itemCode: '', quantity: 1 }],
    });
    setCreateOpen(true);
  };

  const handleCreate = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await createForecast({
      period: values.period.format('YYYY-MM'),
      version: values.version,
      remark: values.remark,
      lines: values.lines.map((line) => ({
        itemCode: line.itemCode,
        quantity: Number(line.quantity ?? 0),
        uom: line.uom,
      })),
    });
    message.success(t('mfg.forecast.created'));
    setCreateOpen(false);
    setVersion((value) => value + 1);
  };

  const handlePublish = async (id: number) => {
    await publishForecast(id);
    message.success(t('mfg.forecast.published'));
    setVersion((value) => value + 1);
  };

  const handleCancel = async (id: number) => {
    await cancelForecast(id);
    message.success(t('mfg.forecast.cancelled'));
    setVersion((value) => value + 1);
  };

  const handleDetail = async (id: number) => {
    setDetail(await getForecast(id));
  };

  const loadAccuracy = useCallback(async (period: Dayjs, kw: string) => {
    setAccuracyLoading(true);
    try {
      setAccuracyRows(await getForecastAccuracy(period.format('YYYY-MM'), kw));
    } finally {
      setAccuracyLoading(false);
    }
  }, []);

  const openAccuracy = () => {
    const period = dayjs();
    setAccuracyPeriod(period);
    setAccuracyKeyword('');
    setAccuracyOpen(true);
    void loadAccuracy(period, '');
  };

  const columns: TableProps<ForecastView>['columns'] = [
    { title: t('mfg.forecast.batchNo'), dataIndex: 'batchNo', key: 'batchNo', width: 180 },
    { title: t('mfg.forecast.period'), dataIndex: 'period', key: 'period', width: 110 },
    { title: t('mfg.common.version'), dataIndex: 'version', key: 'version', width: 80 },
    {
      title: t('mfg.forecast.totalQuantity'),
      dataIndex: 'totalQuantity',
      key: 'totalQuantity',
      width: 120,
      render: quantity,
    },
    {
      title: t('mfg.common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value) => (
        <Tag color={scmStatusColor(String(value))}>{scmStatusLabel(String(value), t)}</Tag>
      ),
    },
    {
      title: t('mfg.common.action'),
      key: 'action',
      width: 220,
      render: (_, record) => (
        <Space size="small">
          <Button type="link" size="small" onClick={() => handleDetail(record.id)}>
            {t('mfg.common.view')}
          </Button>
          {record.status === 'DRAFT' && hasPermission('sys:erp:forecast:publish') ? (
            <Popconfirm
              title={t('mfg.forecast.publishConfirm')}
              onConfirm={() => handlePublish(record.id)}
            >
              <Button type="link" size="small">
                {t('mfg.forecast.publish')}
              </Button>
            </Popconfirm>
          ) : null}
          {(record.status === 'DRAFT' || record.status === 'PUBLISHED') &&
          hasPermission('sys:erp:forecast:cancel') ? (
            <Popconfirm
              title={t('mfg.forecast.cancelConfirm')}
              onConfirm={() => handleCancel(record.id)}
            >
              <Button type="link" size="small" danger>
                {t('mfg.common.cancel')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  const lineColumns: TableProps<ForecastLineView>['columns'] = [
    { title: t('mfg.common.line'), dataIndex: 'lineNo', key: 'lineNo', width: 60 },
    { title: t('mfg.common.itemCode'), dataIndex: 'itemCode', key: 'itemCode', width: 140 },
    { title: t('mfg.common.itemName'), dataIndex: 'itemName', key: 'itemName' },
    { title: t('mfg.common.uom'), dataIndex: 'uom', key: 'uom', width: 90 },
    {
      title: t('mfg.forecast.quantity'),
      dataIndex: 'quantity',
      key: 'quantity',
      width: 120,
      render: quantity,
    },
  ];

  const accuracyColumns: TableProps<ForecastAccuracyView>['columns'] = [
    { title: t('mfg.common.itemCode'), dataIndex: 'itemCode', key: 'itemCode', width: 140 },
    { title: t('mfg.common.itemName'), dataIndex: 'itemName', key: 'itemName' },
    { title: t('mfg.common.uom'), dataIndex: 'uom', key: 'uom', width: 80 },
    {
      title: t('mfg.forecast.accuracyForecast'),
      dataIndex: 'forecastQuantity',
      key: 'forecastQuantity',
      width: 110,
      render: quantity,
    },
    {
      title: t('mfg.forecast.accuracyActual'),
      dataIndex: 'actualQuantity',
      key: 'actualQuantity',
      width: 110,
      render: quantity,
    },
    {
      title: t('mfg.forecast.accuracyVariance'),
      dataIndex: 'variance',
      key: 'variance',
      width: 110,
      render: quantity,
    },
    {
      title: t('mfg.forecast.accuracyRate'),
      dataIndex: 'accuracyRate',
      key: 'accuracyRate',
      width: 110,
      render: (value) => `${(Number(value) * 100).toFixed(2)}%`,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('mfg.forecast.searchPlaceholder')}
          style={{ width: 240 }}
          onSearch={(value) => setKeyword(value)}
        />
        <Button onClick={() => setStatus(undefined)} type={status ? 'default' : 'primary'}>
          {t('mfg.common.all')}
        </Button>
        <Button
          onClick={() => setStatus('DRAFT')}
          type={status === 'DRAFT' ? 'primary' : 'default'}
        >
          {t('dict.status.DRAFT')}
        </Button>
        <Button
          onClick={() => setStatus('PUBLISHED')}
          type={status === 'PUBLISHED' ? 'primary' : 'default'}
        >
          {t('dict.status.PUBLISHED')}
        </Button>
        <Button
          onClick={() => setStatus('CANCELLED')}
          type={status === 'CANCELLED' ? 'primary' : 'default'}
        >
          {t('dict.status.CANCELLED')}
        </Button>
        {hasPermission('sys:erp:forecast:add') ? (
          <Button type="primary" onClick={openCreate}>
            {t('mfg.forecast.create')}
          </Button>
        ) : null}
        {hasPermission('sys:erp:forecast:accuracy') ? (
          <Button onClick={openAccuracy}>{t('mfg.forecast.accuracyEntry')}</Button>
        ) : null}
      </Space>
      <Table<ForecastView> rowKey="id" loading={loading} columns={columns} dataSource={data} />
      <Modal
        open={createOpen}
        title={t('mfg.forecast.create')}
        width={880}
        onOk={handleCreate}
        onCancel={() => setCreateOpen(false)}
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Space size="large" wrap>
            <Form.Item
              name="period"
              label={t('mfg.forecast.period')}
              rules={[{ required: true, message: t('mfg.forecast.periodRequired') }]}
            >
              <DatePicker picker="month" format="YYYY-MM" />
            </Form.Item>
            <Form.Item name="version" label={t('mfg.common.version')}>
              <InputNumber min={1} precision={0} style={{ width: 120 }} />
            </Form.Item>
          </Space>
          <Form.List name="lines">
            {(fields, { add, remove }) => (
              <Space direction="vertical" size="small" style={{ width: '100%' }}>
                {fields.map((field) => (
                  <Space key={field.key} align="baseline" wrap>
                    <Form.Item
                      name={[field.name, 'itemCode']}
                      rules={[{ required: true, message: t('mfg.common.selectItem') }]}
                    >
                      <Select
                        showSearch
                        optionFilterProp="label"
                        placeholder={t('mfg.common.itemPlaceholder')}
                        style={{ width: 280 }}
                        options={items.map((item) => ({
                          value: item.code,
                          label: `${item.code} ${item.name}`,
                        }))}
                      />
                    </Form.Item>
                    <Form.Item
                      name={[field.name, 'quantity']}
                      rules={[{ required: true, message: t('mfg.forecast.quantityRequired') }]}
                    >
                      <InputNumber
                        placeholder={t('mfg.forecast.quantityRequired')}
                        min={0.0001}
                        precision={4}
                        style={{ width: 120 }}
                      />
                    </Form.Item>
                    <Form.Item name={[field.name, 'uom']}>
                      <Input
                        placeholder={t('mfg.common.uom')}
                        style={{ width: 90 }}
                        maxLength={16}
                      />
                    </Form.Item>
                    <Button type="link" danger onClick={() => remove(field.name)}>
                      {t('mfg.common.delete')}
                    </Button>
                  </Space>
                ))}
                <Button type="dashed" onClick={() => add({ quantity: 1 })} block>
                  {t('mfg.common.addLine')}
                </Button>
              </Space>
            )}
          </Form.List>
          <Form.Item name="remark" label={t('mfg.common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={detail !== null}
        title={
          detail
            ? t('mfg.forecast.detailTitle', { batchNo: detail.batchNo })
            : t('mfg.forecast.detailTitleFallback')
        }
        footer={null}
        width={880}
        onCancel={() => setDetail(null)}
        destroyOnHidden
      >
        {detail ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Space size="large" wrap>
              <span>{t('mfg.common.periodWithValue', { value: detail.period })}</span>
              <span>{t('mfg.common.versionWithValue', { value: detail.version })}</span>
              <span>
                {t('mfg.common.statusWithValue', { value: scmStatusLabel(detail.status, t) })}
              </span>
              <span>
                {t('mfg.forecast.totalQuantityWithValue', {
                  value: quantity(detail.totalQuantity),
                })}
              </span>
            </Space>
            <Table<ForecastLineView>
              rowKey="lineNo"
              size="small"
              columns={lineColumns}
              dataSource={detail.lines ?? []}
              pagination={false}
            />
          </Space>
        ) : null}
      </Modal>
      <Modal
        open={accuracyOpen}
        title={t('mfg.forecast.accuracyTitle')}
        footer={null}
        width={880}
        onCancel={() => setAccuracyOpen(false)}
        destroyOnHidden
      >
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <Space wrap>
            <DatePicker
              picker="month"
              format="YYYY-MM"
              value={accuracyPeriod}
              onChange={(value) => {
                if (value) {
                  setAccuracyPeriod(value);
                  void loadAccuracy(value, accuracyKeyword);
                }
              }}
            />
            <Input.Search
              allowClear
              placeholder={t('mfg.forecast.accuracySearchPlaceholder')}
              style={{ width: 240 }}
              onSearch={(value) => {
                setAccuracyKeyword(value);
                void loadAccuracy(accuracyPeriod, value);
              }}
            />
          </Space>
          <Table<ForecastAccuracyView>
            rowKey={(record) => `${record.period}-${record.itemId ?? record.itemCode}`}
            size="small"
            loading={accuracyLoading}
            columns={accuracyColumns}
            dataSource={accuracyRows}
            pagination={false}
            locale={{ emptyText: t('mfg.forecast.accuracyEmpty') }}
          />
          <span>{t('mfg.forecast.accuracyHint')}</span>
        </Space>
      </Modal>
    </Space>
  );
}
