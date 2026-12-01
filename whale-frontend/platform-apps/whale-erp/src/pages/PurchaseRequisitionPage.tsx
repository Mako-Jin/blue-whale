// ERP 采购申请页：列表、新建（多分录）、审核、转采购订单与取消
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
  approvePurchaseRequisition,
  cancelPurchaseRequisition,
  convertPurchaseRequisition,
  createPurchaseRequisition,
  getPurchaseRequisition,
  pagePurchaseRequisitions,
  type PurchaseRequisitionView,
  type RequisitionLineView,
} from '../api/scm';
import { listErpItems, listErpSuppliers, type ErpItem, type ErpSupplier } from '../api/erp';
import { pageWarehouses, type ErpWarehouse } from '../api/masterdata';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';
import { hasPermission } from '../utils/permission';
import { SCM_STATUS_LABEL, money, quantity, scmStatusColor } from '../utils/scm';

/** 采购申请状态文案键（补充转单状态；渲染期 t() 现翻，不冻中文） */
const REQUISITION_STATUS_LABEL: Record<string, MessageKey> = {
  ...SCM_STATUS_LABEL,
  CONVERTED: 'scm.common.converted',
};

/** 采购申请分录表单值 */
interface RequisitionLineFormValues {
  itemCode: string;
  quantity?: number;
  unitPrice?: number;
  uom?: string;
}

/** 采购申请表单值 */
interface RequisitionFormValues {
  supplierId: number;
  docDate: Dayjs;
  requiredDate?: Dayjs;
  warehouseId: number;
  currency?: string;
  remark?: string;
  lines: RequisitionLineFormValues[];
}

/** 采购申请页 */
export default function PurchaseRequisitionPage() {
  const { t } = useI18n();
  const [data, setData] = useState<PurchaseRequisitionView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<PurchaseRequisitionView | null>(null);
  const [suppliers, setSuppliers] = useState<ErpSupplier[]>([]);
  const [warehouses, setWarehouses] = useState<ErpWarehouse[]>([]);
  const [items, setItems] = useState<ErpItem[]>([]);
  const [form] = Form.useForm<RequisitionFormValues>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pagePurchaseRequisitions({ size: 50, keyword, status });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, status]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const openCreate = async () => {
    const [supplierList, warehousePage, itemList] = await Promise.all([
      listErpSuppliers(),
      pageWarehouses({ size: 100 }),
      listErpItems(),
    ]);
    setSuppliers(supplierList);
    setWarehouses(warehousePage.records);
    setItems(itemList);
    form.resetFields();
    form.setFieldsValue({
      docDate: dayjs(),
      requiredDate: dayjs().add(7, 'day'),
      currency: 'CNY',
      lines: [{ itemCode: '', quantity: 1, unitPrice: undefined }],
    });
    setCreateOpen(true);
  };

  const handleCreate = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await createPurchaseRequisition({
      supplierId: values.supplierId,
      docDate: values.docDate.format('YYYY-MM-DD'),
      requiredDate: values.requiredDate?.format('YYYY-MM-DD'),
      warehouseId: values.warehouseId,
      currency: values.currency,
      remark: values.remark,
      lines: values.lines.map((line) => ({
        itemCode: line.itemCode,
        quantity: Number(line.quantity ?? 0),
        unitPrice: Number(line.unitPrice ?? 0),
        uom: line.uom,
      })),
    });
    message.success(t('scm.pr.created'));
    setCreateOpen(false);
    setVersion((value) => value + 1);
  };

  const handleApprove = async (id: number) => {
    await approvePurchaseRequisition(id);
    message.success(t('scm.pr.approved'));
    setVersion((value) => value + 1);
  };

  const handleConvert = async (id: number) => {
    await convertPurchaseRequisition(id);
    message.success(t('scm.pr.convertDone'));
    setVersion((value) => value + 1);
  };

  const handleCancel = async (id: number) => {
    await cancelPurchaseRequisition(id);
    message.success(t('scm.pr.cancelled'));
    setVersion((value) => value + 1);
  };

  const handleDetail = async (id: number) => {
    setDetail(await getPurchaseRequisition(id));
  };

  /** 可取消状态：未转单、未取消 */
  const cancellable = (record: PurchaseRequisitionView): boolean =>
    !['CONVERTED', 'CANCELLED'].includes(record.status);

  const columns: TableProps<PurchaseRequisitionView>['columns'] = [
    { title: t('scm.pr.docNo'), dataIndex: 'docNo', key: 'docNo', width: 170 },
    { title: t('scm.common.supplier'), dataIndex: 'supplierName', key: 'supplierName' },
    { title: t('scm.pr.docDate'), dataIndex: 'docDate', key: 'docDate', width: 110 },
    { title: t('scm.pr.requiredDate'), dataIndex: 'requiredDate', key: 'requiredDate', width: 110 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (value) => {
        const label = REQUISITION_STATUS_LABEL[String(value)];
        return <Tag color={scmStatusColor(String(value))}>{label ? t(label) : String(value)}</Tag>;
      },
    },
    {
      title: t('scm.pr.totalAmount'),
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      width: 120,
      render: money,
    },
    {
      title: t('scm.common.convertedOrderNo'),
      dataIndex: 'convertedOrderNo',
      key: 'convertedOrderNo',
      width: 170,
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 220,
      render: (_, record) => (
        <Space size="small">
          <Button type="link" size="small" onClick={() => handleDetail(record.id)}>
            {t('common.view')}
          </Button>
          {record.status === 'DRAFT' && hasPermission('sys:erp:purchase-requisition:approve') ? (
            <Popconfirm
              title={t('scm.pr.approveConfirm')}
              onConfirm={() => handleApprove(record.id)}
            >
              <Button type="link" size="small">
                {t('scm.common.approve')}
              </Button>
            </Popconfirm>
          ) : null}
          {record.status === 'APPROVED' && hasPermission('sys:erp:purchase-requisition:convert') ? (
            <Popconfirm
              title={t('scm.pr.convertConfirm')}
              onConfirm={() => handleConvert(record.id)}
            >
              <Button type="link" size="small">
                {t('scm.common.convert')}
              </Button>
            </Popconfirm>
          ) : null}
          {cancellable(record) && hasPermission('sys:erp:purchase-requisition:cancel') ? (
            <Popconfirm title={t('scm.pr.cancelConfirm')} onConfirm={() => handleCancel(record.id)}>
              <Button type="link" size="small" danger>
                {t('common.cancel')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  const lineColumns: TableProps<RequisitionLineView>['columns'] = [
    { title: t('scm.common.line'), dataIndex: 'lineNo', key: 'lineNo', width: 60 },
    { title: t('scm.common.itemCode'), dataIndex: 'itemCode', key: 'itemCode', width: 130 },
    { title: t('scm.common.itemName'), dataIndex: 'itemName', key: 'itemName' },
    { title: t('scm.common.uom'), dataIndex: 'uom', key: 'uom', width: 90 },
    {
      title: t('scm.common.quantity'),
      dataIndex: 'quantity',
      key: 'quantity',
      width: 100,
      render: quantity,
    },
    {
      title: t('scm.pr.estPrice'),
      dataIndex: 'unitPrice',
      key: 'unitPrice',
      width: 110,
      render: money,
    },
    { title: t('common.amount'), dataIndex: 'amount', key: 'amount', width: 120, render: money },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('scm.pr.searchPlaceholder')}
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
          onClick={() => setStatus('APPROVED')}
          type={status === 'APPROVED' ? 'primary' : 'default'}
        >
          {t('dict.status.APPROVED')}
        </Button>
        <Button
          onClick={() => setStatus('CONVERTED')}
          type={status === 'CONVERTED' ? 'primary' : 'default'}
        >
          {t('scm.common.converted')}
        </Button>
        {hasPermission('sys:erp:purchase-requisition:create') ? (
          <Button type="primary" onClick={openCreate}>
            {t('scm.pr.createBtn')}
          </Button>
        ) : null}
      </Space>
      <Table<PurchaseRequisitionView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
      />
      <Modal
        open={createOpen}
        title={t('scm.pr.createTitle')}
        width={960}
        onOk={handleCreate}
        onCancel={() => setCreateOpen(false)}
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Space size="large" wrap>
            <Form.Item
              name="supplierId"
              label={t('scm.common.supplier')}
              rules={[{ required: true, message: t('scm.po.supplierRequired') }]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                style={{ width: 240 }}
                options={suppliers.map((item) => ({
                  value: Number(item.id),
                  label: `${item.code} ${item.name}`,
                }))}
              />
            </Form.Item>
            <Form.Item
              name="warehouseId"
              label={t('scm.po.receiveWarehouse')}
              rules={[{ required: true, message: t('scm.common.warehouseRequired') }]}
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
            <Form.Item name="docDate" label={t('scm.pr.docDate')} rules={[{ required: true }]}>
              <DatePicker />
            </Form.Item>
            <Form.Item name="requiredDate" label={t('scm.pr.requiredDate')}>
              <DatePicker />
            </Form.Item>
            <Form.Item name="currency" label={t('scm.common.currency')}>
              <Input style={{ width: 100 }} maxLength={8} />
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
                        style={{ width: 240 }}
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
                    <Form.Item
                      name={[field.name, 'unitPrice']}
                      rules={[{ required: true, message: t('scm.pr.estPrice') }]}
                    >
                      <InputNumber
                        placeholder={t('scm.pr.estPrice')}
                        min={0.01}
                        precision={2}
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
        title={detail ? t('scm.pr.docTitle', { no: detail.docNo }) : t('scm.pr.detailTitle')}
        footer={null}
        width={960}
        onCancel={() => setDetail(null)}
        destroyOnHidden
      >
        {detail ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Space size="large" wrap>
              <span>
                {t('scm.common.supplierLine', {
                  value: String(detail.supplierName ?? detail.supplierId),
                })}
              </span>
              <span>{t('scm.pr.docDateLine', { value: detail.docDate })}</span>
              <span>{t('scm.pr.requiredDateLine', { value: detail.requiredDate ?? '-' })}</span>
              <span>
                {(() => {
                  const label = REQUISITION_STATUS_LABEL[detail.status];
                  return t('scm.common.statusLine', { value: label ? t(label) : detail.status });
                })()}
              </span>
              <span>{t('scm.pr.amountLine', { value: money(detail.totalAmount) })}</span>
              <span>{t('scm.pr.convertedNoLine', { value: detail.convertedOrderNo ?? '-' })}</span>
            </Space>
            <Table<RequisitionLineView>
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
