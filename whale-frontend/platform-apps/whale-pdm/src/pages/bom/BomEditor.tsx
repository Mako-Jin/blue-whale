// BOM 结构编辑器：树表展示、行增改删、视图派生、版本对比、发布与导出
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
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
import {
  addBomLine,
  createBomDiffTask,
  deleteBomLine,
  deriveBom,
  diffBoms,
  exportBom,
  getBom,
  getBomDiffTask,
  listBomReleases,
  listBoms,
  listParts,
  releaseBom,
  updateBomLine,
  type BomDeriveInput,
  type BomDiff,
  type BomDiffLine,
  type BomDiffTask,
  type BomLine,
  type BomRelease,
  type BomStatus,
  type BomTreeNode,
  type BomView,
  type PdmBom,
  type PdmPart,
} from '../../api/part';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';
import { tt } from '../../i18n/t';

/** BOM 状态 → 颜色 + 词条键（模块级只存键，渲染期现翻） */
const STATUS_CONFIG: Record<BomStatus, { labelKey: MessageKey; color: string }> = {
  DRAFT: { labelKey: 'bom.statusDraft', color: 'blue' },
  RELEASED: { labelKey: 'bom.statusReleased', color: 'green' },
  OBSOLETE: { labelKey: 'bom.statusObsolete', color: 'default' },
};

/** 可展开子件的父件类型 */
const ASSEMBLY_TYPES = new Set(['PRODUCT', 'ASSEMBLY']);

/** BOM 视图 → 词条键 */
const VIEW_LABEL_KEYS: Record<BomView, MessageKey> = {
  EBOM: 'bom.viewEbom',
  PBOM: 'bom.viewPbom',
  MBOM: 'bom.viewMbom',
};

/** 对比变更 → 颜色 + 词条键 */
const CHANGE_CONFIG: Record<string, { labelKey: MessageKey; color: string }> = {
  ADDED: { labelKey: 'bom.changeAdded', color: 'green' },
  REMOVED: { labelKey: 'bom.changeRemoved', color: 'red' },
  QTY_CHANGED: { labelKey: 'bom.changeQty', color: 'orange' },
  LOSS_CHANGED: { labelKey: 'bom.changeLoss', color: 'orange' },
  UOM_CHANGED: { labelKey: 'bom.changeUom', color: 'orange' },
  PART_CHANGED: { labelKey: 'bom.changePart', color: 'purple' },
};

/**
 * 翻译 BOM 视图名。
 *
 * @param value 视图码
 * @param t 翻译函数
 * @returns 已翻译视图名；未登记的取值回落原值
 */
function viewLabel(value: BomView, t: (key: MessageKey) => string): string {
  const key = VIEW_LABEL_KEYS[value];
  return key ? t(key) : value;
}

/** 异步对比轮询间隔（毫秒） */
const DIFF_POLL_INTERVAL = 2000;

/** 异步对比最大轮询次数（约 60 秒） */
const DIFF_POLL_MAX_ATTEMPTS = 30;

/**
 * 判断同步对比是否因行数超限失败。
 *
 * @param error 异常
 * @returns 是否超限
 */
function isDiffTooLarge(error: unknown): boolean {
  // 后端中英文案都带「2000」，只认数字，别再匹配中文关键词——切英文后那条分支会失效。
  const text = error instanceof Error ? error.message : String(error);
  return text.includes('2000');
}

/**
 * 轮询异步对比任务直至完成。
 *
 * @param taskId 任务ID
 * @returns 完成态任务
 */
async function waitDiffTask(taskId: string): Promise<BomDiffTask> {
  for (let attempt = 0; attempt < DIFF_POLL_MAX_ATTEMPTS; attempt++) {
    const task = await getBomDiffTask(taskId);
    if (task.status === 'SUCCESS' || task.status === 'FAILED') {
      return task;
    }
    await new Promise((resolve) => setTimeout(resolve, DIFF_POLL_INTERVAL));
  }
  throw new Error(tt('bom.diffTimeout'));
}

/** 派生表单值 */
interface DeriveFormValues {
  view: 'PBOM' | 'MBOM';
  bomNo?: string;
  remark?: string;
}

/**
 * 触发浏览器保存 Blob。
 *
 * @param blob     文件内容
 * @param filename 文件名
 */
function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

/** 树表行（children 为空时置空，避免叶子节点出现展开图标） */
interface BomRow extends Omit<BomTreeNode, 'children'> {
  children?: BomRow[];
}

/** 行表单值 */
interface LineFormValues {
  childPartId: string;
  lineNo?: number;
  qty: number;
  uom?: string;
  lossRate?: number;
  remark?: string;
}

interface BomEditorProps {
  /** 抽屉可见性 */
  open: boolean;
  /** BOM ID */
  bomId: string;
  /** 关闭回调 */
  onClose: () => void;
  /** 结构或状态变化后通知父页面刷新列表 */
  onChanged: () => void;
}

/**
 * 将 BOM 树转为树表数据。
 *
 * @param nodes BOM 树节点
 * @returns 树表行
 */
function toTableData(nodes: BomTreeNode[]): BomRow[] {
  return nodes.map((node) => ({
    ...node,
    children: node.children?.length ? toTableData(node.children) : undefined,
  }));
}

export default function BomEditor({ open, bomId, onClose, onChanged }: BomEditorProps) {
  const { t } = useI18n();
  const [bom, setBom] = useState<PdmBom | null>(null);
  const [loading, setLoading] = useState(false);

  const [parts, setParts] = useState<PdmPart[]>([]);
  const [lineModalOpen, setLineModalOpen] = useState(false);
  const [editingLine, setEditingLine] = useState<BomLine | null>(null);
  const [parentPartId, setParentPartId] = useState<string>('');
  const [parentPartNo, setParentPartNo] = useState<string>('');
  const [lineForm] = Form.useForm<LineFormValues>();

  const [releasesOpen, setReleasesOpen] = useState(false);
  const [releases, setReleases] = useState<BomRelease[]>([]);
  const [releasesLoading, setReleasesLoading] = useState(false);

  const [deriveOpen, setDeriveOpen] = useState(false);
  const [deriving, setDeriving] = useState(false);
  const [deriveForm] = Form.useForm<DeriveFormValues>();

  const [diffOpen, setDiffOpen] = useState(false);
  const [diffLoading, setDiffLoading] = useState(false);
  const [diffResult, setDiffResult] = useState<BomDiff | null>(null);
  const [diffOptions, setDiffOptions] = useState<PdmBom[]>([]);
  const [targetBomId, setTargetBomId] = useState<string>('');

  const canEdit = hasPermission('sys:pdm:bom:edit');
  const canAdd = hasPermission('sys:pdm:bom:add');
  const canRelease = hasPermission('sys:pdm:bom:release');
  const canExport = hasPermission('sys:pdm:bom:export');

  const load = useCallback(async () => {
    if (!bomId) {
      setBom(null);
      return;
    }
    setLoading(true);
    try {
      setBom(await getBom(bomId));
    } finally {
      setLoading(false);
    }
  }, [bomId]);

  useEffect(() => {
    if (!open) return;
    void load();
    void listParts({ current: 1, size: 200, status: 'ENABLED' })
      .then((page) => setParts(page.records))
      .catch(() => setParts([]));
  }, [open, load]);

  const isDraft = bom?.status === 'DRAFT';
  const tableData = useMemo(() => toTableData(bom?.tree ?? []), [bom]);

  /**
   * 查询指定父件下已存在的子件（用于排除重复选项）。
   *
   * @param parentId 父件ID
   * @returns 已用子件ID集合
   */
  const usedChildIds = useMemo(() => {
    if (!bom || !parentPartId) {
      return new Set<string>();
    }
    return new Set(
      bom.lines
        .filter((line) => line.parentPartId === parentPartId)
        .map((line) => line.childPartId),
    );
  }, [bom, parentPartId]);

  const childOptions = useMemo(
    () =>
      parts
        .filter((part) => part.id !== parentPartId && !usedChildIds.has(part.id))
        .map((part) => ({ value: part.id, label: `${part.code} - ${part.name}` })),
    [parts, parentPartId, usedChildIds],
  );

  const openAddLine = (node: BomRow) => {
    setEditingLine(null);
    setParentPartId(node.partId);
    setParentPartNo(node.partNo);
    setLineModalOpen(true);
    lineForm.resetFields();
    lineForm.setFieldsValue({ qty: 1, lossRate: 0, uom: node.uom ?? 'PCS' });
  };

  const openEditLine = (node: BomRow) => {
    const line = bom?.lines.find((item) => item.id === node.lineId);
    if (!line) {
      return;
    }
    setEditingLine(line);
    setParentPartId(line.parentPartId);
    setParentPartNo(line.parentPartNo ?? '');
    setLineModalOpen(true);
    lineForm.resetFields();
    lineForm.setFieldsValue({
      childPartId: line.childPartId,
      lineNo: line.lineNo,
      qty: line.qty,
      uom: line.uom,
      lossRate: line.lossRate,
      remark: line.remark,
    });
  };

  const submitLine = async () => {
    const values = await lineForm.validateFields();
    const payload = {
      parentPartId,
      childPartId: values.childPartId,
      lineNo: values.lineNo,
      qty: values.qty,
      uom: values.uom,
      lossRate: values.lossRate,
      remark: values.remark,
    };
    const updated = editingLine
      ? await updateBomLine(bomId, editingLine.id, payload)
      : await addBomLine(bomId, payload);
    setBom(updated);
    setLineModalOpen(false);
    message.success(editingLine ? t('bom.lineUpdated') : t('bom.lineAdded'));
    onChanged();
  };

  const handleDeleteLine = async (lineId: string) => {
    const updated = await deleteBomLine(bomId, lineId);
    setBom(updated);
    message.success(t('bom.lineDeleted'));
    onChanged();
  };

  const handleRelease = async () => {
    const result = await releaseBom(bomId);
    message.success(t('bom.released', { version: result.versionNo }));
    await load();
    onChanged();
  };

  const loadReleases = async () => {
    if (!bom) {
      return;
    }
    setReleasesLoading(true);
    try {
      setReleases(await listBomReleases(bom.bomNo));
    } finally {
      setReleasesLoading(false);
    }
  };

  const handleDerive = async () => {
    const values = await deriveForm.validateFields();
    setDeriving(true);
    try {
      const derived = await deriveBom(bomId, values as BomDeriveInput);
      setBom(derived);
      setDeriveOpen(false);
      message.success(
        t('bom.derived', {
          view: viewLabel(derived.view, t),
          version: derived.versionNo,
        }),
      );
      onChanged();
    } finally {
      setDeriving(false);
    }
  };

  const openDiff = async () => {
    setDiffOpen(true);
    setDiffResult(null);
    setTargetBomId('');
    if (!bom) {
      return;
    }
    try {
      const page = await listBoms({
        current: 1,
        size: 200,
        productCode: bom.productCode,
      });
      setDiffOptions(page.records.filter((item) => item.id !== bom.id));
    } catch {
      setDiffOptions([]);
    }
  };

  const handleDiff = async () => {
    if (!bom || !targetBomId) {
      message.warning(t('bom.selectDiffTarget'));
      return;
    }
    setDiffLoading(true);
    try {
      try {
        setDiffResult(await diffBoms(bom.id, targetBomId));
        return;
      } catch (error) {
        if (!isDiffTooLarge(error)) {
          throw error;
        }
      }
      message.info(t('bom.diffTooLarge'));
      const task = await createBomDiffTask(bom.id, targetBomId);
      const finished = await waitDiffTask(task.id);
      if (finished.status === 'SUCCESS' && finished.diff) {
        setDiffResult(finished.diff);
        message.success(t('bom.diffDone'));
        return;
      }
      message.error(finished.errorMessage || t('bom.diffFailed'));
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('bom.diffFailed'));
    } finally {
      setDiffLoading(false);
    }
  };

  const handleExport = async () => {
    const result = await exportBom(bomId);
    saveBlob(result.blob, result.filename || `${bom?.bomNo ?? 'BOM'}.xlsx`);
    message.success(t('bom.exportDone'));
  };

  const columns: TableProps<BomRow>['columns'] = [
    { title: t('bom.path'), dataIndex: 'path', key: 'path', width: 80 },
    { title: t('bom.partNo'), dataIndex: 'partNo', key: 'partNo', width: 160 },
    { title: t('bom.partName'), dataIndex: 'partName', key: 'partName' },
    { title: t('common.type'), dataIndex: 'partType', key: 'partType', width: 100 },
    { title: t('bom.lineNo'), dataIndex: 'lineNo', key: 'lineNo', width: 80 },
    { title: t('bom.qty'), dataIndex: 'qty', key: 'qty', width: 100 },
    { title: t('bom.uom'), dataIndex: 'uom', key: 'uom', width: 80 },
    {
      title: t('bom.lossRate'),
      dataIndex: 'lossRate',
      key: 'lossRate',
      width: 90,
      render: (value?: number) => (value === undefined || value === null ? '-' : `${value}%`),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 220,
      render: (_, record) => (
        <Space size={0}>
          {isDraft && canEdit && ASSEMBLY_TYPES.has(record.partType) ? (
            <Button type="link" size="small" onClick={() => openAddLine(record)}>
              {t('bom.addChild')}
            </Button>
          ) : null}
          {isDraft && canEdit && record.lineId ? (
            <Button type="link" size="small" onClick={() => openEditLine(record)}>
              {t('common.edit')}
            </Button>
          ) : null}
          {isDraft && canEdit && record.lineId ? (
            <Popconfirm
              title={t('bom.deleteLineConfirm')}
              onConfirm={() => void handleDeleteLine(record.lineId as string)}
            >
              <Button type="link" size="small" danger>
                {t('common.delete')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <Drawer
      open={open}
      title={bom ? t('bom.structureOf', { no: bom.bomNo }) : t('bom.structure')}
      width={1000}
      onClose={onClose}
      extra={
        <Space>
          {canExport ? (
            <Button onClick={() => void handleExport()}>{t('bom.exportExcel')}</Button>
          ) : null}
          <Button onClick={() => void openDiff()}>{t('bom.diff')}</Button>
          {canAdd && bom?.view === 'EBOM' ? (
            <Button
              onClick={() => {
                deriveForm.resetFields();
                setDeriveOpen(true);
              }}
            >
              {t('bom.deriveView')}
            </Button>
          ) : null}
          <Button
            onClick={() => {
              setReleasesOpen(true);
              void loadReleases();
            }}
          >
            {t('bom.releaseHistory')}
          </Button>
          {canRelease && isDraft ? (
            <Popconfirm
              title={t('bom.releaseConfirm')}
              onConfirm={() => void handleRelease()}
            >
              <Button type="primary">{t('bom.release')}</Button>
            </Popconfirm>
          ) : null}
        </Space>
      }
    >
      {bom ? (
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <Descriptions size="small" column={4} bordered>
            <Descriptions.Item label={t('bom.no')}>{bom.bomNo}</Descriptions.Item>
            <Descriptions.Item label={t('bom.product')}>{bom.productCode}</Descriptions.Item>
            <Descriptions.Item label={t('bom.version')}>{bom.versionNo}</Descriptions.Item>
            <Descriptions.Item label={t('bom.view')}>{viewLabel(bom.view, t)}</Descriptions.Item>
            <Descriptions.Item label={t('common.status')}>
              <Tag color={STATUS_CONFIG[bom.status]?.color ?? 'default'}>
                {STATUS_CONFIG[bom.status]
                  ? t(STATUS_CONFIG[bom.status].labelKey)
                  : bom.status}
              </Tag>
            </Descriptions.Item>
          </Descriptions>
          <Table<BomRow>
            rowKey="path"
            size="small"
            loading={loading}
            columns={columns}
            dataSource={tableData}
            pagination={false}
            defaultExpandAllRows
            scroll={{ x: 900 }}
          />
        </Space>
      ) : (
        <Table loading={loading} columns={columns} dataSource={[]} pagination={false} />
      )}

      <Modal
        open={lineModalOpen}
        title={
          editingLine ? t('bom.editLine') : t('bom.addChildOf', { part: parentPartNo })
        }
        onOk={submitLine}
        onCancel={() => setLineModalOpen(false)}
        destroyOnClose
      >
        <Form form={lineForm} layout="vertical">
          <Form.Item
            name="childPartId"
            label={t('bom.child')}
            rules={[{ required: true, message: t('bom.childRequired') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              disabled={Boolean(editingLine)}
              placeholder={t('bom.childPlaceholder')}
              options={childOptions}
            />
          </Form.Item>
          <Space size="middle" style={{ width: '100%' }}>
            <Form.Item
              name="qty"
              label={t('bom.qty')}
              rules={[{ required: true, message: t('bom.qtyRequired') }]}
            >
              <InputNumber min={0.000001} step={1} style={{ width: 160 }} />
            </Form.Item>
            <Form.Item name="uom" label={t('bom.uom')}>
              <Input placeholder="PCS" style={{ width: 120 }} />
            </Form.Item>
            <Form.Item name="lossRate" label={t('bom.lossRatePercent')}>
              <InputNumber min={0} max={100} step={0.1} style={{ width: 140 }} />
            </Form.Item>
            <Form.Item name="lineNo" label={t('bom.lineNo')}>
              <InputNumber min={1} style={{ width: 100 }} placeholder={t('bom.auto')} />
            </Form.Item>
          </Space>
          <Form.Item name="remark" label={t('bom.remark')}>
            <Input.TextArea rows={2} placeholder={t('bom.optional')} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={deriveOpen}
        title={t('bom.deriveTitle')}
        onOk={() => void handleDerive()}
        confirmLoading={deriving}
        onCancel={() => setDeriveOpen(false)}
        destroyOnClose
      >
        <Form form={deriveForm} layout="vertical" initialValues={{ view: 'PBOM' }}>
          <Form.Item
            name="view"
            label={t('bom.targetView')}
            rules={[{ required: true, message: t('bom.targetViewRequired') }]}
          >
            <Select
              options={[
                { value: 'PBOM', label: t('bom.viewPbomFull') },
                { value: 'MBOM', label: t('bom.viewMbomFull') },
              ]}
            />
          </Form.Item>
          <Form.Item name="bomNo" label={t('bom.no')}>
            <Input placeholder={t('bom.deriveNoPlaceholder')} />
          </Form.Item>
          <Form.Item name="remark" label={t('bom.remark')}>
            <Input.TextArea rows={2} placeholder={t('bom.optional')} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={diffOpen}
        title={t('bom.diffTitle')}
        width={900}
        footer={null}
        onCancel={() => setDiffOpen(false)}
        destroyOnClose
      >
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <Space wrap>
            <Select
              style={{ minWidth: 340 }}
              placeholder={t('bom.diffTargetPlaceholder')}
              value={targetBomId || undefined}
              onChange={setTargetBomId}
              options={diffOptions.map((item) => ({
                value: item.id,
                label: `${item.bomNo} · ${viewLabel(item.view, t)} · ${item.versionNo} · ${
                  STATUS_CONFIG[item.status]
                    ? t(STATUS_CONFIG[item.status].labelKey)
                    : item.status
                }`,
              }))}
            />
            <Button type="primary" loading={diffLoading} onClick={() => void handleDiff()}>
              {t('bom.startDiff')}
            </Button>
          </Space>
          {diffResult ? (
            <>
              <Descriptions size="small" column={4} bordered>
                <Descriptions.Item label={t('bom.baseline')}>
                  {`${diffResult.baseBomNo} · ${diffResult.baseVersionNo}`}
                </Descriptions.Item>
                <Descriptions.Item label={t('bom.target')}>
                  {`${diffResult.targetBomNo} · ${diffResult.targetVersionNo}`}
                </Descriptions.Item>
                <Descriptions.Item label={t('bom.addedRemoved')}>
                  {`${diffResult.added} / ${diffResult.removed}`}
                </Descriptions.Item>
                <Descriptions.Item label={t('bom.changed')}>
                  {diffResult.changed}
                </Descriptions.Item>
              </Descriptions>
              <Table<BomDiffLine>
                size="small"
                rowKey={(record) => `${record.path}-${record.changeType}-${record.field ?? ''}`}
                dataSource={diffResult.lines}
                pagination={false}
                scroll={{ y: 320 }}
                columns={[
                  { title: t('bom.path'), dataIndex: 'path', width: 80 },
                  {
                    title: t('bom.change'),
                    dataIndex: 'changeType',
                    width: 100,
                    render: (value: string) => {
                      const config = CHANGE_CONFIG[value];
                      return (
                        <Tag color={config?.color ?? 'default'}>
                          {config ? t(config.labelKey) : value}
                        </Tag>
                      );
                    },
                  },
                  { title: t('bom.part'), dataIndex: 'partNo', width: 160 },
                  { title: t('bom.field'), dataIndex: 'field', width: 100 },
                  { title: t('bom.baseValue'), dataIndex: 'baseValue', width: 120 },
                  { title: t('bom.targetValue'), dataIndex: 'targetValue', width: 120 },
                ]}
              />
            </>
          ) : null}
        </Space>
      </Modal>

      <Drawer
        open={releasesOpen}
        title={t('bom.releaseHistory')}
        width={720}
        onClose={() => setReleasesOpen(false)}
      >
        <Table<BomRelease>
          rowKey="id"
          size="small"
          loading={releasesLoading}
          dataSource={releases}
          pagination={false}
          columns={[
            { title: t('bom.version'), dataIndex: 'versionNo', width: 90 },
            {
              title: t('bom.view'),
              dataIndex: 'view',
              width: 90,
              render: (value: BomView) => viewLabel(value, t),
            },
            { title: t('bom.lineCount'), dataIndex: 'lineCount', width: 80 },
            { title: t('bom.checksum'), dataIndex: 'checksum', ellipsis: true },
            { title: t('bom.releasedBy'), dataIndex: 'releasedBy', width: 100 },
            { title: t('bom.releasedAt'), dataIndex: 'releasedAt', width: 180 },
          ]}
        />
      </Drawer>
    </Drawer>
  );
}
