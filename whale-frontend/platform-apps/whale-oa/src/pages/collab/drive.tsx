// OA 协同 - 网盘：文件夹导航、文件上传/下载、目录授权与配额展示
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  App,
  Breadcrumb,
  Button,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Progress,
  Select,
  Space,
  Table,
  Tag,
  Upload,
} from 'antd';
import type { TableProps, UploadProps } from 'antd';
import { FileOutlined, FolderOutlined, UploadOutlined } from '@ant-design/icons';
import {
  createDriveFolder,
  deleteDriveFile,
  deleteDriveFolder,
  downloadDriveFile,
  getDriveQuota,
  listDriveAcls,
  listDriveFolders,
  pageDriveFiles,
  registerDriveFile,
  replaceDriveAcls,
  updateDriveFolder,
  type OaDriveAcl,
  type OaDriveAclEffect,
  type OaDriveAclPermission,
  type OaDriveFile,
  type OaDriveFolder,
  type OaDriveFolderInput,
  type OaDriveQuota,
  type OaDriveScope,
  type OaDriveSubjectType,
} from '../../api/drive';
import { uploadOaFile } from '../../api/file';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';
import { tt } from '../../i18n/t';

/** 文件列表分页大小 */
const PAGE_SIZE = 20;

/** 范围文案 */
const SCOPE_META: Record<OaDriveScope, { labelKey: MessageKey; color: string }> = {
  PERSONAL: { labelKey: 'collab.drive.scope.PERSONAL', color: 'blue' },
  DEPARTMENT: { labelKey: 'collab.drive.scope.DEPARTMENT', color: 'purple' },
};

/** 授权主体类型选项 */
const SUBJECT_OPTIONS: { labelKey: MessageKey; value: OaDriveSubjectType }[] = [
  { labelKey: 'collab.drive.subject.USER', value: 'USER' },
  { labelKey: 'collab.drive.subject.DEPT', value: 'DEPT' },
];

/** 授权效果选项 */
const EFFECT_OPTIONS: { labelKey: MessageKey; value: OaDriveAclEffect }[] = [
  { labelKey: 'collab.drive.effect.ALLOW', value: 'ALLOW' },
  { labelKey: 'collab.drive.effect.DENY', value: 'DENY' },
];

/** 授权权限选项 */
const PERMISSION_OPTIONS: { labelKey: MessageKey; value: OaDriveAclPermission }[] = [
  { labelKey: 'collab.drive.permission.READ', value: 'READ' },
  { labelKey: 'collab.drive.permission.WRITE', value: 'WRITE' },
  { labelKey: 'collab.drive.permission.MANAGE', value: 'MANAGE' },
];

/** 新建文件夹表单值 */
interface FolderFormValues {
  name: string;
  scope: OaDriveScope;
  deptId?: number;
  sortNo?: number;
}

/** 重命名表单值 */
interface RenameFormValues {
  name: string;
  sortNo?: number;
}

/** 授权表格行（key 仅用于前端行标识） */
interface AclRow extends OaDriveAcl {
  key: number;
}

/** 时间格式化为展示文本 */
function timeText(value?: string): string {
  return value ? value.replace('T', ' ').slice(0, 16) : '-';
}

/** 文件大小格式化 */
function formatSize(bytes?: number): string {
  if (bytes === undefined || bytes <= 0) {
    return '0 B';
  }
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  const digits = unitIndex === 0 ? 0 : 1;
  return `${value.toFixed(digits)} ${units[unitIndex]}`;
}

export default function CollabDrivePage() {
  const { message } = App.useApp();
  const { t } = useI18n();

  const [parentId, setParentId] = useState(0);
  const [crumbs, setCrumbs] = useState<OaDriveFolder[]>([]);
  const [folders, setFolders] = useState<OaDriveFolder[]>([]);
  const [files, setFiles] = useState<OaDriveFile[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [quota, setQuota] = useState<OaDriveQuota | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [folderModal, setFolderModal] = useState(false);
  const [renameTarget, setRenameTarget] = useState<OaDriveFolder | null>(null);
  const [saving, setSaving] = useState(false);

  const [aclOpen, setAclOpen] = useState(false);
  const [aclTarget, setAclTarget] = useState<OaDriveFolder | null>(null);
  const [aclRows, setAclRows] = useState<AclRow[]>([]);
  const [aclSaving, setAclSaving] = useState(false);
  const aclSeq = useRef(0);

  const [folderForm] = Form.useForm<FolderFormValues>();
  const [renameForm] = Form.useForm<RenameFormValues>();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [folderList, filePage, quotaData] = await Promise.all([
        listDriveFolders(parentId),
        parentId > 0
          ? pageDriveFiles({
              folderId: parentId,
              keyword: keyword.trim() || undefined,
              current: page,
              size: PAGE_SIZE,
            })
          : Promise.resolve({ records: [], total: 0, size: PAGE_SIZE, current: 1 }),
        getDriveQuota(),
      ]);
      setFolders(folderList);
      setFiles(filePage.records);
      setTotal(filePage.total);
      setQuota(quotaData);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('common.failed'));
    } finally {
      setLoading(false);
    }
  }, [parentId, keyword, page, message]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const enterFolder = (folder: OaDriveFolder) => {
    setCrumbs((prev) => [...prev, folder]);
    setParentId(folder.id);
    setKeyword('');
    setPage(1);
  };

  const goToLevel = (level: number) => {
    const target = level === 0 ? 0 : crumbs[level - 1].id;
    setCrumbs(crumbs.slice(0, level));
    setParentId(target);
    setKeyword('');
    setPage(1);
  };

  const openCreateFolder = () => {
    folderForm.resetFields();
    folderForm.setFieldsValue({ scope: 'PERSONAL' });
    setFolderModal(true);
  };

  const saveFolder = async () => {
    const values = await folderForm.validateFields();
    const payload: OaDriveFolderInput = {
      name: values.name.trim(),
      parentId,
      scope: values.scope,
      deptId: values.scope === 'DEPARTMENT' ? values.deptId : undefined,
      sortNo: values.sortNo,
    };
    setSaving(true);
    try {
      await createDriveFolder(payload);
      message.success(t('collab.drive.folderCreated'));
      setFolderModal(false);
      await loadData();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('common.failed'));
    } finally {
      setSaving(false);
    }
  };

  const openRename = (folder: OaDriveFolder) => {
    setRenameTarget(folder);
    renameForm.setFieldsValue({ name: folder.name, sortNo: folder.sortNo });
  };

  const saveRename = async () => {
    if (!renameTarget) {
      return;
    }
    const values = await renameForm.validateFields();
    setSaving(true);
    try {
      await updateDriveFolder(renameTarget.id, {
        name: values.name.trim(),
        sortNo: values.sortNo,
      });
      message.success(t('collab.drive.folderRenamed'));
      setRenameTarget(null);
      await loadData();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('common.failed'));
    } finally {
      setSaving(false);
    }
  };

  const removeFolder = async (folder: OaDriveFolder) => {
    try {
      await deleteDriveFolder(folder.id);
      message.success(t('collab.drive.folderDeleted'));
      await loadData();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('common.failed'));
    }
  };

  const removeFile = async (file: OaDriveFile) => {
    try {
      await deleteDriveFile(file.id);
      message.success(t('collab.drive.fileDeleted'));
      await loadData();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('common.failed'));
    }
  };

  const download = async (file: OaDriveFile) => {
    try {
      await downloadDriveFile(file.id, file.fileName);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('common.failed'));
    }
  };

  const uploadAndRegister = async (file: File) => {
    setUploading(true);
    try {
      const uploaded = await uploadOaFile(file);
      await registerDriveFile({ folderId: parentId, fileId: uploaded.id });
      message.success(tt('collab.drive.uploadSuccess', { name: file.name }));
      await loadData();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('common.failed'));
    } finally {
      setUploading(false);
    }
  };

  const beforeUpload: UploadProps['beforeUpload'] = (file) => {
    void uploadAndRegister(file);
    return false;
  };

  const openAcl = async (folder: OaDriveFolder) => {
    setAclTarget(folder);
    try {
      const entries = await listDriveAcls(folder.id);
      aclSeq.current = 0;
      setAclRows(
        entries.map((entry) => {
          aclSeq.current += 1;
          return { ...entry, key: aclSeq.current };
        }),
      );
      setAclOpen(true);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('common.failed'));
    }
  };

  const addAclRow = () => {
    aclSeq.current += 1;
    setAclRows((prev) => [
      ...prev,
      {
        key: aclSeq.current,
        subjectType: 'USER',
        subjectId: 0,
        effect: 'ALLOW',
        permission: 'READ',
      },
    ]);
  };

  const updateAclRow = (key: number, patch: Partial<OaDriveAcl>) => {
    setAclRows((prev) => prev.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  };

  const removeAclRow = (key: number) => {
    setAclRows((prev) => prev.filter((row) => row.key !== key));
  };

  const saveAcls = async () => {
    if (!aclTarget) {
      return;
    }
    const invalid = aclRows.some((row) => row.subjectId <= 0);
    if (invalid) {
      message.error(t('collab.drive.invalidSubject'));
      return;
    }
    const entries: OaDriveAcl[] = aclRows.map((row) => ({
      subjectType: row.subjectType,
      subjectId: row.subjectId,
      subjectName: row.subjectName?.trim() || undefined,
      effect: row.effect,
      permission: row.permission,
    }));
    setAclSaving(true);
    try {
      await replaceDriveAcls(aclTarget.id, entries);
      message.success(t('collab.drive.aclSaved'));
      setAclOpen(false);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('common.failed'));
    } finally {
      setAclSaving(false);
    }
  };

  const quotaPercent =
    quota && quota.totalBytes > 0
      ? Math.min(100, Math.round((quota.usedBytes / quota.totalBytes) * 100))
      : 0;

  const breadcrumbItems = [
    { title: t('collab.drive.allFiles'), onClick: () => goToLevel(0) },
    ...crumbs.map((folder, index) => ({
      title: folder.name,
      onClick: () => goToLevel(index + 1),
    })),
  ];

  const aclColumns: TableProps<AclRow>['columns'] = [
    {
      title: t('collab.drive.subjectType'),
      dataIndex: 'subjectType',
      key: 'subjectType',
      width: 110,
      render: (value: OaDriveSubjectType, row) => (
        <Select
          value={value}
          style={{ width: '100%' }}
          options={SUBJECT_OPTIONS.map((item) => ({ label: t(item.labelKey), value: item.value }))}
          onChange={(next: OaDriveSubjectType) => updateAclRow(row.key, { subjectType: next })}
        />
      ),
    },
    {
      title: t('collab.drive.subjectId'),
      dataIndex: 'subjectId',
      key: 'subjectId',
      width: 120,
      render: (value: number, row) => (
        <InputNumber
          min={1}
          precision={0}
          style={{ width: '100%' }}
          value={value > 0 ? value : undefined}
          onChange={(next) => updateAclRow(row.key, { subjectId: next ?? 0 })}
        />
      ),
    },
    {
      title: t('collab.drive.subjectName'),
      dataIndex: 'subjectName',
      key: 'subjectName',
      render: (value: string | undefined, row) => (
        <Input
          value={value}
          maxLength={64}
          placeholder={t('collab.optional')}
          onChange={(event) => updateAclRow(row.key, { subjectName: event.target.value })}
        />
      ),
    },
    {
      title: t('collab.drive.effect'),
      dataIndex: 'effect',
      key: 'effect',
      width: 100,
      render: (value: OaDriveAclEffect, row) => (
        <Select
          value={value}
          style={{ width: '100%' }}
          options={EFFECT_OPTIONS.map((item) => ({ label: t(item.labelKey), value: item.value }))}
          onChange={(next: OaDriveAclEffect) => updateAclRow(row.key, { effect: next })}
        />
      ),
    },
    {
      title: t('collab.drive.permission'),
      dataIndex: 'permission',
      key: 'permission',
      width: 100,
      render: (value: OaDriveAclPermission, row) => (
        <Select
          value={value}
          style={{ width: '100%' }}
          options={PERMISSION_OPTIONS.map((item) => ({
            label: t(item.labelKey),
            value: item.value,
          }))}
          onChange={(next: OaDriveAclPermission) => updateAclRow(row.key, { permission: next })}
        />
      ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 70,
      render: (_value, row) => (
        <Button type="link" size="small" danger onClick={() => removeAclRow(row.key)}>
          {t('collab.remove')}
        </Button>
      ),
    },
  ];

  const fileColumns: TableProps<OaDriveFile>['columns'] = [
    {
      title: t('collab.drive.fileName'),
      dataIndex: 'fileName',
      key: 'fileName',
      ellipsis: true,
      render: (value: string) => (
        <Space size={6}>
          <FileOutlined />
          <span>{value}</span>
        </Space>
      ),
    },
    {
      title: t('collab.drive.size'),
      dataIndex: 'fileSize',
      key: 'fileSize',
      width: 110,
      render: (value?: number) => formatSize(value),
    },
    {
      title: t('collab.drive.uploader'),
      dataIndex: 'uploaderName',
      key: 'uploaderName',
      width: 120,
      render: (value: string | undefined, record) => value ?? record.uploaderId ?? '-',
    },
    {
      title: t('collab.drive.uploadTime'),
      dataIndex: 'createTime',
      key: 'createTime',
      width: 170,
      render: (value?: string) => timeText(value),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 140,
      render: (_value, record) => (
        <Space size={4}>
          <Button type="link" size="small" onClick={() => void download(record)}>
            {t('common.download')}
          </Button>
          <Popconfirm
            title={t('collab.drive.confirmDeleteFile')}
            description={t('collab.drive.irreversible')}
            onConfirm={() => void removeFile(record)}
          >
            <Button type="link" size="small" danger>
              {t('common.delete')}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <>
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            flexWrap: 'wrap',
          }}
        >
          <Breadcrumb items={breadcrumbItems} />
          <Space size={8}>
            <span>{t('collab.drive.quota')}</span>
            <Progress percent={quotaPercent} size="small" style={{ width: 160, marginBottom: 0 }} />
            <span>
              {t('collab.drive.used', {
                used: formatSize(quota?.usedBytes),
                total: formatSize(quota?.totalBytes),
              })}
            </span>
          </Space>
        </div>
        <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
          <div
            style={{
              width: 300,
              flex: '0 0 300px',
              border: '1px solid #f0f0f0',
              borderRadius: 8,
              padding: 12,
              minHeight: 240,
            }}
          >
            <div style={{ fontWeight: 600, marginBottom: 8 }}>{t('collab.drive.folder')}</div>
            {folders.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={t('collab.drive.noFolders')}
              />
            ) : (
              <Space direction="vertical" size={6} style={{ width: '100%' }}>
                {folders.map((folder) => (
                  <div
                    key={folder.id}
                    onClick={() => enterFolder(folder)}
                    style={{
                      padding: '8px 10px',
                      border: '1px solid #f0f0f0',
                      borderRadius: 6,
                      cursor: 'pointer',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          overflow: 'hidden',
                          whiteSpace: 'nowrap',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        <FolderOutlined />
                        {folder.name}
                      </span>
                      <Tag
                        color={SCOPE_META[folder.scope]?.color ?? 'default'}
                        style={{ marginInlineEnd: 0 }}
                      >
                        {SCOPE_META[folder.scope]
                          ? t(SCOPE_META[folder.scope].labelKey)
                          : folder.scope}
                      </Tag>
                    </div>
                    <div style={{ fontSize: 12, color: '#999', marginTop: 2 }}>
                      {t('collab.drive.owner', { name: folder.ownerName ?? folder.ownerId })}
                    </div>
                    {folder.manageable ? (
                      <Space
                        size={4}
                        style={{ marginTop: 2 }}
                        onClick={(event) => event.stopPropagation()}
                      >
                        <Button type="link" size="small" onClick={() => openRename(folder)}>
                          {t('collab.drive.rename')}
                        </Button>
                        <Button type="link" size="small" onClick={() => void openAcl(folder)}>
                          {t('collab.drive.authorize')}
                        </Button>
                        <Popconfirm
                          title={t('collab.drive.folderMustEmpty')}
                          description={t('collab.drive.confirmDeleteFolder')}
                          onConfirm={() => void removeFolder(folder)}
                        >
                          <Button type="link" size="small" danger>
                            {t('common.delete')}
                          </Button>
                        </Popconfirm>
                      </Space>
                    ) : null}
                  </div>
                ))}
              </Space>
            )}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <Space direction="vertical" size="middle" style={{ width: '100%' }}>
              <Space wrap>
                <Button type="primary" onClick={openCreateFolder}>
                  {t('collab.drive.createFolder')}
                </Button>
                <Upload
                  multiple
                  showUploadList={false}
                  beforeUpload={beforeUpload}
                  disabled={parentId === 0}
                >
                  <Button icon={<UploadOutlined />} loading={uploading} disabled={parentId === 0}>
                    {t('common.upload')}
                  </Button>
                </Upload>
                <Input.Search
                  allowClear
                  placeholder={t('collab.drive.fileName')}
                  style={{ width: 220 }}
                  onSearch={(value) => {
                    setKeyword(value.trim());
                    setPage(1);
                  }}
                />
                <Button loading={loading} onClick={() => void loadData()}>
                  {t('common.refresh')}
                </Button>
              </Space>
              <Table<OaDriveFile>
                rowKey="id"
                loading={loading}
                columns={fileColumns}
                dataSource={files}
                scroll={{ x: 900 }}
                pagination={{
                  current: page,
                  pageSize: PAGE_SIZE,
                  total,
                  onChange: (next) => setPage(next),
                }}
              />
            </Space>
          </div>
        </div>
      </Space>
      <Modal
        open={folderModal}
        title={t('collab.drive.createFolder')}
        onOk={() => void saveFolder()}
        confirmLoading={saving}
        onCancel={() => setFolderModal(false)}
        destroyOnClose
      >
        <Form form={folderForm} layout="vertical">
          <Form.Item
            name="name"
            label={t('collab.drive.folderName')}
            rules={[{ required: true, message: t('collab.drive.nameRequired') }]}
          >
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item
            name="scope"
            label={t('collab.drive.scope')}
            rules={[{ required: true, message: t('collab.drive.scopeRequired') }]}
          >
            <Select
              options={Object.entries(SCOPE_META).map(([value, meta]) => ({
                label: t(meta.labelKey),
                value,
              }))}
            />
          </Form.Item>
          <Form.Item noStyle shouldUpdate={(prev, next) => prev.scope !== next.scope}>
            {({ getFieldValue }) =>
              getFieldValue('scope') === 'DEPARTMENT' ? (
                <Form.Item
                  name="deptId"
                  label={t('collab.field.deptId')}
                  rules={[{ required: true, message: t('collab.validation.deptIdRequired') }]}
                >
                  <InputNumber style={{ width: '100%' }} min={1} precision={0} />
                </Form.Item>
              ) : null
            }
          </Form.Item>
          <Form.Item name="sortNo" label={t('collab.field.sortNo')}>
            <InputNumber style={{ width: '100%' }} min={0} precision={0} />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={renameTarget !== null}
        title={t('collab.drive.renameTitle')}
        onOk={() => void saveRename()}
        confirmLoading={saving}
        onCancel={() => setRenameTarget(null)}
        destroyOnClose
      >
        <Form form={renameForm} layout="vertical">
          <Form.Item
            name="name"
            label={t('collab.drive.folderName')}
            rules={[{ required: true, message: t('collab.drive.nameRequired') }]}
          >
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="sortNo" label={t('collab.field.sortNo')}>
            <InputNumber style={{ width: '100%' }} min={0} precision={0} />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={aclOpen}
        title={
          aclTarget
            ? t('collab.drive.aclTitle', { name: aclTarget.name })
            : t('collab.drive.aclDefaultTitle')
        }
        width={760}
        onOk={() => void saveAcls()}
        confirmLoading={aclSaving}
        onCancel={() => setAclOpen(false)}
        destroyOnClose
      >
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <Button type="dashed" onClick={addAclRow}>
            {t('collab.drive.addAcl')}
          </Button>
          <Table<AclRow>
            rowKey="key"
            size="small"
            pagination={false}
            columns={aclColumns}
            dataSource={aclRows}
            locale={{ emptyText: t('collab.drive.noAcl') }}
          />
        </Space>
      </Modal>
    </>
  );
}
