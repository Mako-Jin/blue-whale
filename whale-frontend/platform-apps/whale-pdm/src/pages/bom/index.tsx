// BOM 列表：分页筛选、新建 EBOM 版本、打开结构编辑器
import { useCallback, useEffect, useState } from 'react';
import { Button, Form, Input, Modal, Popconfirm, Select, Space, Table, Tag, message } from 'antd';
import type { TableProps } from 'antd';
import {
  createBom,
  deleteBom,
  listBoms,
  listParts,
  type BomStatus,
  type BomQuery,
  type BomView,
  type PdmBom,
  type PdmPart,
} from '../../api/part';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';
import BomEditor from './BomEditor';

/** BOM 状态 → 颜色 + 词条键（模块级只存键，渲染期现翻） */
const STATUS_CONFIG: Record<BomStatus, { labelKey: MessageKey; color: string }> = {
  DRAFT: { labelKey: 'bom.statusDraft', color: 'blue' },
  RELEASED: { labelKey: 'bom.statusReleased', color: 'green' },
  OBSOLETE: { labelKey: 'bom.statusObsolete', color: 'default' },
};

/** 可作为 BOM 产品的零件类型 */
const PRODUCT_TYPES = new Set(['PRODUCT', 'ASSEMBLY']);

/** BOM 视图 → 词条键 */
const VIEW_LABEL_KEYS: Record<BomView, MessageKey> = {
  EBOM: 'bom.viewEbom',
  PBOM: 'bom.viewPbom',
  MBOM: 'bom.viewMbom',
};

interface BomFormValues {
  productId: string;
  bomNo?: string;
  remark?: string;
}

export default function BomLibrary() {
  const { t } = useI18n();
  const viewOptions = (Object.keys(VIEW_LABEL_KEYS) as BomView[]).map((value) => ({
    value,
    label: t(VIEW_LABEL_KEYS[value]),
  }));
  const statusOptions = (Object.keys(STATUS_CONFIG) as BomStatus[]).map((value) => ({
    value,
    label: t(STATUS_CONFIG[value].labelKey),
  }));
  const [filters, setFilters] = useState<BomQuery>({});
  const [rows, setRows] = useState<PdmBom[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(20);
  const [loading, setLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [form] = Form.useForm<BomFormValues>();
  const [products, setProducts] = useState<PdmPart[]>([]);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingBomId, setEditingBomId] = useState<string>('');

  const canAdd = hasPermission('sys:pdm:bom:add');
  const canDelete = hasPermission('sys:pdm:bom:delete');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await listBoms({ current, size, ...filters });
      setRows(page.records);
      setTotal(Number(page.total));
    } finally {
      setLoading(false);
    }
  }, [current, size, filters]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const openCreate = async () => {
    form.resetFields();
    setFormOpen(true);
    try {
      const page = await listParts({ current: 1, size: 200, status: 'ENABLED' });
      setProducts(page.records.filter((part) => PRODUCT_TYPES.has(part.partType)));
    } catch {
      setProducts([]);
    }
  };

  const handleCreate = async () => {
    const values = await form.validateFields();
    await createBom({ ...values, view: 'EBOM' });
    message.success(t('bom.created'));
    setFormOpen(false);
    setRefreshKey((key) => key + 1);
  };

  const columns: TableProps<PdmBom>['columns'] = [
    { title: t('bom.no'), dataIndex: 'bomNo', key: 'bomNo', width: 160 },
    { title: t('bom.productCode'), dataIndex: 'productCode', key: 'productCode', width: 140 },
    { title: t('bom.productName'), dataIndex: 'productName', key: 'productName' },
    {
      title: t('bom.view'),
      dataIndex: 'view',
      key: 'view',
      width: 100,
      render: (value: BomView) => {
        const key = VIEW_LABEL_KEYS[value];
        return key ? t(key) : value;
      },
    },
    { title: t('bom.version'), dataIndex: 'versionNo', key: 'versionNo', width: 90 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: BomStatus) => {
        const config = STATUS_CONFIG[value];
        return (
          <Tag color={config?.color ?? 'default'}>{config ? t(config.labelKey) : value}</Tag>
        );
      },
    },
    { title: t('common.updateTime'), dataIndex: 'updateTime', key: 'updateTime', width: 180 },
    {
      title: t('common.actions'),
      key: 'action',
      width: 160,
      render: (_, record) => (
        <Space size={0}>
          <Button
            type="link"
            onClick={() => {
              setEditingBomId(record.id);
              setEditorOpen(true);
            }}
          >
            {t('bom.openStructure')}
          </Button>
          {canDelete && record.status === 'DRAFT' ? (
            <Popconfirm
              title={t('bom.deleteDraftConfirm')}
              onConfirm={async () => {
                await deleteBom(record.id);
                message.success(t('bom.deleted'));
                setRefreshKey((key) => key + 1);
              }}
            >
              <Button type="link" danger>
                {t('common.delete')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input
          allowClear
          placeholder={t('bom.no')}
          style={{ width: 180 }}
          onChange={(event) => setFilters((prev) => ({ ...prev, bomNo: event.target.value }))}
        />
        <Input
          allowClear
          placeholder={t('bom.productCode')}
          style={{ width: 160 }}
          onChange={(event) => setFilters((prev) => ({ ...prev, productCode: event.target.value }))}
        />
        <Select
          allowClear
          placeholder={t('bom.view')}
          style={{ width: 130 }}
          options={viewOptions}
          onChange={(value) => setFilters((prev) => ({ ...prev, view: value as BomView }))}
        />
        <Select
          allowClear
          placeholder={t('common.status')}
          style={{ width: 120 }}
          options={statusOptions}
          onChange={(value) => setFilters((prev) => ({ ...prev, status: value as BomStatus }))}
        />
        <Button type="primary" onClick={() => setCurrent(1)}>
          {t('common.search')}
        </Button>
        {canAdd ? (
          <Button type="primary" onClick={() => void openCreate()}>
            {t('bom.newBom')}
          </Button>
        ) : null}
      </Space>

      <Table<PdmBom>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={{
          current,
          pageSize: size,
          total,
          showSizeChanger: true,
          onChange: (page, pageSize) => {
            setCurrent(page);
            setSize(pageSize);
          },
        }}
      />

      <Modal
        open={formOpen}
        title={t('bom.newBom')}
        onOk={handleCreate}
        onCancel={() => setFormOpen(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="productId"
            label={t('bom.product')}
            rules={[{ required: true, message: t('bom.productRequired') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder={t('bom.productPlaceholder')}
              options={products.map((part) => ({
                value: part.id,
                label: `${part.code} - ${part.name}`,
              }))}
            />
          </Form.Item>
          <Form.Item name="bomNo" label={t('bom.no')}>
            <Input placeholder={t('bom.noPlaceholder')} />
          </Form.Item>
          <Form.Item name="remark" label={t('bom.remark')}>
            <Input.TextArea rows={2} placeholder={t('bom.optional')} />
          </Form.Item>
        </Form>
      </Modal>

      <BomEditor
        open={editorOpen}
        bomId={editingBomId}
        onClose={() => setEditorOpen(false)}
        onChanged={() => setRefreshKey((key) => key + 1)}
      />
    </Space>
  );
}
