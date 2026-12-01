// ERP 库存盘点页：列表、新建（按仓库余额预填账面数量）、过账与取消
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
  cancelStocktake,
  createStocktake,
  getStocktake,
  pageStockBalances,
  pageStocktakes,
  postStocktake,
  type StockBalanceView,
  type StocktakeLineView,
  type StocktakeView,
} from '../api/scm';
import { pageWarehouses, type ErpWarehouse } from '../api/masterdata';
import { useI18n } from '../i18n';
import { hasPermission } from '../utils/permission';
import { money, quantity, scmStatusColor, scmStatusLabel } from '../utils/scm';

/** 盘点录入行：账面数量取库存余额，实盘数量可编辑 */
interface CountedRow {
  itemCode: string;
  itemName?: string;
  bookQuantity: number;
  countedQuantity: number;
}

/** 盘点单表单值 */
interface StocktakeFormValues {
  stocktakeDate: Dayjs;
  warehouseId: number;
  remark?: string;
}

/** 库存盘点页 */
export default function StocktakePage() {
  const { t } = useI18n();
  const [data, setData] = useState<StocktakeView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<StocktakeView | null>(null);
  const [warehouses, setWarehouses] = useState<ErpWarehouse[]>([]);
  const [rows, setRows] = useState<CountedRow[]>([]);
  const [rowsLoading, setRowsLoading] = useState(false);
  const [form] = Form.useForm<StocktakeFormValues>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageStocktakes({ size: 50, keyword, status });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, status]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const openCreate = async () => {
    const warehousePage = await pageWarehouses({ size: 100 });
    setWarehouses(warehousePage.records);
    setRows([]);
    form.resetFields();
    form.setFieldsValue({ stocktakeDate: dayjs() });
    setCreateOpen(true);
  };

  const handleWarehouseChange = async (warehouseId: number) => {
    setRowsLoading(true);
    try {
      const page = await pageStockBalances({ warehouseId, size: 100 });
      setRows(
        page.records.map((balance: StockBalanceView) => ({
          itemCode: balance.itemCode,
          itemName: balance.itemName,
          bookQuantity: Number(balance.quantity ?? 0),
          countedQuantity: Number(balance.quantity ?? 0),
        })),
      );
    } finally {
      setRowsLoading(false);
    }
  };

  const handleCreate = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    if (rows.length === 0) {
      message.warning(t('scm.stocktake.noBalance'));
      return;
    }
    await createStocktake({
      stocktakeDate: values.stocktakeDate.format('YYYY-MM-DD'),
      warehouseId: values.warehouseId,
      remark: values.remark,
      lines: rows.map((row) => ({
        itemCode: row.itemCode,
        countedQuantity: Number(row.countedQuantity ?? 0),
      })),
    });
    message.success(t('scm.stocktake.created'));
    setCreateOpen(false);
    setVersion((value) => value + 1);
  };

  const handlePost = async (id: number) => {
    await postStocktake(id);
    message.success(t('scm.stocktake.posted'));
    setVersion((value) => value + 1);
  };

  const handleCancel = async (id: number) => {
    await cancelStocktake(id);
    message.success(t('scm.stocktake.cancelled'));
    setVersion((value) => value + 1);
  };

  const handleDetail = async (id: number) => {
    setDetail(await getStocktake(id));
  };

  const columns: TableProps<StocktakeView>['columns'] = [
    { title: t('scm.stocktake.docNo'), dataIndex: 'docNo', key: 'docNo', width: 180 },
    {
      title: t('scm.stocktake.stocktakeDate'),
      dataIndex: 'stocktakeDate',
      key: 'stocktakeDate',
      width: 110,
    },
    { title: t('scm.common.warehouse'), dataIndex: 'warehouseName', key: 'warehouseName' },
    {
      title: t('scm.stocktake.gainAmount'),
      dataIndex: 'gainAmount',
      key: 'gainAmount',
      width: 120,
      render: money,
    },
    {
      title: t('scm.stocktake.lossAmount'),
      dataIndex: 'lossAmount',
      key: 'lossAmount',
      width: 120,
      render: money,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value) => (
        <Tag color={scmStatusColor(String(value))}>{scmStatusLabel(String(value), t)}</Tag>
      ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 200,
      render: (_, record) => (
        <Space size="small">
          <Button type="link" size="small" onClick={() => handleDetail(record.id)}>
            {t('common.view')}
          </Button>
          {record.status === 'DRAFT' && hasPermission('sys:erp:stocktake:post') ? (
            <Popconfirm
              title={t('scm.stocktake.postConfirm')}
              onConfirm={() => handlePost(record.id)}
            >
              <Button type="link" size="small">
                {t('scm.common.post')}
              </Button>
            </Popconfirm>
          ) : null}
          {record.status === 'DRAFT' && hasPermission('sys:erp:stocktake:cancel') ? (
            <Popconfirm
              title={t('scm.stocktake.cancelConfirm')}
              onConfirm={() => handleCancel(record.id)}
            >
              <Button type="link" size="small" danger>
                {t('common.cancel')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  const countedColumns: TableProps<CountedRow>['columns'] = [
    { title: t('scm.common.itemCode'), dataIndex: 'itemCode', key: 'itemCode', width: 140 },
    { title: t('scm.common.itemName'), dataIndex: 'itemName', key: 'itemName' },
    {
      title: t('scm.stocktake.bookQuantity'),
      dataIndex: 'bookQuantity',
      key: 'bookQuantity',
      width: 110,
      render: quantity,
    },
    {
      title: t('scm.stocktake.countedQuantity'),
      dataIndex: 'countedQuantity',
      key: 'countedQuantity',
      width: 150,
      render: (value, record) => (
        <InputNumber
          min={0}
          precision={4}
          value={Number(value ?? 0)}
          style={{ width: 120 }}
          onChange={(next) =>
            setRows((previous) =>
              previous.map((row) =>
                row.itemCode === record.itemCode
                  ? { ...row, countedQuantity: Number(next ?? 0) }
                  : row,
              ),
            )
          }
        />
      ),
    },
    {
      title: t('scm.stocktake.difference'),
      key: 'difference',
      width: 110,
      render: (_, record) => quantity(Number(record.countedQuantity) - Number(record.bookQuantity)),
    },
  ];

  const lineColumns: TableProps<StocktakeLineView>['columns'] = [
    { title: t('scm.common.line'), dataIndex: 'lineNo', key: 'lineNo', width: 60 },
    { title: t('scm.common.itemCode'), dataIndex: 'itemCode', key: 'itemCode', width: 140 },
    { title: t('scm.common.itemName'), dataIndex: 'itemName', key: 'itemName' },
    { title: t('scm.common.uom'), dataIndex: 'uom', key: 'uom', width: 80 },
    {
      title: t('scm.stocktake.bookQuantity'),
      dataIndex: 'bookQuantity',
      key: 'bookQuantity',
      width: 110,
      render: quantity,
    },
    {
      title: t('scm.stocktake.countedQuantity'),
      dataIndex: 'countedQuantity',
      key: 'countedQuantity',
      width: 110,
      render: quantity,
    },
    {
      title: t('scm.stocktake.difference'),
      dataIndex: 'difference',
      key: 'difference',
      width: 100,
      render: quantity,
    },
    {
      title: t('scm.common.unitCost'),
      dataIndex: 'unitCost',
      key: 'unitCost',
      width: 110,
      render: money,
    },
    { title: t('common.amount'), dataIndex: 'amount', key: 'amount', width: 110, render: money },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('scm.stocktake.searchPlaceholder')}
          style={{ width: 240 }}
          onSearch={(value) => setKeyword(value)}
        />
        <Button onClick={() => setStatus(undefined)} type={status ? 'default' : 'primary'}>
          {t('common.all')}
        </Button>
        <Button
          onClick={() => setStatus('DRAFT')}
          type={status === 'DRAFT' ? 'primary' : 'default'}
        >
          {t('dict.status.DRAFT')}
        </Button>
        <Button
          onClick={() => setStatus('POSTED')}
          type={status === 'POSTED' ? 'primary' : 'default'}
        >
          {t('dict.status.POSTED')}
        </Button>
        {hasPermission('sys:erp:stocktake:add') ? (
          <Button type="primary" onClick={openCreate}>
            {t('scm.stocktake.createBtn')}
          </Button>
        ) : null}
      </Space>
      <Table<StocktakeView> rowKey="id" loading={loading} columns={columns} dataSource={data} />
      <Modal
        open={createOpen}
        title={t('scm.stocktake.createTitle')}
        width={880}
        onOk={handleCreate}
        onCancel={() => setCreateOpen(false)}
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Space size="large" wrap>
            <Form.Item
              name="warehouseId"
              label={t('scm.stocktake.warehouseLabel')}
              rules={[{ required: true, message: t('scm.common.warehouseRequired') }]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                style={{ width: 220 }}
                onChange={handleWarehouseChange}
                options={warehouses.map((item) => ({
                  value: item.id,
                  label: `${item.code} ${item.name}`,
                }))}
              />
            </Form.Item>
            <Form.Item
              name="stocktakeDate"
              label={t('scm.stocktake.stocktakeDate')}
              rules={[{ required: true }]}
            >
              <DatePicker />
            </Form.Item>
          </Space>
          <Form.Item label={t('scm.stocktake.detailLabel')}>
            <Table<CountedRow>
              rowKey="itemCode"
              size="small"
              loading={rowsLoading}
              columns={countedColumns}
              dataSource={rows}
              pagination={false}
              locale={{ emptyText: t('scm.stocktake.emptyText') }}
            />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={detail !== null}
        title={
          detail
            ? t('scm.stocktake.docTitle', { no: detail.docNo })
            : t('scm.stocktake.detailTitle')
        }
        footer={null}
        width={980}
        onCancel={() => setDetail(null)}
        destroyOnHidden
      >
        {detail ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Space size="large" wrap>
              <span>
                {t('scm.stocktake.warehouseLine', { value: String(detail.warehouseName) })}
              </span>
              <span>{t('scm.common.dateLine', { value: detail.stocktakeDate })}</span>
              <span>{t('scm.common.statusLine', { value: scmStatusLabel(detail.status, t) })}</span>
              <span>{t('scm.stocktake.gainLine', { value: money(detail.gainAmount) })}</span>
              <span>{t('scm.stocktake.lossLine', { value: money(detail.lossAmount) })}</span>
            </Space>
            <Table<StocktakeLineView>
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
