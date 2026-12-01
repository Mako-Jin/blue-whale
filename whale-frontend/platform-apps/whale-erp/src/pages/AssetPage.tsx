// ERP 固定资产页：资产卡片、折旧计提与处置
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Checkbox,
  DatePicker,
  Descriptions,
  Drawer,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import {
  createFixedAsset,
  disposeFixedAsset,
  listAssetDepreciations,
  pageFixedAssets,
  runAssetDepreciation,
  updateFixedAsset,
  type AssetDepreciationRecord,
  type FixedAsset,
  type FixedAssetInput,
} from '../api/finance';
import { hasPermission } from '../utils/permission';
import { useI18n } from '../i18n';

/** 资产表单值 */
interface AssetFormValues {
  assetNo: string;
  name: string;
  category?: string;
  department?: string;
  location?: string;
  acquisitionDate: Dayjs;
  originalCost: number;
  salvageRate?: number;
  usefulLifeMonths: number;
  fundingAccount?: string;
  remark?: string;
  postVoucher?: boolean;
}

/** 折旧计提表单值 */
interface DepreciateFormValues {
  periodCode: string;
  voucherDate?: Dayjs;
}

/** 处置表单值 */
interface DisposeFormValues {
  disposedDate: Dayjs;
  disposalAmount?: number;
  offsetAccount?: string;
}

/** 当前期间 yyyyMM */
function currentPeriod(): string {
  return dayjs().format('YYYYMM');
}

/** 固定资产页 */
export default function AssetPage() {
  const { t } = useI18n();
  const [data, setData] = useState<FixedAsset[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [refreshKey, setRefreshKey] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<FixedAsset | null>(null);
  const [depreciateOpen, setDepreciateOpen] = useState(false);
  const [disposing, setDisposing] = useState<FixedAsset | null>(null);
  const [recordsAsset, setRecordsAsset] = useState<FixedAsset | null>(null);
  const [records, setRecords] = useState<AssetDepreciationRecord[]>([]);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [assetForm] = Form.useForm<AssetFormValues>();
  const [depreciateForm] = Form.useForm<DepreciateFormValues>();
  const [disposeForm] = Form.useForm<DisposeFormValues>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageFixedAssets({ keyword, status, pageSize: 100 });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, status]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const openCreate = () => {
    setEditing(null);
    assetForm.resetFields();
    assetForm.setFieldsValue({
      acquisitionDate: dayjs(),
      salvageRate: 0,
      usefulLifeMonths: 60,
      postVoucher: true,
    });
    setFormOpen(true);
  };

  const openEdit = (asset: FixedAsset) => {
    setEditing(asset);
    assetForm.setFieldsValue({
      assetNo: asset.assetNo,
      name: asset.name,
      category: asset.category,
      department: asset.department,
      location: asset.location,
      acquisitionDate: dayjs(asset.acquisitionDate),
      originalCost: asset.originalCost,
      salvageRate: asset.salvageRate,
      usefulLifeMonths: asset.usefulLifeMonths,
      fundingAccount: asset.fundingAccount,
      remark: asset.remark,
      postVoucher: true,
    });
    setFormOpen(true);
  };

  const handleSave = async () => {
    const values = await assetForm.validateFields().catch(() => null);
    if (!values) return;
    if (editing) {
      await updateFixedAsset(editing.id, {
        name: values.name,
        category: values.category,
        department: values.department,
        location: values.location,
        remark: values.remark,
      });
      message.success(t('fin.asset.updated'));
    } else {
      const input: FixedAssetInput = {
        assetNo: values.assetNo,
        name: values.name,
        category: values.category,
        department: values.department,
        location: values.location,
        acquisitionDate: values.acquisitionDate.format('YYYY-MM-DD'),
        originalCost: Number(values.originalCost),
        salvageRate: Number(values.salvageRate ?? 0),
        usefulLifeMonths: Number(values.usefulLifeMonths),
        fundingAccount: values.fundingAccount,
        remark: values.remark,
        postVoucher: values.postVoucher,
      };
      await createFixedAsset(input);
      message.success(t('fin.asset.created'));
    }
    setFormOpen(false);
    setRefreshKey((value) => value + 1);
  };

  const handleDepreciate = async () => {
    const values = await depreciateForm.validateFields().catch(() => null);
    if (!values) return;
    const result = await runAssetDepreciation({
      periodCode: values.periodCode,
      voucherDate: values.voucherDate?.format('YYYY-MM-DD'),
    });
    message.success(
      t('fin.asset.depreciated', {
        count: String(result.assetCount),
        amount: String(result.totalAmount),
      }),
    );
    setDepreciateOpen(false);
    setRefreshKey((value) => value + 1);
  };

  const handleDispose = async () => {
    if (!disposing) return;
    const values = await disposeForm.validateFields().catch(() => null);
    if (!values) return;
    await disposeFixedAsset(disposing.id, {
      disposedDate: values.disposedDate.format('YYYY-MM-DD'),
      disposalAmount: values.disposalAmount == null ? undefined : Number(values.disposalAmount),
      offsetAccount: values.offsetAccount,
      voucherDate: values.disposedDate.format('YYYY-MM-DD'),
    });
    message.success(t('fin.asset.disposed'));
    setDisposing(null);
    setRefreshKey((value) => value + 1);
  };

  const openRecords = async (asset: FixedAsset) => {
    setRecordsAsset(asset);
    setRecordsLoading(true);
    try {
      setRecords(await listAssetDepreciations(asset.id));
    } finally {
      setRecordsLoading(false);
    }
  };

  const columns: TableProps<FixedAsset>['columns'] = [
    { title: t('fin.asset.no'), dataIndex: 'assetNo', key: 'assetNo', width: 130 },
    { title: t('fin.asset.name'), dataIndex: 'name', key: 'name' },
    { title: t('fin.asset.category'), dataIndex: 'category', key: 'category', width: 110 },
    { title: t('fin.asset.department'), dataIndex: 'department', key: 'department', width: 110 },
    {
      title: t('fin.asset.purchaseDate'),
      dataIndex: 'acquisitionDate',
      key: 'acquisitionDate',
      width: 120,
    },
    {
      title: t('fin.asset.originalCost'),
      dataIndex: 'originalCost',
      key: 'originalCost',
      width: 130,
    },
    {
      title: t('fin.asset.accumulated'),
      dataIndex: 'accumulatedDepreciation',
      key: 'accumulatedDepreciation',
      width: 130,
    },
    { title: t('fin.asset.netValue'), dataIndex: 'netBookValue', key: 'netBookValue', width: 130 },
    {
      title: t('fin.asset.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value) => (
        <Tag color={String(value) === 'DISPOSED' ? 'red' : 'green'}>
          {String(value) === 'DISPOSED'
            ? t('fin.asset.status.DISPOSED')
            : t('fin.asset.status.IN_USE')}
        </Tag>
      ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 220,
      render: (_, record) => (
        <Space size="small">
          <Button type="link" size="small" onClick={() => void openRecords(record)}>
            {t('fin.asset.records')}
          </Button>
          {record.status === 'IN_USE' && hasPermission('sys:erp:asset:edit') ? (
            <Button type="link" size="small" onClick={() => openEdit(record)}>
              {t('common.edit')}
            </Button>
          ) : null}
          {record.status === 'IN_USE' && hasPermission('sys:erp:asset:dispose') ? (
            <Button
              type="link"
              size="small"
              danger
              onClick={() => {
                disposeForm.resetFields();
                disposeForm.setFieldsValue({ disposedDate: dayjs() });
                setDisposing(record);
              }}
            >
              {t('fin.asset.dispose')}
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];

  const recordColumns: TableProps<AssetDepreciationRecord>['columns'] = [
    { title: t('fin.asset.period'), dataIndex: 'periodCode', key: 'periodCode', width: 110 },
    { title: t('fin.asset.depreciationAmount'), dataIndex: 'amount', key: 'amount', width: 140 },
    {
      title: t('fin.asset.accumulatedAfter'),
      dataIndex: 'accumulatedAfter',
      key: 'accumulatedAfter',
    },
    { title: t('fin.asset.voucherId'), dataIndex: 'voucherId', key: 'voucherId', width: 120 },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('fin.asset.searchPlaceholder')}
          style={{ width: 240 }}
          onSearch={(value) => setKeyword(value)}
        />
        <Select
          allowClear
          placeholder={t('fin.asset.status')}
          style={{ width: 140 }}
          value={status}
          onChange={(value) => setStatus(value)}
          options={[
            { value: 'IN_USE', label: t('fin.asset.status.IN_USE') },
            { value: 'DISPOSED', label: t('fin.asset.status.DISPOSED') },
          ]}
        />
        {hasPermission('sys:erp:asset:add') ? (
          <Button type="primary" onClick={openCreate}>
            {t('fin.asset.create')}
          </Button>
        ) : null}
        {hasPermission('sys:erp:asset:depreciate') ? (
          <Button
            onClick={() => {
              depreciateForm.resetFields();
              depreciateForm.setFieldsValue({ periodCode: currentPeriod() });
              setDepreciateOpen(true);
            }}
          >
            {t('fin.asset.depreciate')}
          </Button>
        ) : null}
      </Space>
      <Table<FixedAsset> rowKey="id" loading={loading} columns={columns} dataSource={data} />

      <Modal
        open={formOpen}
        title={editing ? t('fin.asset.editTitle') : t('fin.asset.createTitle')}
        onOk={handleSave}
        onCancel={() => setFormOpen(false)}
        destroyOnHidden
        width={640}
      >
        <Form form={assetForm} layout="vertical">
          <Space size="large" wrap>
            <Form.Item
              name="assetNo"
              label={t('fin.asset.no')}
              rules={[{ required: true, message: t('fin.asset.noRequired') }]}
            >
              <Input disabled={Boolean(editing)} style={{ width: 200 }} />
            </Form.Item>
            <Form.Item
              name="name"
              label={t('fin.asset.name')}
              rules={[{ required: true, message: t('fin.asset.nameRequired') }]}
            >
              <Input style={{ width: 240 }} />
            </Form.Item>
          </Space>
          <Space size="large" wrap>
            <Form.Item name="category" label={t('fin.asset.category')}>
              <Input style={{ width: 160 }} />
            </Form.Item>
            <Form.Item name="department" label={t('fin.asset.department')}>
              <Input style={{ width: 160 }} />
            </Form.Item>
            <Form.Item name="location" label={t('fin.asset.location')}>
              <Input style={{ width: 200 }} />
            </Form.Item>
          </Space>
          <Space size="large" wrap>
            <Form.Item
              name="acquisitionDate"
              label={t('fin.asset.purchaseDate')}
              rules={[{ required: true, message: t('fin.asset.purchaseDateRequired') }]}
            >
              <DatePicker disabled={Boolean(editing)} />
            </Form.Item>
            <Form.Item
              name="originalCost"
              label={t('fin.asset.originalCost')}
              rules={[{ required: true, message: t('fin.asset.originalCostRequired') }]}
            >
              <InputNumber
                min={0.01}
                precision={2}
                disabled={Boolean(editing)}
                style={{ width: 160 }}
              />
            </Form.Item>
          </Space>
          <Space size="large" wrap>
            <Form.Item name="salvageRate" label={t('fin.asset.salvageRate')}>
              <InputNumber
                min={0}
                max={0.9999}
                step={0.01}
                precision={4}
                disabled={Boolean(editing)}
              />
            </Form.Item>
            <Form.Item
              name="usefulLifeMonths"
              label={t('fin.asset.usefulLife')}
              rules={[{ required: true, message: t('fin.asset.usefulLifeRequired') }]}
            >
              <InputNumber
                min={1}
                precision={0}
                disabled={Boolean(editing)}
                style={{ width: 140 }}
              />
            </Form.Item>
            <Form.Item name="fundingAccount" label={t('fin.asset.fundingAccount')}>
              <Input placeholder="1002" disabled={Boolean(editing)} style={{ width: 120 }} />
            </Form.Item>
          </Space>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
          {editing ? null : (
            <Form.Item name="postVoucher" valuePropName="checked">
              <Checkbox>{t('fin.asset.postVoucher')}</Checkbox>
            </Form.Item>
          )}
        </Form>
      </Modal>

      <Modal
        open={depreciateOpen}
        title={t('fin.asset.depreciateTitle')}
        onOk={handleDepreciate}
        onCancel={() => setDepreciateOpen(false)}
        destroyOnHidden
      >
        <Form form={depreciateForm} layout="vertical">
          <Form.Item
            name="periodCode"
            label={t('fin.asset.period')}
            rules={[{ required: true, message: t('fin.asset.periodRequired') }]}
          >
            <Input placeholder="yyyyMM" maxLength={6} />
          </Form.Item>
          <Form.Item name="voucherDate" label={t('fin.asset.voucherDateOptional')}>
            <DatePicker />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={Boolean(disposing)}
        title={t('fin.asset.disposeTitle')}
        onOk={handleDispose}
        onCancel={() => setDisposing(null)}
        destroyOnHidden
      >
        <Form form={disposeForm} layout="vertical">
          <Form.Item
            name="disposedDate"
            label={t('fin.asset.disposedDate')}
            rules={[{ required: true, message: t('fin.asset.disposedDateRequired') }]}
          >
            <DatePicker />
          </Form.Item>
          <Form.Item name="disposalAmount" label={t('fin.asset.disposalAmount')}>
            <InputNumber min={0} precision={2} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="offsetAccount" label={t('fin.asset.offsetAccount')}>
            <Input placeholder="1002" maxLength={32} />
          </Form.Item>
        </Form>
      </Modal>

      <Drawer
        open={Boolean(recordsAsset)}
        width={720}
        title={recordsAsset ? t('fin.asset.recordsTitle', { no: recordsAsset.assetNo }) : ''}
        onClose={() => setRecordsAsset(null)}
        destroyOnHidden
      >
        {recordsAsset ? (
          <Space direction="vertical" size="large" style={{ width: '100%' }}>
            <Descriptions column={2} size="small" bordered>
              <Descriptions.Item label={t('fin.asset.no')}>
                {recordsAsset.assetNo}
              </Descriptions.Item>
              <Descriptions.Item label={t('fin.asset.name')}>{recordsAsset.name}</Descriptions.Item>
              <Descriptions.Item label={t('fin.asset.originalCost')}>
                {recordsAsset.originalCost}
              </Descriptions.Item>
              <Descriptions.Item label={t('fin.asset.monthly')}>
                {recordsAsset.monthlyDepreciation}
              </Descriptions.Item>
              <Descriptions.Item label={t('fin.asset.accumulated')}>
                {recordsAsset.accumulatedDepreciation}
              </Descriptions.Item>
              <Descriptions.Item label={t('fin.asset.netValue')}>
                {recordsAsset.netBookValue}
              </Descriptions.Item>
            </Descriptions>
            <Table<AssetDepreciationRecord>
              rowKey="id"
              size="small"
              loading={recordsLoading}
              columns={recordColumns}
              dataSource={records}
              pagination={false}
            />
          </Space>
        ) : null}
      </Drawer>
    </Space>
  );
}
