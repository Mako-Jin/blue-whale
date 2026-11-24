// 编辑器头部视图：面包屑、标题行（标题输入与操作按钮）、协作状态栏

import { Avatar, Button, Dropdown, Input, Space, Tag, Tooltip, Typography } from 'antd';
import {
  CheckCircleOutlined,
  CopyOutlined,
  DeleteOutlined,
  DownloadOutlined,
  HistoryOutlined,
  ImportOutlined,
  LockOutlined,
  MenuOutlined,
  RobotOutlined,
  ShareAltOutlined,
} from '@ant-design/icons';
import { hasPermission } from '../../api/client';
import type { DocPage } from '../../api/types';
import type { ExportFormat } from '../../api/transfer';
import type { CollabStatus, CollabUser } from '../../collab/DocCollabProvider';
import { formatTime } from '../../utils/docContent';
import { STATUS_COLOR, statusLabel } from '../../utils/docLabels';
import { useI18n } from '../../i18n';
import { avatarText } from './editorShared';

const { Text } = Typography;

/** 头部视图属性 */
interface EditorHeaderProps {
  page: DocPage;
  title: string;
  editable: boolean;
  readOnly: boolean;
  saving: boolean;
  dirty: boolean;
  savedAt: string | null;
  approvalEnabled: boolean;
  collabActive: boolean;
  collabStatus: CollabStatus;
  collabLeader: boolean;
  collabUsers: CollabUser[];
  onTitleChange: (value: string) => void;
  onTitleBlur: () => void;
  onSave: () => void;
  onPublish: () => void;
  onShare: () => void;
  onAcl: () => void;
  onExport: (format: ExportFormat) => void;
  onImport: () => void;
  onDuplicate: () => void;
  onSaveTemplate: () => void;
  onAi: () => void;
  onArchive: () => void;
  onRestore: () => void;
  onDelete: () => void;
  onToggleStar: () => void;
  onInfo: () => void;
}

/** 编辑器头部：面包屑 + 标题操作行 + 状态栏 */
export default function EditorHeader({
  page,
  title,
  editable,
  readOnly,
  saving,
  dirty,
  savedAt,
  approvalEnabled,
  collabActive,
  collabStatus,
  collabLeader,
  collabUsers,
  onTitleChange,
  onTitleBlur,
  onSave,
  onPublish,
  onShare,
  onAcl,
  onExport,
  onImport,
  onDuplicate,
  onSaveTemplate,
  onAi,
  onArchive,
  onRestore,
  onDelete,
  onToggleStar,
  onInfo,
}: EditorHeaderProps) {
  const { t } = useI18n();
  const isFolder = page.pageType === 'FOLDER';
  const canPublish = editable && hasPermission('sys:doc:page:publish');
  const canArchive = editable && hasPermission('sys:doc:page:archive');
  const canDelete = page.canManage && hasPermission('sys:doc:page:delete');
  const canShare = hasPermission('sys:doc:share:manage') && page.status !== 'ARCHIVED';
  const canAcl = page.canManage && hasPermission('sys:doc:page:acl');
  const canExport = hasPermission('sys:doc:export');
  const canImport = editable && !isFolder && hasPermission('sys:doc:import');
  const canDuplicate = editable && hasPermission('sys:doc:page:add');
  const canSaveTemplate = editable && hasPermission('sys:doc:template:manage');
  const canUseAi = !isFolder && hasPermission('sys:agent:chat');
  const exportItems = [
    { key: 'md', label: t('editor.exportMd') },
    { key: 'html', label: t('editor.exportHtml') },
  ];
  const collabLabel =
    collabStatus === 'reconnecting'
      ? t('editor.collabReconnecting')
      : collabLeader
        ? t('editor.collabLeader')
        : t('editor.collabActive');
  const savedLabel = saving
    ? collabActive
      ? t('editor.savingCollab')
      : t('editor.saving')
    : dirty
      ? t('editor.dirty')
      : `${collabActive ? t('editor.synced') : t('editor.saved')}${
          savedAt ? t('editor.savedAtSuffix', { time: formatTime(savedAt) }) : ''
        }`;

  return (
    <>
      <div className="doc-editor-breadcrumb">
        <Text type="secondary">
          {(page.breadcrumb ?? []).map((item) => item.title).join(' / ') || page.title}
        </Text>
      </div>

      <div className="doc-editor-title-row">
        <Input
          variant="borderless"
          value={title}
          readOnly={readOnly}
          onChange={(event) => onTitleChange(event.target.value)}
          onBlur={onTitleBlur}
          onPressEnter={(event) => event.currentTarget.blur()}
          placeholder={t('editor.untitled')}
          style={{ fontSize: 26, fontWeight: 600, paddingInline: 0 }}
        />
        <Space wrap size={8}>
          <Tag color={STATUS_COLOR[page.status]}>{statusLabel(page.status)}</Tag>
          {page.restricted && <Tag color="red">{t('editor.restricted')}</Tag>}
          {page.approvalStatus === 'REJECTED' && (
            <Tag color="red">{t('editor.approvalRejected')}</Tag>
          )}
          {editable && (
            <Button type="primary" icon={<CheckCircleOutlined />} loading={saving} onClick={onSave}>
              {t('editor.save')}
            </Button>
          )}
          {canPublish && (
            <Button onClick={onPublish}>
              {approvalEnabled
                ? t('editor.submitApproval')
                : page.status === 'PUBLISHED'
                  ? t('editor.republish')
                  : t('editor.publish')}
            </Button>
          )}
          {canShare && (
            <Button icon={<ShareAltOutlined />} onClick={onShare}>
              {t('editor.share')}
            </Button>
          )}
          {canAcl && (
            <Button icon={<LockOutlined />} onClick={onAcl}>
              {t('editor.pageAcl')}
            </Button>
          )}
          {canExport && (
            <Dropdown
              menu={{
                items: exportItems,
                onClick: ({ key }) => onExport(key as ExportFormat),
              }}
            >
              <Button icon={<DownloadOutlined />}>{t('editor.export')}</Button>
            </Dropdown>
          )}
          {canImport && (
            <Button icon={<ImportOutlined />} onClick={onImport}>
              {t('editor.import')}
            </Button>
          )}
          {canDuplicate && (
            <Button icon={<CopyOutlined />} onClick={onDuplicate}>
              {t('editor.copy')}
            </Button>
          )}
          {canSaveTemplate && (
            <Button type="text" onClick={onSaveTemplate}>
              {t('editor.saveTemplate')}
            </Button>
          )}
          {canUseAi && (
            <Button type="text" icon={<RobotOutlined />} onClick={onAi}>
              {t('editor.ai')}
            </Button>
          )}
          {canArchive && (
            <Button danger onClick={onArchive}>
              {t('editor.archive')}
            </Button>
          )}
          {page.canEdit && page.status === 'ARCHIVED' && hasPermission('sys:doc:page:archive') && (
            <Button icon={<HistoryOutlined />} onClick={onRestore}>
              {t('editor.restore')}
            </Button>
          )}
          {canDelete && (
            <Button danger icon={<DeleteOutlined />} onClick={onDelete}>
              {t('editor.delete')}
            </Button>
          )}
          <Tooltip title={page.starred ? t('editor.unstar') : t('editor.star')}>
            <Button type="text" onClick={onToggleStar}>
              {page.starred ? '★' : '☆'}
            </Button>
          </Tooltip>
          <Button type="text" icon={<MenuOutlined />} onClick={onInfo}>
            {t('editor.info')}
          </Button>
        </Space>
      </div>

      <div className="doc-editor-status">
        <Space size={8} wrap align="center">
          <Text type="secondary">
            {t('editor.revisionLine', { revision: page.revision, status: savedLabel })}
          </Text>
          {collabActive && (
            <Tag color={collabStatus === 'reconnecting' ? 'gold' : 'blue'}>{collabLabel}</Tag>
          )}
          {readOnly && <Tag>{t('editor.readOnly')}</Tag>}
          {collabActive && collabUsers.length > 0 && (
            <Avatar.Group size={24} max={{ count: 4 }}>
              {collabUsers.map((user) => (
                <Tooltip key={user.clientId} title={user.name}>
                  <Avatar style={{ backgroundColor: user.color, fontSize: 12 }}>
                    {avatarText(user.name)}
                  </Avatar>
                </Tooltip>
              ))}
            </Avatar.Group>
          )}
        </Space>
      </div>
    </>
  );
}
