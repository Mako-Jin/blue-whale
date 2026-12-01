// ERP MRP 运算页：需求行录入、执行运算、运行记录、详情与重跑
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  DatePicker,
  Descriptions,
  Drawer,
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
  getMrpRun,
  pageMrpRuns,
  rerunMrp,
  runMrp,
  type MrpPlannedOrderView,
  type MrpRunLineView,
  type MrpRunView,
} from '../api/mfg';
import { listErpItems, type ErpItem } from '../api/erp';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';
import { hasPermission } from '../utils/permission';
import { quantity, scmStatusColor, scmStatusLabel } from '../utils/scm';

/** 需求行表单值 */
interface DemandLineFormValues {
  itemCode: string;
  bomNo: string;
  versionNo: string;
  quantity?: number;
  dueDate: Dayjs;
}

/** MRP 运算表单值 */
interface MrpRunFormValues {
  remark?: string;
  lines: DemandLineFormValues[];
}

/** 计划订单建议类型文案键（渲染期 t() 现翻） */
const ORDER_TYPE_LABEL: Record<string, MessageKey> = {
  PURCHASE: 'mfg.mrp.typePurchase',
  PRODUCTION: 'mfg.mrp.typeProduction',
};

/** 时间格式化 */
function formatTime(value?: string): string {
  return value ? dayjs(value).format('YYYY-MM-DD HH:mm:ss') : '-';
}

/** MRP 运算页 */
export default function MrpRunPage() {
  const { t } = useI18n();
  const [data, setData] = useState<MrpRunView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<MrpRunView | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [items, setItems] = useState<ErpItem[]>([]);
  const [form] = Form.useForm<MrpRunFormValues>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageMrpRuns({ size: 50, keyword, status });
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
      lines: [{ itemCode: '', bomNo: '', versionNo: '', quantity: 1, dueDate: dayjs() }],
    });
    setCreateOpen(true);
  };

  const openDetail = async (id: number) => {
    setDetail(await getMrpRun(id));
    setDetailOpen(true);
  };

  const handleRun = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    const result = await runMrp({
      remark: values.remark,
      lines: values.lines.map((line) => ({
        itemCode: line.itemCode,
        bomNo: line.bomNo.trim(),
        versionNo: line.versionNo.trim(),
        quantity: Number(line.quantity ?? 0),
        dueDate: line.dueDate.format('YYYY-MM-DD'),
      })),
    });
    setCreateOpen(false);
    setVersion((value) => value + 1);
    if (result.status === 'FAILED') {
      message.error(
        t('mfg.mrp.runFailed', { reason: result.errorMessage ?? t('mfg.mrp.unknownReason') }),
      );
    } else {
      message.success(t('mfg.mrp.runCompleted', { n: result.plannedOrderCount }));
    }
    await openDetail(result.id);
  };

  const handleRerun = async (id: number) => {
    const result = await rerunMrp(id);
    setVersion((value) => value + 1);
    if (result.status === 'FAILED') {
      message.error(
        t('mfg.mrp.rerunFailed', { reason: result.errorMessage ?? t('mfg.mrp.unknownReason') }),
      );
    } else {
      message.success(t('mfg.mrp.rerunCompleted', { runNo: result.runNo }));
    }
    await openDetail(result.id);
  };

  const columns: TableProps<MrpRunView>['columns'] = [
    { title: t('mfg.mrp.runNo'), dataIndex: 'runNo', key: 'runNo', width: 180 },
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
      title: t('mfg.mrp.demandLines'),
      dataIndex: 'demandLineCount',
      key: 'demandLineCount',
      width: 90,
    },
    {
      title: t('mfg.mrp.snapshotLines'),
      dataIndex: 'snapshotLineCount',
      key: 'snapshotLineCount',
      width: 110,
    },
    {
      title: t('mfg.mrp.plannedOrders'),
      dataIndex: 'plannedOrderCount',
      key: 'plannedOrderCount',
      width: 100,
    },
    {
      title: t('mfg.mrp.startTime'),
      dataIndex: 'startTime',
      key: 'startTime',
      width: 180,
      render: formatTime,
    },
    {
      title: t('mfg.mrp.endTime'),
      dataIndex: 'endTime',
      key: 'endTime',
      width: 180,
      render: formatTime,
    },
    {
      title: t('mfg.common.action'),
      key: 'action',
      width: 180,
      render: (_, record) => (
        <Space size="small">
          <Button type="link" size="small" onClick={() => openDetail(record.id)}>
            {t('mfg.common.view')}
          </Button>
          {record.status !== 'RUNNING' && hasPermission('sys:erp:mrp:run') ? (
            <Popconfirm title={t('mfg.mrp.rerunConfirm')} onConfirm={() => handleRerun(record.id)}>
              <Button type="link" size="small">
                {t('mfg.mrp.rerun')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  const lineColumns: TableProps<MrpRunLineView>['columns'] = [
    { title: t('mfg.common.line'), dataIndex: 'lineNo', key: 'lineNo', width: 60 },
    { title: t('mfg.mrp.demandItem'), dataIndex: 'itemCode', key: 'itemCode', width: 140 },
    { title: t('mfg.mrp.bomNo'), dataIndex: 'bomNo', key: 'bomNo', width: 160 },
    { title: t('mfg.mrp.bomVersion'), dataIndex: 'bomVersion', key: 'bomVersion', width: 110 },
    {
      title: t('mfg.prod.requiredQuantity'),
      dataIndex: 'quantity',
      key: 'quantity',
      width: 120,
      render: quantity,
    },
    { title: t('mfg.mrp.demandDate'), dataIndex: 'dueDate', key: 'dueDate', width: 120 },
  ];

  const orderColumns: TableProps<MrpPlannedOrderView>['columns'] = [
    { title: t('mfg.mrp.orderNo'), dataIndex: 'orderNo', key: 'orderNo', width: 180 },
    {
      title: t('mfg.mrp.typeLabel'),
      dataIndex: 'orderType',
      key: 'orderType',
      width: 100,
      render: (value) => {
        const typeKey = ORDER_TYPE_LABEL[String(value)];
        return (
          <Tag color={value === 'PRODUCTION' ? 'blue' : 'orange'}>
            {typeKey ? t(typeKey) : value}
          </Tag>
        );
      },
    },
    {
      title: t('mfg.common.item'),
      key: 'item',
      render: (_, record) => `${record.itemCode}${record.itemName ? ` ${record.itemName}` : ''}`,
    },
    { title: t('mfg.mrp.level'), dataIndex: 'itemLevel', key: 'itemLevel', width: 80 },
    {
      title: t('mfg.mrp.grossQuantity'),
      dataIndex: 'grossQuantity',
      key: 'grossQuantity',
      width: 110,
      render: quantity,
    },
    {
      title: t('mfg.mrp.availableQuantity'),
      dataIndex: 'availableQuantity',
      key: 'availableQuantity',
      width: 110,
      render: quantity,
    },
    {
      title: t('mfg.mrp.netQuantity'),
      dataIndex: 'netQuantity',
      key: 'netQuantity',
      width: 110,
      render: quantity,
    },
    { title: t('mfg.mrp.demandDate'), dataIndex: 'needDate', key: 'needDate', width: 110 },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('mfg.mrp.searchPlaceholder')}
          style={{ width: 240 }}
          onSearch={(value) => setKeyword(value)}
        />
        <Button onClick={() => setStatus(undefined)} type={status ? 'default' : 'primary'}>
          {t('mfg.common.all')}
        </Button>
        <Button
          onClick={() => setStatus('RUNNING')}
          type={status === 'RUNNING' ? 'primary' : 'default'}
        >
          {t('dict.status.RUNNING')}
        </Button>
        <Button
          onClick={() => setStatus('COMPLETED')}
          type={status === 'COMPLETED' ? 'primary' : 'default'}
        >
          {t('mfg.mrp.completed')}
        </Button>
        <Button
          onClick={() => setStatus('FAILED')}
          type={status === 'FAILED' ? 'primary' : 'default'}
        >
          {t('dict.status.FAILED')}
        </Button>
        {hasPermission('sys:erp:mrp:run') ? (
          <Button type="primary" onClick={openCreate}>
            {t('mfg.mrp.runMrp')}
          </Button>
        ) : null}
      </Space>
      <Table<MrpRunView> rowKey="id" loading={loading} columns={columns} dataSource={data} />
      <Modal
        open={createOpen}
        title={t('mfg.mrp.runMrp')}
        width={960}
        onOk={handleRun}
        onCancel={() => setCreateOpen(false)}
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Form.List name="lines">
            {(fields, { add, remove }) => (
              <Space direction="vertical" size="small" style={{ width: '100%' }}>
                {fields.map((field) => (
                  <Space key={field.key} align="baseline" wrap>
                    <Form.Item
                      name={[field.name, 'itemCode']}
                      rules={[{ required: true, message: t('mfg.mrp.demandItemRequired') }]}
                    >
                      <Select
                        showSearch
                        optionFilterProp="label"
                        placeholder={t('mfg.mrp.demandItem')}
                        style={{ width: 240 }}
                        options={items.map((item) => ({
                          value: item.code,
                          label: `${item.code} ${item.name}`,
                        }))}
                      />
                    </Form.Item>
                    <Form.Item
                      name={[field.name, 'bomNo']}
                      rules={[{ required: true, message: t('mfg.mrp.bomNoRequired') }]}
                    >
                      <Input
                        placeholder={t('mfg.mrp.bomNoPlaceholder')}
                        style={{ width: 160 }}
                        maxLength={64}
                      />
                    </Form.Item>
                    <Form.Item
                      name={[field.name, 'versionNo']}
                      rules={[{ required: true, message: t('mfg.mrp.bomVersionRequired') }]}
                    >
                      <Input
                        placeholder={t('mfg.mrp.bomVersion')}
                        style={{ width: 110 }}
                        maxLength={32}
                      />
                    </Form.Item>
                    <Form.Item
                      name={[field.name, 'quantity']}
                      rules={[{ required: true, message: t('mfg.mrp.quantityRequired') }]}
                    >
                      <InputNumber
                        placeholder={t('mfg.mrp.quantityRequired')}
                        min={0.0001}
                        precision={4}
                        style={{ width: 120 }}
                      />
                    </Form.Item>
                    <Form.Item
                      name={[field.name, 'dueDate']}
                      rules={[{ required: true, message: t('mfg.mrp.demandDate') }]}
                    >
                      <DatePicker placeholder={t('mfg.mrp.demandDate')} />
                    </Form.Item>
                    <Button type="link" danger onClick={() => remove(field.name)}>
                      {t('mfg.common.delete')}
                    </Button>
                  </Space>
                ))}
                <Button type="dashed" onClick={() => add({ quantity: 1, dueDate: dayjs() })} block>
                  {t('mfg.mrp.addDemandLine')}
                </Button>
              </Space>
            )}
          </Form.List>
          <Form.Item name="remark" label={t('mfg.common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
      <Drawer
        open={detailOpen}
        title={
          detail
            ? t('mfg.mrp.detailTitle', { runNo: detail.runNo })
            : t('mfg.mrp.detailTitleFallback')
        }
        width={1000}
        onClose={() => setDetailOpen(false)}
        destroyOnHidden
      >
        {detail ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Descriptions column={2} size="small" bordered>
              <Descriptions.Item label={t('mfg.common.status')}>
                <Tag color={scmStatusColor(detail.status)}>{scmStatusLabel(detail.status, t)}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label={t('mfg.common.remark')}>
                {detail.remark ?? '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('mfg.mrp.demandLines')}>
                {detail.demandLineCount}
              </Descriptions.Item>
              <Descriptions.Item label={t('mfg.mrp.snapshotLines')}>
                {detail.snapshotLineCount}
              </Descriptions.Item>
              <Descriptions.Item label={t('mfg.mrp.plannedOrders')}>
                {detail.plannedOrderCount}
              </Descriptions.Item>
              <Descriptions.Item label={t('mfg.mrp.elapsed')}>
                {formatTime(detail.startTime)} ~ {formatTime(detail.endTime)}
              </Descriptions.Item>
            </Descriptions>
            {detail.errorMessage ? (
              <Alert
                type="error"
                showIcon
                message={t('mfg.mrp.failReason')}
                description={detail.errorMessage}
              />
            ) : null}
            <Table<MrpRunLineView>
              rowKey="lineNo"
              size="small"
              title={() => t('mfg.mrp.inputDemandLines')}
              columns={lineColumns}
              dataSource={detail.lines ?? []}
              pagination={false}
            />
            <Table<MrpPlannedOrderView>
              rowKey="id"
              size="small"
              title={() => t('mfg.mrp.orderOverview')}
              columns={orderColumns}
              dataSource={detail.orders ?? []}
              pagination={false}
            />
          </Space>
        ) : null}
      </Drawer>
    </Space>
  );
}
