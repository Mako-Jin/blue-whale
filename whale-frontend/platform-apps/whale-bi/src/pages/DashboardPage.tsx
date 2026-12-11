// 大屏看板列表（M2）：列表 + 新建 + 发布 + 版本回滚 + 复制
//
// 列表只做管理动作，真正的布局编辑在 DashboardEditorPage；已发布内容走只读快照，
// 编辑草稿不会影响线上查看。

import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  App as AntdApp,
  Button,
  Card,
  Col,
  Drawer,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Tree,
  TreeSelect,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { DataNode } from 'antd/es/tree';
import {
  copyDashboard,
  createDashboard,
  createFolder,
  deleteDashboard,
  deleteFolder,
  listDashboardVersions,
  listFolders,
  pageDashboards,
  publishDashboard,
  rollbackDashboard,
  themeOptions,
  updateDashboard,
  updateFolder,
  type Dashboard,
  type DashboardLayoutMode,
  type DashboardVersion,
  type Folder,
  type Theme,
} from '../api/bi';
import { errorText } from '../api/client';
import { format, messages as m } from '../messages';

const PAGE_SIZE = 10;

/** 页面属性 */
interface DashboardPageProps {
  /** 进入编辑器 */
  onEdit: (id: string) => void;
  /** 查看已发布大屏 */
  onView: (code: string) => void;
}

/** 新建表单值 */
interface CreateValues {
  code: string;
  name: string;
  layoutMode: DashboardLayoutMode;
  designWidth: number;
  designHeight: number;
  description?: string;
}

/** 复制表单值 */
interface CopyValues {
  code: string;
  name: string;
}

/** 目录表单值 */
interface FolderValues {
  parentId?: string;
  code: string;
  name: string;
  sortNo?: number;
}

/** 归类表单值 */
interface OrganizeValues {
  themeId?: string;
  folderId?: string;
}

/** 目录平铺列表 → 树节点（孤儿节点挂到根，避免数据异常导致整棵树消失） */
function buildFolderTree(folders: Folder[]): DataNode[] {
  const byParent = new Map<string, Folder[]>();
  folders.forEach((folder) => {
    const parent = String(folder.parentId ?? '0');
    const siblings = byParent.get(parent) ?? [];
    siblings.push(folder);
    byParent.set(parent, siblings);
  });
  const build = (parentId: string): DataNode[] =>
    (byParent.get(parentId) ?? []).map((folder) => ({
      key: folder.id,
      title: folder.name,
      children: build(folder.id),
    }));
  const tree = build('0');
  const attached = new Set<string>();
  const collect = (nodes: DataNode[]): void => {
    nodes.forEach((node) => {
      attached.add(String(node.key));
      collect(node.children ?? []);
    });
  };
  collect(tree);
  const orphans = folders
    .filter((folder) => !attached.has(folder.id))
    .map((folder) => ({ key: folder.id, title: folder.name }));
  return [...tree, ...orphans];
}

/** 大屏列表页 */
export default function DashboardPage({ onEdit, onView }: DashboardPageProps) {
  const { message } = AntdApp.useApp();
  const [createForm] = Form.useForm<CreateValues>();
  const [copyForm] = Form.useForm<CopyValues>();

  const [rows, setRows] = useState<Dashboard[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  const [publishTarget, setPublishTarget] = useState<Dashboard | null>(null);
  const [publishRemark, setPublishRemark] = useState('');
  const [publishing, setPublishing] = useState(false);

  const [versionTarget, setVersionTarget] = useState<Dashboard | null>(null);
  const [versions, setVersions] = useState<DashboardVersion[]>([]);
  const [versionsLoading, setVersionsLoading] = useState(false);
  const [versionsError, setVersionsError] = useState<string | null>(null);

  const [copyTarget, setCopyTarget] = useState<Dashboard | null>(null);
  const [copying, setCopying] = useState(false);

  const [folders, setFolders] = useState<Folder[]>([]);
  const [themes, setThemes] = useState<Theme[]>([]);
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [folderForm] = Form.useForm<FolderValues>();
  const [folderOpen, setFolderOpen] = useState(false);
  const [folderTarget, setFolderTarget] = useState<Folder | null>(null);
  const [folderSaving, setFolderSaving] = useState(false);

  const [organizeForm] = Form.useForm<OrganizeValues>();
  const [organizeTarget, setOrganizeTarget] = useState<Dashboard | null>(null);
  const [organizing, setOrganizing] = useState(false);

  const load = useCallback(async (page: number, search: string) => {
    setLoading(true);
    try {
      const data = await pageDashboards({
        current: page,
        size: PAGE_SIZE,
        keyword: search || undefined,
        folderId: selectedFolder ?? undefined,
      });
      setRows(data.records ?? []);
      setTotal(Number(data.total ?? 0));
      setCurrent(Number(data.current ?? page));
      setError(null);
    } catch (err) {
      setRows([]);
      setTotal(0);
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, [selectedFolder]);

  const loadFolders = useCallback(async () => {
    try {
      setFolders(await listFolders());
    } catch (err) {
      message.error(errorText(err));
    }
  }, [message]);

  const loadThemes = useCallback(async () => {
    try {
      setThemes(await themeOptions());
    } catch {
      // 主题下拉失败不阻断大屏列表
      setThemes([]);
    }
  }, []);

  useEffect(() => {
    void load(1, '');
  }, [load]);

  useEffect(() => {
    void loadFolders();
    void loadThemes();
  }, [loadFolders, loadThemes]);

  const openCreate = () => {
    createForm.resetFields();
    createForm.setFieldsValue({ layoutMode: 'CANVAS', designWidth: 1920, designHeight: 1080 });
    setCreateOpen(true);
  };

  const submitCreate = async () => {
    const values = await createForm.validateFields().catch(() => null);
    if (!values) {
      return;
    }
    setCreating(true);
    try {
      const created = await createDashboard({
        code: values.code.trim(),
        name: values.name.trim(),
        layoutMode: values.layoutMode,
        designWidth: values.designWidth,
        designHeight: values.designHeight,
        description: values.description?.trim() || undefined,
      });
      message.success(m.dbSaved);
      setCreateOpen(false);
      onEdit(created.id);
    } catch (err) {
      message.error(errorText(err));
    } finally {
      setCreating(false);
    }
  };

  const submitPublish = async () => {
    if (!publishTarget) {
      return;
    }
    setPublishing(true);
    try {
      await publishDashboard(publishTarget.id, publishRemark.trim() || undefined);
      message.success(m.dbPublished);
      setPublishTarget(null);
      setPublishRemark('');
      await load(current, keyword);
    } catch (err) {
      message.error(errorText(err));
    } finally {
      setPublishing(false);
    }
  };

  const openVersions = async (record: Dashboard) => {
    setVersionTarget(record);
    setVersions([]);
    setVersionsError(null);
    setVersionsLoading(true);
    try {
      setVersions(await listDashboardVersions(record.id));
    } catch (err) {
      setVersionsError(errorText(err));
    } finally {
      setVersionsLoading(false);
    }
  };

  const rollback = async (record: Dashboard, versionNo: number) => {
    try {
      await rollbackDashboard(record.id, versionNo);
      message.success(m.dbRolledBack);
      await openVersions(record);
      await load(current, keyword);
    } catch (err) {
      message.error(errorText(err));
    }
  };

  const openCopy = (record: Dashboard) => {
    setCopyTarget(record);
    copyForm.setFieldsValue({
      code: `${record.code}_copy`,
      name: `${record.name}（副本）`,
    });
  };

  const submitCopy = async () => {
    if (!copyTarget) {
      return;
    }
    const values = await copyForm.validateFields().catch(() => null);
    if (!values) {
      return;
    }
    setCopying(true);
    try {
      await copyDashboard(copyTarget.id, {
        code: values.code.trim(),
        name: values.name.trim(),
      });
      message.success(m.dbCopied);
      setCopyTarget(null);
      await load(1, keyword);
    } catch (err) {
      message.error(errorText(err));
    } finally {
      setCopying(false);
    }
  };

  const remove = async (record: Dashboard) => {
    try {
      await deleteDashboard(record.id);
      message.success(m.dbDeleted);
      await load(current, keyword);
    } catch (err) {
      message.error(errorText(err));
    }
  };

  const selectedFolderNode = folders.find((folder) => folder.id === selectedFolder) ?? null;

  const openFolderCreate = (parent: Folder | null) => {
    setFolderTarget(null);
    folderForm.resetFields();
    folderForm.setFieldsValue({ parentId: parent?.id, sortNo: 0 });
    setFolderOpen(true);
  };

  const openFolderEdit = (folder: Folder) => {
    setFolderTarget(folder);
    folderForm.resetFields();
    folderForm.setFieldsValue({
      parentId: folder.parentId === '0' ? undefined : folder.parentId,
      code: folder.code,
      name: folder.name,
      sortNo: folder.sortNo,
    });
    setFolderOpen(true);
  };

  const submitFolder = async () => {
    const values = await folderForm.validateFields().catch(() => null);
    if (!values) {
      return;
    }
    setFolderSaving(true);
    try {
      const payload = {
        parentId: values.parentId ?? null,
        code: values.code.trim(),
        name: values.name.trim(),
        sortNo: values.sortNo ?? 0,
      };
      if (folderTarget) {
        await updateFolder(folderTarget.id, { ...payload, version: folderTarget.version });
      } else {
        await createFolder(payload);
      }
      message.success(m.fdSaved);
      setFolderOpen(false);
      await loadFolders();
      await load(current, keyword);
    } catch (err) {
      message.error(errorText(err));
    } finally {
      setFolderSaving(false);
    }
  };

  const removeFolder = async (folder: Folder) => {
    try {
      await deleteFolder(folder.id);
      message.success(m.fdDeleted);
      if (selectedFolder === folder.id) {
        setSelectedFolder(null);
      }
      await loadFolders();
      await load(current, keyword);
    } catch (err) {
      message.error(errorText(err));
    }
  };

  const openOrganize = (record: Dashboard) => {
    setOrganizeTarget(record);
    organizeForm.resetFields();
    organizeForm.setFieldsValue({
      themeId: record.themeId ?? undefined,
      folderId: record.folderId ?? undefined,
    });
  };

  const submitOrganize = async () => {
    if (!organizeTarget) {
      return;
    }
    const values = await organizeForm.validateFields().catch(() => null);
    if (!values) {
      return;
    }
    setOrganizing(true);
    try {
      await updateDashboard(organizeTarget.id, {
        name: organizeTarget.name,
        layoutMode: organizeTarget.layoutMode,
        designWidth: organizeTarget.designWidth,
        designHeight: organizeTarget.designHeight,
        description: organizeTarget.description ?? undefined,
        themeId: values.themeId ?? null,
        folderId: values.folderId ?? null,
        version: organizeTarget.version,
      });
      message.success(m.dbSaved);
      setOrganizeTarget(null);
      await load(current, keyword);
    } catch (err) {
      message.error(errorText(err));
    } finally {
      setOrganizing(false);
    }
  };

  const isPublished = (record: Dashboard): boolean => Number(record.status) === 1;

  const columns: ColumnsType<Dashboard> = [
    { title: m.commonCode, dataIndex: 'code', key: 'code', width: 170 },
    { title: m.commonName, dataIndex: 'name', key: 'name', width: 180, ellipsis: true },
    {
      title: m.dbColumnLayout,
      dataIndex: 'layoutMode',
      key: 'layoutMode',
      width: 110,
      render: (mode: DashboardLayoutMode) => (mode === 'GRID' ? m.dbLayoutGrid : m.dbLayoutCanvas),
    },
    {
      title: m.dbColumnSize,
      key: 'size',
      width: 140,
      render: (_, record) => format.edCanvasSize(record.designWidth, record.designHeight),
    },
    {
      title: m.dbColumnVersion,
      key: 'version',
      width: 100,
      render: (_, record) =>
        record.publishedVersionNo ? format.dbVersionLabel(Number(record.publishedVersionNo)) : '-',
    },
    {
      title: m.commonStatus,
      key: 'status',
      width: 100,
      render: (_, record) =>
        isPublished(record)
          ? <Tag color="green">{m.dbStatusPublished}</Tag>
          : <Tag>{m.dbStatusDraft}</Tag>,
    },
    {
      title: m.commonUpdateTime,
      dataIndex: 'updateTime',
      key: 'updateTime',
      width: 180,
      render: (value?: string | null) => value ?? '-',
    },
    {
      title: m.commonActions,
      key: 'actions',
      width: 330,
      render: (_, record) => (
        <Space size={4} wrap>
          <Button type="link" size="small" onClick={() => onEdit(record.id)}>
            {m.dbDesign}
          </Button>
          <Button
            type="link"
            size="small"
            disabled={!isPublished(record)}
            onClick={() => onView(record.code)}
          >
            {m.dbView}
          </Button>
          <Button
            type="link"
            size="small"
            disabled={Number(record.status) === 0 && !record.layoutJson}
            onClick={() => {
              setPublishTarget(record);
              setPublishRemark('');
            }}
          >
            {m.dbPublish}
          </Button>
          <Button type="link" size="small" onClick={() => void openVersions(record)}>
            {m.dbVersions}
          </Button>
          <Button type="link" size="small" onClick={() => openCopy(record)}>
            {m.dbCopy}
          </Button>
          <Button type="link" size="small" onClick={() => openOrganize(record)}>
            {m.dbOrganize}
          </Button>
          <Popconfirm
            title={format.dbDeleteConfirm(record.name)}
            okText={m.commonDelete}
            cancelText={m.commonCancel}
            onConfirm={() => void remove(record)}
          >
            <Button type="link" size="small" danger>
              {m.commonDelete}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <Card
      title={m.dbTitle}
      extra={
        <Space>
          <Input.Search
            allowClear
            placeholder={m.dbSearchPlaceholder}
            style={{ width: 240 }}
            onSearch={(value) => {
              const next = value.trim();
              setKeyword(next);
              void load(1, next);
            }}
          />
          <Button type="primary" onClick={openCreate}>
            {m.dbCreate}
          </Button>
        </Space>
      }
    >
      <Typography.Paragraph type="secondary">{m.dbIntro}</Typography.Paragraph>

      <Card
        size="small"
        title={m.fdTitle}
        style={{ marginBottom: 12 }}
        extra={
          <Space>
            {selectedFolderNode ? (
              <>
                <Button size="small" onClick={() => openFolderEdit(selectedFolderNode)}>
                  编辑
                </Button>
                <Popconfirm
                  title={format.fdDeleteConfirm(selectedFolderNode.name)}
                  onConfirm={() => void removeFolder(selectedFolderNode)}
                >
                  <Button size="small" danger>
                    删除
                  </Button>
                </Popconfirm>
              </>
            ) : null}
            <Button size="small" type="primary" onClick={() => openFolderCreate(selectedFolderNode)}>
              {m.fdCreate}
            </Button>
          </Space>
        }
      >
        <Space align="start" wrap>
          <Button
            size="small"
            type={selectedFolder ? 'default' : 'primary'}
            onClick={() => setSelectedFolder(null)}
          >
            全部大屏
          </Button>
          <Tree
            blockNode
            defaultExpandAll
            selectedKeys={selectedFolder ? [selectedFolder] : []}
            treeData={buildFolderTree(folders)}
            onSelect={(keys) => {
              setSelectedFolder(keys[0] ? String(keys[0]) : null);
            }}
          />
        </Space>
      </Card>

      {error ? (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 12 }}
          message={m.dbLoadFailed}
          description={error}
          action={
            <Button size="small" onClick={() => void load(current, keyword)}>
              {m.commonRefresh}
            </Button>
          }
        />
      ) : null}

      <Table<Dashboard>
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        locale={{ emptyText: m.commonEmpty }}
        scroll={{ x: 1400 }}
        pagination={{
          current,
          pageSize: PAGE_SIZE,
          total,
          showSizeChanger: false,
          showTotal: (value) => format.totalRecords(value),
          onChange: (page) => void load(page, keyword),
        }}
      />

      <Modal
        open={createOpen}
        title={m.dbCreate}
        maskClosable={false}
        onCancel={() => setCreateOpen(false)}
        footer={
          <Space>
            <Button onClick={() => setCreateOpen(false)}>{m.commonCancel}</Button>
            <Button type="primary" loading={creating} onClick={() => void submitCreate()}>
              {m.commonSave}
            </Button>
          </Space>
        }
      >
        <Form form={createForm} layout="vertical" preserve={false}>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                name="code"
                label={m.commonCode}
                rules={[{ required: true, message: format.required(m.commonCode) }]}
              >
                <Input placeholder="ops_overview" maxLength={64} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="name"
                label={m.commonName}
                rules={[{ required: true, message: format.required(m.commonName) }]}
              >
                <Input placeholder="经营大屏" maxLength={128} />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={8}>
              <Form.Item name="layoutMode" label={m.dbFormLayout}>
                <Select
                  options={[
                    { value: 'CANVAS', label: m.dbLayoutCanvas },
                    { value: 'GRID', label: m.dbLayoutGrid },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="designWidth" label={m.dbFormWidth}>
                <InputNumber min={320} max={5120} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="designHeight" label={m.dbFormHeight}>
                <InputNumber min={200} max={2880} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="description" label={m.dbFormDescription}>
            <Input.TextArea rows={2} maxLength={500} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={!!publishTarget}
        title={m.dbPublishTitle}
        maskClosable={false}
        onCancel={() => setPublishTarget(null)}
        footer={
          <Space>
            <Button onClick={() => setPublishTarget(null)}>{m.commonCancel}</Button>
            <Button type="primary" loading={publishing} onClick={() => void submitPublish()}>
              {m.dbPublishOk}
            </Button>
          </Space>
        }
      >
        <Typography.Paragraph type="secondary">
          {publishTarget?.name}
        </Typography.Paragraph>
        <Input
          placeholder={m.dbPublishRemark}
          maxLength={255}
          value={publishRemark}
          onChange={(event) => setPublishRemark(event.target.value)}
        />
      </Modal>

      <Drawer
        open={!!versionTarget}
        title={`${m.dbVersionsTitle}：${versionTarget?.name ?? ''}`}
        width={620}
        onClose={() => setVersionTarget(null)}
      >
        {versionsError ? (
          <Alert type="error" showIcon message={m.dbLoadFailed} description={versionsError} />
        ) : null}
        {versions.length === 0 && !versionsLoading && !versionsError ? (
          <Empty description={m.dbEmptyVersions} />
        ) : (
          <Table<DashboardVersion>
            rowKey="versionNo"
            size="small"
            loading={versionsLoading}
            pagination={false}
            dataSource={versions}
            columns={[
              {
                title: m.dbVersionNo,
                dataIndex: 'versionNo',
                key: 'versionNo',
                width: 80,
                render: (value: number) => format.dbVersionLabel(value),
              },
              {
                title: m.dbVersionPublishedAt,
                dataIndex: 'publishedAt',
                key: 'publishedAt',
                render: (value?: string | null) => value ?? '-',
              },
              {
                title: m.dbVersionRemark,
                dataIndex: 'remark',
                key: 'remark',
                ellipsis: true,
                render: (value?: string | null) => value ?? '-',
              },
              {
                title: m.commonActions,
                key: 'actions',
                width: 120,
                render: (_, record) => (
                  <Popconfirm
                    title={format.dbRollbackConfirm(record.versionNo)}
                    okText={m.dbRollback}
                    cancelText={m.commonCancel}
                    onConfirm={() =>
                      versionTarget ? void rollback(versionTarget, record.versionNo) : undefined
                    }
                  >
                    <Button type="link" size="small">
                      {m.dbRollback}
                    </Button>
                  </Popconfirm>
                ),
              },
            ]}
          />
        )}
      </Drawer>

      <Modal
        open={!!copyTarget}
        title={m.dbCopyTitle}
        maskClosable={false}
        onCancel={() => setCopyTarget(null)}
        footer={
          <Space>
            <Button onClick={() => setCopyTarget(null)}>{m.commonCancel}</Button>
            <Button type="primary" loading={copying} onClick={() => void submitCopy()}>
              {m.commonSave}
            </Button>
          </Space>
        }
      >
        <Form form={copyForm} layout="vertical" preserve={false}>
          <Form.Item
            name="code"
            label={m.commonCode}
            rules={[{ required: true, message: format.required(m.commonCode) }]}
          >
            <Input placeholder={m.dbCopyCodePlaceholder} maxLength={64} />
          </Form.Item>
          <Form.Item
            name="name"
            label={m.commonName}
            rules={[{ required: true, message: format.required(m.commonName) }]}
          >
            <Input maxLength={128} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={folderOpen}
        title={folderTarget ? m.fdEdit : m.fdCreate}
        maskClosable={false}
        onCancel={() => setFolderOpen(false)}
        footer={
          <Space>
            <Button onClick={() => setFolderOpen(false)}>{m.commonCancel}</Button>
            <Button type="primary" loading={folderSaving} onClick={() => void submitFolder()}>
              {m.commonSave}
            </Button>
          </Space>
        }
      >
        <Form form={folderForm} layout="vertical" preserve={false}>
          <Form.Item name="parentId" label={m.fdParent}>
            <TreeSelect allowClear placeholder={m.fdRoot} treeData={buildFolderTree(folders)} />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                name="code"
                label={m.fdFormCode}
                rules={[
                  { required: true, message: format.required(m.fdFormCode) },
                  { pattern: /^[a-z][a-z0-9_]{1,63}$/, message: '小写字母开头，长度 2-64' },
                ]}
              >
                <Input disabled={Boolean(folderTarget)} maxLength={64} placeholder="ops" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="name"
                label={m.fdFormName}
                rules={[{ required: true, message: format.required(m.fdFormName) }]}
              >
                <Input maxLength={128} placeholder="运维看板" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="sortNo" label={m.fdSort}>
            <InputNumber min={0} max={9999} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={!!organizeTarget}
        title={m.dbOrganizeTitle}
        maskClosable={false}
        onCancel={() => setOrganizeTarget(null)}
        footer={
          <Space>
            <Button onClick={() => setOrganizeTarget(null)}>{m.commonCancel}</Button>
            <Button type="primary" loading={organizing} onClick={() => void submitOrganize()}>
              {m.commonSave}
            </Button>
          </Space>
        }
      >
        <Form form={organizeForm} layout="vertical" preserve={false}>
          <Form.Item name="themeId" label={m.dbOrganizeTheme}>
            <Select
              allowClear
              placeholder="不绑定主题"
              options={themes.map((theme) => ({ value: theme.id, label: theme.name }))}
            />
          </Form.Item>
          <Form.Item name="folderId" label={m.dbOrganizeFolder}>
            <TreeSelect allowClear placeholder={m.fdRoot} treeData={buildFolderTree(folders)} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
