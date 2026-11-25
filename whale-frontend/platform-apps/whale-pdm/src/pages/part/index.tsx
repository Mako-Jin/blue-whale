// 零件库：左侧物料分类树 + 右侧零件主档表格
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  Col,
  Descriptions,
  Form,
  Input,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Tree,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import type { DataNode } from 'antd/es/tree';
import {
  deleteCategory,
  deletePart,
  getCategoryTree,
  listParts,
  listWhereUsed,
  saveCategory,
  type BomStatus,
  type PartCategory,
  type PartType,
  type PdmPart,
  type PartWhereUsed,
  type SourceType,
} from '../../api/part';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';
import PartForm from './PartForm';
import ErpStockModal from './ErpStockModal';

/** 零件类型 → 词条键（模块级只存键，渲染期现翻） */
const PART_TYPE_LABEL_KEYS: Record<PartType, MessageKey> = {
  PRODUCT: 'part.typeProduct',
  ASSEMBLY: 'part.typeAssembly',
  PART: 'part.typePart',
  RAW_MATERIAL: 'part.typeRawMaterial',
};

/** 来源类型 → 颜色 + 词条键 */
const SOURCE_LABEL_KEYS: Record<SourceType, { labelKey: MessageKey; color: string }> = {
  STANDARD: { labelKey: 'part.sourceStandard', color: 'blue' },
  COMMON: { labelKey: 'part.sourceCommon', color: 'green' },
  UNIQUE: { labelKey: 'part.sourceUnique', color: 'default' },
};

/** BOM 状态颜色 */
const BOM_STATUS_COLOR: Record<BomStatus, string> = {
  DRAFT: 'default',
  RELEASED: 'green',
  OBSOLETE: 'red',
};

interface Filters {
  code?: string;
  name?: string;
  partType?: PartType;
  sourceType?: SourceType;
  status?: 'ENABLED' | 'DISABLED';
}

/**
 * 将分类树转为 antd Tree 数据。
 *
 * @param nodes 分类树
 * @returns Tree 节点
 */
function toTreeData(nodes: PartCategory[]): DataNode[] {
  return nodes.map((node) => ({
    key: node.id,
    title: `${node.name} (${node.code})`,
    children: toTreeData(node.children ?? []),
  }));
}

/**
 * 在分类树中按 ID 查找节点。
 *
 * @param nodes 分类树
 * @param id 分类ID
 * @returns 分类节点或 null
 */
function findCategory(nodes: PartCategory[], id: string): PartCategory | null {
  for (const node of nodes) {
    if (node.id === id) {
      return node;
    }
    const found = findCategory(node.children ?? [], id);
    if (found) {
      return found;
    }
  }
  return null;
}

export default function PartLibrary() {
  const { t } = useI18n();
  const partTypeOptions = (Object.keys(PART_TYPE_LABEL_KEYS) as PartType[]).map((value) => ({
    value,
    label: t(PART_TYPE_LABEL_KEYS[value]),
  }));
  const sourceTypeOptions = (Object.keys(SOURCE_LABEL_KEYS) as SourceType[]).map((value) => ({
    value,
    label: t(SOURCE_LABEL_KEYS[value].labelKey),
  }));
  const statusOptions = (['ENABLED', 'DISABLED'] as const).map((value) => ({
    value,
    label: t(value === 'ENABLED' ? 'part.statusEnabled' : 'part.statusDisabled'),
  }));
  const [filters, setFilters] = useState<Filters>({});
  const [categoryCode, setCategoryCode] = useState<string>();
  const [rows, setRows] = useState<PdmPart[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(20);
  const [loading, setLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const [categories, setCategories] = useState<PartCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<PartCategory | null>(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<PartCategory | null>(null);
  const [categoryParentId, setCategoryParentId] = useState<string>('0');
  const [categoryForm] = Form.useForm<{
    code: string;
    name: string;
    sortNo?: number;
    remark?: string;
  }>();

  const [formOpen, setFormOpen] = useState(false);
  const [editingPart, setEditingPart] = useState<PdmPart | null>(null);
  const [whereUsedOpen, setWhereUsedOpen] = useState(false);
  const [whereUsedRows, setWhereUsedRows] = useState<PartWhereUsed[]>([]);
  const [whereUsedPart, setWhereUsedPart] = useState<PdmPart | null>(null);
  const [erpStockPart, setErpStockPart] = useState<PdmPart | null>(null);

  const canAdd = hasPermission('sys:pdm:part:add');
  const canEdit = hasPermission('sys:pdm:part:edit');
  const canDelete = hasPermission('sys:pdm:part:delete');
  const canManageCategory = hasPermission('sys:pdm:part:category:manage');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await listParts({ current, size, categoryCode, ...filters });
      setRows(page.records);
      setTotal(Number(page.total));
    } finally {
      setLoading(false);
    }
  }, [current, size, categoryCode, filters]);

  const loadCategories = useCallback(async () => {
    try {
      setCategories(await getCategoryTree());
    } catch {
      setCategories([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories, refreshKey]);

  const treeData = useMemo(() => toTreeData(categories), [categories]);

  const columns: TableProps<PdmPart>['columns'] = [
    { title: t('part.code'), dataIndex: 'code', key: 'code', width: 140 },
    { title: t('common.name'), dataIndex: 'name', key: 'name' },
    {
      title: t('part.type'),
      dataIndex: 'partType',
      key: 'partType',
      width: 100,
      render: (value: PartType) => {
        const key = PART_TYPE_LABEL_KEYS[value];
        return <Tag color="geekblue">{key ? t(key) : value}</Tag>;
      },
    },
    {
      title: t('part.source'),
      dataIndex: 'sourceType',
      key: 'sourceType',
      width: 100,
      render: (value: SourceType) => {
        const config = SOURCE_LABEL_KEYS[value];
        return config ? <Tag color={config.color}>{t(config.labelKey)}</Tag> : value;
      },
    },
    { title: t('part.material'), dataIndex: 'material', key: 'material', width: 100 },
    { title: t('part.spec'), dataIndex: 'spec', key: 'spec', width: 120 },
    { title: t('part.uom'), dataIndex: 'uom', key: 'uom', width: 80 },
    {
      title: t('part.status'),
      dataIndex: 'status',
      key: 'status',
      width: 80,
      render: (value: PdmPart['status']) => (
        <Tag color={value === 'ENABLED' ? 'green' : 'default'}>
          {t(value === 'ENABLED' ? 'part.statusEnabled' : 'part.statusDisabled')}
        </Tag>
      ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 300,
      render: (_, record) => (
        <Space size={0}>
          {canEdit ? (
            <Button
              type="link"
              onClick={() => {
                setEditingPart(record);
                setFormOpen(true);
              }}
            >
              {t('common.edit')}
            </Button>
          ) : null}
          <Button
            type="link"
            onClick={() => {
              setWhereUsedPart(record);
              void listWhereUsed(record.id).then((list) => {
                setWhereUsedRows(list);
                setWhereUsedOpen(true);
              });
            }}
          >
            {t('part.whereUsed')}
          </Button>
          <Button type="link" onClick={() => setErpStockPart(record)}>
            {t('part.erpStock')}
          </Button>
          {canDelete ? (
            <Popconfirm
              title={t('part.deleteConfirm')}
              onConfirm={async () => {
                await deletePart(record.id);
                message.success(t('part.deleted'));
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

  const submitCategory = async () => {
    const values = await categoryForm.validateFields();
    await saveCategory(
      { ...values, parentId: editingCategory?.parentId ?? categoryParentId },
      editingCategory?.id,
    );
    message.success(t('part.saved'));
    setCategoryModalOpen(false);
    setRefreshKey((key) => key + 1);
  };

  return (
    <Row gutter={16}>
      <Col flex="280px">
        <Card
          size="small"
          title={t('part.categoryTree')}
          extra={
            canManageCategory ? (
              <Space size={4}>
                <Button
                  size="small"
                  onClick={() => {
                    setEditingCategory(null);
                    setCategoryParentId('0');
                    categoryForm.resetFields();
                    setCategoryModalOpen(true);
                  }}
                >
                  {t('part.addRootCategory')}
                </Button>
              </Space>
            ) : null
          }
        >
          <Tree
            treeData={treeData}
            defaultExpandAll
            selectedKeys={selectedCategory ? [selectedCategory.id] : []}
            onSelect={(keys) => {
              const selectedId = keys[0] ? String(keys[0]) : null;
              const selected = selectedId ? findCategory(categories, selectedId) : null;
              setSelectedCategory(selected);
              setCurrent(1);
              setCategoryCode(selected?.code);
            }}
          />
          {canManageCategory && selectedCategory ? (
            <Space style={{ marginTop: 8 }}>
              <Button
                size="small"
                onClick={() => {
                  setEditingCategory(selectedCategory);
                  setCategoryParentId(selectedCategory.parentId);
                  categoryForm.setFieldsValue({
                    code: selectedCategory.code,
                    name: selectedCategory.name,
                    sortNo: selectedCategory.sortNo,
                    remark: selectedCategory.remark,
                  });
                  setCategoryModalOpen(true);
                }}
              >
                {t('part.editCategory')}
              </Button>
              <Popconfirm
                title={t('part.deleteCategoryConfirm')}
                onConfirm={async () => {
                  await deleteCategory(selectedCategory.id);
                  message.success(t('part.deleted'));
                  setSelectedCategory(null);
                  setCategoryCode(undefined);
                  setRefreshKey((key) => key + 1);
                }}
              >
                <Button size="small" danger>
                  {t('part.deleteCategory')}
                </Button>
              </Popconfirm>
            </Space>
          ) : null}
          {canManageCategory && categories.length > 0 ? (
            <Space style={{ marginTop: 12 }} wrap>
              {categories.map((root) => (
                <Button
                  key={root.id}
                  size="small"
                  onClick={() => {
                    setEditingCategory(null);
                    setCategoryParentId(root.id);
                    categoryForm.resetFields();
                    setCategoryModalOpen(true);
                  }}
                >
                  + {root.name}
                </Button>
              ))}
            </Space>
          ) : null}
          {categoryCode ? (
            <Button size="small" type="link" onClick={() => setCategoryCode(undefined)}>
              {t('part.clearCategoryFilter')}
            </Button>
          ) : null}
        </Card>
      </Col>
      <Col flex="auto">
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <Space wrap>
            <Input
              allowClear
              placeholder={t('part.code')}
              style={{ width: 160 }}
              onChange={(event) => setFilters((prev) => ({ ...prev, code: event.target.value }))}
            />
            <Input
              allowClear
              placeholder={t('part.name')}
              style={{ width: 160 }}
              onChange={(event) => setFilters((prev) => ({ ...prev, name: event.target.value }))}
            />
            <Select
              allowClear
              placeholder={t('part.type')}
              style={{ width: 120 }}
              options={partTypeOptions}
              onChange={(value) => setFilters((prev) => ({ ...prev, partType: value as PartType }))}
            />
            <Select
              allowClear
              placeholder={t('part.source')}
              style={{ width: 120 }}
              options={sourceTypeOptions}
              onChange={(value) =>
                setFilters((prev) => ({ ...prev, sourceType: value as SourceType }))
              }
            />
            <Select
              allowClear
              placeholder={t('part.status')}
              style={{ width: 100 }}
              options={statusOptions}
              onChange={(value) => setFilters((prev) => ({ ...prev, status: value }))}
            />
            <Button type="primary" onClick={() => setCurrent(1)}>
              {t('common.search')}
            </Button>
            {canAdd ? (
              <Button
                type="primary"
                onClick={() => {
                  setEditingPart(null);
                  setFormOpen(true);
                }}
              >
                {t('part.addPart')}
              </Button>
            ) : null}
          </Space>
          <Table<PdmPart>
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
        </Space>
      </Col>

      <PartForm
        open={formOpen}
        initial={editingPart}
        onCancel={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          setRefreshKey((key) => key + 1);
        }}
      />

      <Modal
        open={whereUsedOpen}
        title={
          whereUsedPart ? t('part.whereUsedOf', { code: whereUsedPart.code }) : t('part.whereUsed')
        }
        footer={null}
        onCancel={() => setWhereUsedOpen(false)}
        width={720}
      >
        <Table<PartWhereUsed>
          rowKey={(record) => `${record.bomId}-${record.parentPartNo ?? ''}`}
          dataSource={whereUsedRows}
          pagination={false}
          columns={[
            { title: t('part.bomNo'), dataIndex: 'bomNo' },
            { title: t('part.version'), dataIndex: 'versionNo', width: 90 },
            { title: t('part.view'), dataIndex: 'view', width: 90 },
            { title: t('part.productCode'), dataIndex: 'productCode' },
            { title: t('part.parentPart'), dataIndex: 'parentPartNo' },
            {
              title: t('part.status'),
              dataIndex: 'status',
              width: 100,
              render: (value: BomStatus) => <Tag color={BOM_STATUS_COLOR[value]}>{value}</Tag>,
            },
          ]}
        />
      </Modal>

      <ErpStockModal part={erpStockPart} onClose={() => setErpStockPart(null)} />

      <Modal
        open={categoryModalOpen}
        title={editingCategory ? t('part.categoryEditTitle') : t('part.categoryTitle')}
        onOk={submitCategory}
        onCancel={() => setCategoryModalOpen(false)}
        destroyOnClose
      >
        <Form form={categoryForm} layout="vertical">
          <Form.Item
            name="code"
            label={t('part.categoryCode')}
            rules={[{ required: true, message: t('part.categoryCodeRequired') }]}
          >
            <Input placeholder={t('part.categoryCodePlaceholder')} />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('part.categoryName')}
            rules={[{ required: true, message: t('part.categoryNameRequired') }]}
          >
            <Input placeholder={t('part.categoryNamePlaceholder')} />
          </Form.Item>
          <Form.Item name="sortNo" label={t('part.sortNo')}>
            <Input type="number" placeholder={t('part.sortNoPlaceholder')} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} placeholder={t('part.optional')} />
          </Form.Item>
        </Form>
        <Descriptions size="small" column={1}>
          <Descriptions.Item label={t('part.parentCategory')}>
            {categoryParentId === '0' ? t('part.rootCategory') : categoryParentId}
          </Descriptions.Item>
        </Descriptions>
      </Modal>
    </Row>
  );
}
