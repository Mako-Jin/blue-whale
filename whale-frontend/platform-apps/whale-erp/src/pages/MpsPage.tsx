// ERP 主生产计划页：列表、新建（期间 + 物料分录）、下达与取消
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
  cancelMpsPlan,
  createMpsPlan,
  getMpsPlan,
  pageMpsPlans,
  releaseMpsPlan,
  type MpsLineView,
  type MpsPlanView,
} from '../api/mfg';
import { listErpItems, type ErpItem } from '../api/erp';
import { useI18n } from '../i18n';
import { hasPermission } from '../utils/permission';
import { quantity, scmStatusColor, scmStatusLabel } from '../utils/scm';

/** 计划分录表单值 */
interface MpsLineFormValues {
  itemCode: string;
  plannedQuantity?: number;
  uom?: string;
}

/** 主生产计划表单值 */
interface MpsFormValues {
  period: Dayjs;
  remark?: string;
  lines: MpsLineFormValues[];
}

/** 主生产计划页 */
export default function MpsPage() {
  const { t } = useI18n();
  const [data, setData] = useState<MpsPlanView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<MpsPlanView | null>(null);
  const [items, setItems] = useState<ErpItem[]>([]);
  const [form] = Form.useForm<MpsFormValues>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageMpsPlans({ size: 50, keyword, status });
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
      lines: [{ itemCode: '', plannedQuantity: 1 }],
    });
    setCreateOpen(true);
  };

  const handleCreate = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await createMpsPlan({
      period: values.period.format('YYYY-MM'),
      remark: values.remark,
      lines: values.lines.map((line) => ({
        itemCode: line.itemCode,
        plannedQuantity: Number(line.plannedQuantity ?? 0),
        uom: line.uom,
      })),
    });
    message.success(t('mfg.mps.created'));
    setCreateOpen(false);
    setVersion((value) => value + 1);
  };

  const handleRelease = async (id: number) => {
    await releaseMpsPlan(id);
    message.success(t('mfg.mps.released'));
    setVersion((value) => value + 1);
  };

  const handleCancel = async (id: number) => {
    await cancelMpsPlan(id);
    message.success(t('mfg.mps.cancelled'));
    setVersion((value) => value + 1);
  };

  const handleDetail = async (id: number) => {
    setDetail(await getMpsPlan(id));
  };

  const columns: TableProps<MpsPlanView>['columns'] = [
    { title: t('mfg.mps.planNo'), dataIndex: 'planNo', key: 'planNo', width: 180 },
    { title: t('mfg.mps.period'), dataIndex: 'period', key: 'period', width: 110 },
    {
      title: t('mfg.mps.totalPlanned'),
      dataIndex: 'totalPlanned',
      key: 'totalPlanned',
      width: 130,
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
          {record.status === 'DRAFT' && hasPermission('sys:erp:mps:release') ? (
            <Popconfirm
              title={t('mfg.mps.releaseConfirm')}
              onConfirm={() => handleRelease(record.id)}
            >
              <Button type="link" size="small">
                {t('mfg.mps.release')}
              </Button>
            </Popconfirm>
          ) : null}
          {record.status === 'DRAFT' && hasPermission('sys:erp:mps:cancel') ? (
            <Popconfirm
              title={t('mfg.mps.cancelConfirm')}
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

  const lineColumns: TableProps<MpsLineView>['columns'] = [
    { title: t('mfg.common.line'), dataIndex: 'lineNo', key: 'lineNo', width: 60 },
    { title: t('mfg.common.itemCode'), dataIndex: 'itemCode', key: 'itemCode', width: 140 },
    { title: t('mfg.common.itemName'), dataIndex: 'itemName', key: 'itemName' },
    { title: t('mfg.common.uom'), dataIndex: 'uom', key: 'uom', width: 90 },
    {
      title: t('mfg.mps.plannedQuantity'),
      dataIndex: 'plannedQuantity',
      key: 'plannedQuantity',
      width: 120,
      render: quantity,
    },
    {
      title: t('mfg.mps.releasedQuantity'),
      dataIndex: 'releasedQuantity',
      key: 'releasedQuantity',
      width: 120,
      render: quantity,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('mfg.mps.searchPlaceholder')}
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
          onClick={() => setStatus('RELEASED')}
          type={status === 'RELEASED' ? 'primary' : 'default'}
        >
          {t('dict.status.RELEASED')}
        </Button>
        <Button
          onClick={() => setStatus('CANCELLED')}
          type={status === 'CANCELLED' ? 'primary' : 'default'}
        >
          {t('dict.status.CANCELLED')}
        </Button>
        {hasPermission('sys:erp:mps:add') ? (
          <Button type="primary" onClick={openCreate}>
            {t('mfg.mps.create')}
          </Button>
        ) : null}
      </Space>
      <Table<MpsPlanView> rowKey="id" loading={loading} columns={columns} dataSource={data} />
      <Modal
        open={createOpen}
        title={t('mfg.mps.create')}
        width={880}
        onOk={handleCreate}
        onCancel={() => setCreateOpen(false)}
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="period"
            label={t('mfg.mps.period')}
            rules={[{ required: true, message: t('mfg.mps.periodRequired') }]}
          >
            <DatePicker picker="month" format="YYYY-MM" />
          </Form.Item>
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
                      name={[field.name, 'plannedQuantity']}
                      rules={[{ required: true, message: t('mfg.mps.plannedQuantity') }]}
                    >
                      <InputNumber
                        placeholder={t('mfg.mps.plannedQuantity')}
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
                <Button type="dashed" onClick={() => add({ plannedQuantity: 1 })} block>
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
            ? t('mfg.mps.detailTitle', { planNo: detail.planNo })
            : t('mfg.mps.detailTitleFallback')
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
              <span>
                {t('mfg.common.statusWithValue', { value: scmStatusLabel(detail.status, t) })}
              </span>
              <span>
                {t('mfg.mps.totalPlannedWithValue', { value: quantity(detail.totalPlanned) })}
              </span>
            </Space>
            <Table<MpsLineView>
              rowKey="lineNo"
              size="small"
              columns={lineColumns}
              dataSource={detail.lines ?? []}
              pagination={false}
            />
          </Space>
        ) : null}
      </Modal>
    </Space>
  );
}
