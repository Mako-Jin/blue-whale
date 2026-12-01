// ERP 库存调拨页：列表、新建（跨仓同成本结转）、过账与取消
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
  cancelTransfer,
  createTransfer,
  getTransfer,
  pageTransfers,
  postTransfer,
  type TransferLineView,
  type TransferView,
} from '../api/scm';
import { listErpItems, type ErpItem } from '../api/erp';
import { pageWarehouses, type ErpWarehouse } from '../api/masterdata';
import { useI18n } from '../i18n';
import { hasPermission } from '../utils/permission';
import { money, quantity, scmStatusColor, scmStatusLabel } from '../utils/scm';

/** 调拨分录表单值 */
interface TransferLineFormValues {
  itemCode: string;
  quantity?: number;
  uom?: string;
}

/** 调拨单表单值 */
interface TransferFormValues {
  transferDate: Dayjs;
  fromWarehouseId: number;
  toWarehouseId: number;
  remark?: string;
  lines: TransferLineFormValues[];
}

/** 库存调拨页 */
export default function TransferPage() {
  const { t } = useI18n();
  const [data, setData] = useState<TransferView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<TransferView | null>(null);
  const [warehouses, setWarehouses] = useState<ErpWarehouse[]>([]);
  const [items, setItems] = useState<ErpItem[]>([]);
  const [form] = Form.useForm<TransferFormValues>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageTransfers({ size: 50, keyword, status });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, status]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const openCreate = async () => {
    const [warehousePage, itemList] = await Promise.all([
      pageWarehouses({ size: 100 }),
      listErpItems(),
    ]);
    setWarehouses(warehousePage.records);
    setItems(itemList);
    form.resetFields();
    form.setFieldsValue({
      transferDate: dayjs(),
      lines: [{ itemCode: '', quantity: 1 }],
    });
    setCreateOpen(true);
  };

  const handleCreate = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await createTransfer({
      transferDate: values.transferDate.format('YYYY-MM-DD'),
      fromWarehouseId: values.fromWarehouseId,
      toWarehouseId: values.toWarehouseId,
      remark: values.remark,
      lines: values.lines.map((line) => ({
        itemCode: line.itemCode,
        quantity: Number(line.quantity ?? 0),
        uom: line.uom,
      })),
    });
    message.success(t('scm.transfer.created'));
    setCreateOpen(false);
    setVersion((value) => value + 1);
  };

  const handlePost = async (id: number) => {
    await postTransfer(id);
    message.success(t('scm.transfer.posted'));
    setVersion((value) => value + 1);
  };

  const handleCancel = async (id: number) => {
    await cancelTransfer(id);
    message.success(t('scm.transfer.cancelled'));
    setVersion((value) => value + 1);
  };

  const handleDetail = async (id: number) => {
    setDetail(await getTransfer(id));
  };

  const columns: TableProps<TransferView>['columns'] = [
    { title: t('scm.transfer.docNo'), dataIndex: 'docNo', key: 'docNo', width: 180 },
    {
      title: t('scm.transfer.transferDate'),
      dataIndex: 'transferDate',
      key: 'transferDate',
      width: 110,
    },
    {
      title: t('scm.transfer.fromWarehouse'),
      dataIndex: 'fromWarehouseName',
      key: 'fromWarehouseName',
    },
    { title: t('scm.transfer.toWarehouse'), dataIndex: 'toWarehouseName', key: 'toWarehouseName' },
    {
      title: t('scm.transfer.totalQuantity'),
      dataIndex: 'totalQuantity',
      key: 'totalQuantity',
      width: 110,
      render: quantity,
    },
    {
      title: t('scm.transfer.totalAmount'),
      dataIndex: 'totalAmount',
      key: 'totalAmount',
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
          {record.status === 'DRAFT' && hasPermission('sys:erp:transfer:post') ? (
            <Popconfirm
              title={t('scm.transfer.postConfirm')}
              onConfirm={() => handlePost(record.id)}
            >
              <Button type="link" size="small">
                {t('scm.common.post')}
              </Button>
            </Popconfirm>
          ) : null}
          {record.status === 'DRAFT' && hasPermission('sys:erp:transfer:cancel') ? (
            <Popconfirm
              title={t('scm.transfer.cancelConfirm')}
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

  const lineColumns: TableProps<TransferLineView>['columns'] = [
    { title: t('scm.common.line'), dataIndex: 'lineNo', key: 'lineNo', width: 60 },
    { title: t('scm.common.itemCode'), dataIndex: 'itemCode', key: 'itemCode', width: 140 },
    { title: t('scm.common.itemName'), dataIndex: 'itemName', key: 'itemName' },
    { title: t('scm.common.uom'), dataIndex: 'uom', key: 'uom', width: 90 },
    {
      title: t('scm.common.quantity'),
      dataIndex: 'quantity',
      key: 'quantity',
      width: 110,
      render: quantity,
    },
    {
      title: t('scm.common.unitCost'),
      dataIndex: 'unitCost',
      key: 'unitCost',
      width: 120,
      render: money,
    },
    { title: t('common.amount'), dataIndex: 'amount', key: 'amount', width: 120, render: money },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('scm.transfer.searchPlaceholder')}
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
        {hasPermission('sys:erp:transfer:add') ? (
          <Button type="primary" onClick={openCreate}>
            {t('scm.transfer.createBtn')}
          </Button>
        ) : null}
      </Space>
      <Table<TransferView> rowKey="id" loading={loading} columns={columns} dataSource={data} />
      <Modal
        open={createOpen}
        title={t('scm.transfer.createTitle')}
        width={880}
        onOk={handleCreate}
        onCancel={() => setCreateOpen(false)}
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Space size="large" wrap>
            <Form.Item
              name="fromWarehouseId"
              label={t('scm.transfer.fromWarehouse')}
              rules={[{ required: true, message: t('scm.transfer.fromWarehouseRequired') }]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                style={{ width: 200 }}
                options={warehouses.map((item) => ({
                  value: item.id,
                  label: `${item.code} ${item.name}`,
                }))}
              />
            </Form.Item>
            <Form.Item
              name="toWarehouseId"
              label={t('scm.transfer.toWarehouse')}
              rules={[{ required: true, message: t('scm.transfer.toWarehouseRequired') }]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                style={{ width: 200 }}
                options={warehouses.map((item) => ({
                  value: item.id,
                  label: `${item.code} ${item.name}`,
                }))}
              />
            </Form.Item>
            <Form.Item
              name="transferDate"
              label={t('scm.transfer.transferDate')}
              rules={[{ required: true }]}
            >
              <DatePicker />
            </Form.Item>
          </Space>
          <Form.List name="lines">
            {(fields, { add, remove }) => (
              <Space direction="vertical" size="small" style={{ width: '100%' }}>
                {fields.map((field) => (
                  <Space key={field.key} align="baseline" wrap>
                    <Form.Item
                      name={[field.name, 'itemCode']}
                      rules={[{ required: true, message: t('scm.common.itemRequired') }]}
                    >
                      <Select
                        showSearch
                        optionFilterProp="label"
                        placeholder={t('scm.common.item')}
                        style={{ width: 280 }}
                        options={items.map((item) => ({
                          value: item.code,
                          label: `${item.code} ${item.name}`,
                        }))}
                      />
                    </Form.Item>
                    <Form.Item
                      name={[field.name, 'quantity']}
                      rules={[{ required: true, message: t('scm.common.quantity') }]}
                    >
                      <InputNumber
                        placeholder={t('scm.common.quantity')}
                        min={0.0001}
                        precision={4}
                        style={{ width: 120 }}
                      />
                    </Form.Item>
                    <Form.Item name={[field.name, 'uom']}>
                      <Input
                        placeholder={t('scm.common.uom')}
                        style={{ width: 90 }}
                        maxLength={16}
                      />
                    </Form.Item>
                    <Button type="link" danger onClick={() => remove(field.name)}>
                      {t('common.delete')}
                    </Button>
                  </Space>
                ))}
                <Button type="dashed" onClick={() => add({ quantity: 1 })} block>
                  {t('scm.common.addLine')}
                </Button>
              </Space>
            )}
          </Form.List>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={detail !== null}
        title={
          detail ? t('scm.transfer.docTitle', { no: detail.docNo }) : t('scm.transfer.detailTitle')
        }
        footer={null}
        width={880}
        onCancel={() => setDetail(null)}
        destroyOnHidden
      >
        {detail ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Space size="large" wrap>
              <span>{t('scm.transfer.fromLine', { value: String(detail.fromWarehouseName) })}</span>
              <span>{t('scm.transfer.toLine', { value: String(detail.toWarehouseName) })}</span>
              <span>{t('scm.common.dateLine', { value: detail.transferDate })}</span>
              <span>{t('scm.common.statusLine', { value: scmStatusLabel(detail.status, t) })}</span>
              <span>{t('scm.transfer.qtyLine', { value: quantity(detail.totalQuantity) })}</span>
              <span>{t('scm.common.amountLine', { value: money(detail.totalAmount) })}</span>
            </Space>
            <Table<TransferLineView>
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
