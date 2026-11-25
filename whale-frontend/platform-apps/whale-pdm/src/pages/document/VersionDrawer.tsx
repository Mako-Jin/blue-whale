// 版本抽屉：查看版本历史，发布草稿、回滚历史、下载文件

import { useCallback, useEffect, useState } from 'react';
import { Button, Drawer, Space, Table, Tag, message } from 'antd';
import type { TableProps } from 'antd';
import {
  downloadVersion,
  listVersions,
  releaseVersion,
  rollbackVersion,
  type PdmDocument,
  type PdmDocumentVersion,
} from '../../api/document';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';
import { formatFileSize, saveBlob } from './utils';

/** 版本状态 → 颜色 + 词条键（模块级只存键，渲染期现翻） */
const VERSION_STATUS: Record<string, { color: string; labelKey: MessageKey }> = {
  DRAFT: { color: 'blue', labelKey: 'doc.statusDraft' },
  RELEASED: { color: 'green', labelKey: 'doc.statusReleased' },
  OBSOLETE: { color: 'default', labelKey: 'doc.statusObsolete' },
};

/** 版本来源 → 词条键 */
const SOURCE_LABEL_KEYS: Record<string, MessageKey> = {
  UPLOAD: 'doc.sourceUpload',
  CHECKIN: 'doc.sourceCheckin',
  ROLLBACK: 'doc.sourceRollback',
};

interface VersionDrawerProps {
  open: boolean;
  document: PdmDocument | null;
  onClose: () => void;
  /** 版本或文档状态变化后通知父页面刷新列表 */
  onChanged: () => void;
}

export default function VersionDrawer({ open, document, onClose, onChanged }: VersionDrawerProps) {
  const { t } = useI18n();
  const [versions, setVersions] = useState<PdmDocumentVersion[]>([]);
  const [loading, setLoading] = useState(false);
  const [actingId, setActingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!document) {
      setVersions([]);
      return;
    }
    setLoading(true);
    try {
      setVersions(await listVersions(document.id));
    } finally {
      setLoading(false);
    }
  }, [document]);

  useEffect(() => {
    if (open) {
      void load();
    }
  }, [open, load]);

  const handleRelease = async (version: PdmDocumentVersion) => {
    if (!document) {
      return;
    }
    setActingId(version.id);
    try {
      await releaseVersion(document.id, version.id);
      message.success(t('doc.versionPublished', { no: version.versionNo }));
      await load();
      onChanged();
    } finally {
      setActingId(null);
    }
  };

  const handleRollback = async (version: PdmDocumentVersion) => {
    if (!document) {
      return;
    }
    setActingId(version.id);
    try {
      await rollbackVersion(document.id, version.id);
      message.success(t('doc.draftFromVersion', { no: version.versionNo }));
      await load();
      onChanged();
    } finally {
      setActingId(null);
    }
  };

  const handleDownload = async (version: PdmDocumentVersion) => {
    if (!document) {
      return;
    }
    setActingId(version.id);
    try {
      const { blob, filename } = await downloadVersion(document.id, version.id);
      saveBlob(blob, filename || version.fileName);
    } finally {
      setActingId(null);
    }
  };

  const columns: TableProps<PdmDocumentVersion>['columns'] = [
    { title: t('doc.versionNo'), dataIndex: 'versionNo', key: 'versionNo', width: 90 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value: string) => {
        const meta = VERSION_STATUS[value];
        return <Tag color={meta?.color ?? 'default'}>{meta ? t(meta.labelKey) : value}</Tag>;
      },
    },
    { title: t('doc.fileName'), dataIndex: 'fileName', key: 'fileName', ellipsis: true },
    {
      title: t('doc.fileSize'),
      dataIndex: 'fileSize',
      key: 'fileSize',
      width: 90,
      render: (value?: number) => formatFileSize(value),
    },
    {
      title: t('doc.source'),
      dataIndex: 'source',
      key: 'source',
      width: 80,
      render: (value: string) => {
        const key = SOURCE_LABEL_KEYS[value];
        return key ? t(key) : value;
      },
    },
    { title: t('doc.changeNote'), dataIndex: 'changeNote', key: 'changeNote', ellipsis: true },
    {
      title: t('common.createTime'),
      dataIndex: 'createTime',
      key: 'createTime',
      width: 170,
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 180,
      render: (_, record) => (
        <Space size={4}>
          {hasPermission('sys:pdm:doc:download') ? (
            <Button
              type="link"
              size="small"
              loading={actingId === record.id}
              onClick={() => void handleDownload(record)}
            >
              {t('common.download')}
            </Button>
          ) : null}
          {record.status === 'DRAFT' && hasPermission('sys:pdm:doc:release') ? (
            <Button
              type="link"
              size="small"
              loading={actingId === record.id}
              onClick={() => void handleRelease(record)}
            >
              {t('doc.publish')}
            </Button>
          ) : null}
          {record.status !== 'DRAFT' && hasPermission('sys:pdm:doc:rollback') ? (
            <Button
              type="link"
              size="small"
              loading={actingId === record.id}
              onClick={() => void handleRollback(record)}
            >
              {t('doc.rollback')}
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <Drawer
      open={open}
      title={document ? t('doc.versionHistoryOf', { no: document.docNo }) : t('doc.versionHistory')}
      width={900}
      onClose={onClose}
    >
      <Table<PdmDocumentVersion>
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={versions}
        pagination={false}
        scroll={{ x: 800 }}
      />
    </Drawer>
  );
}
