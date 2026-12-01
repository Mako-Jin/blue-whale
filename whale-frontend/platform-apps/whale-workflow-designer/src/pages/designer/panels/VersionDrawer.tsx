// 版本管理抽屉：版本快照列表（发布 / 迁移入口）+ 迁移运行中实例弹窗。
// 发布后回拉定义详情，交由页面 applyDefinition 同步画布与元信息。

import {
  Alert,
  App,
  Button,
  Drawer,
  Input,
  InputNumber,
  Modal,
  Space,
  Spin,
  Table,
  Tag,
  Typography,
  type TableProps,
} from 'antd';
import { useCallback, useEffect, useState } from 'react';
import {
  workflowApi,
  type DefinitionMigrationResult,
  type Id,
  type ProcessDefinition,
  type ProcessDefinitionVersion,
} from '../../../api/workflow';
import { useI18n } from '../../../i18n';
import { toMessage } from '../errors';

interface VersionDrawerProps {
  open: boolean;
  definitionId: Id | null;
  onClose: () => void;
  /** 发布成功后回传最新定义（由页面重置画布） */
  onPublished: (definition: ProcessDefinition) => void;
}

export default function VersionDrawer({
  open,
  definitionId,
  onClose,
  onPublished,
}: VersionDrawerProps) {
  const { message } = App.useApp();
  const { t } = useI18n();
  const [versionLoading, setVersionLoading] = useState(false);
  const [versions, setVersions] = useState<ProcessDefinitionVersion[]>([]);
  const [publishingVersion, setPublishingVersion] = useState<number | null>(null);

  const [migrateOpen, setMigrateOpen] = useState(false);
  const [migrateVersion, setMigrateVersion] = useState<number | null>(null);
  const [migrateIds, setMigrateIds] = useState('');
  const [migrating, setMigrating] = useState(false);
  const [migration, setMigration] = useState<DefinitionMigrationResult | null>(null);

  /** 拉取版本快照列表 */
  const loadVersions = useCallback(async () => {
    if (!definitionId) {
      return;
    }
    setVersionLoading(true);
    try {
      const result = await workflowApi.definitionVersions(definitionId);
      setVersions(result);
    } catch (error) {
      message.error(toMessage(error));
    } finally {
      setVersionLoading(false);
    }
  }, [definitionId, message]);

  // 打开抽屉时重置迁移状态并刷新版本列表
  useEffect(() => {
    if (!open) {
      return;
    }
    setMigration(null);
    setMigrateOpen(false);
    void loadVersions();
  }, [open, loadVersions]);

  /** 发布指定版本，并把最新定义交回页面同步画布 */
  const handlePublish = async (version: number) => {
    if (!definitionId) {
      return;
    }
    setPublishingVersion(version);
    try {
      await workflowApi.definitionPublish(definitionId, { version });
      message.success(t('runtime.versionPublished', { version }));
      await loadVersions();
      const definition = await workflowApi.definitionDetail(definitionId);
      onPublished(definition);
    } catch (error) {
      message.error(toMessage(error));
    } finally {
      setPublishingVersion(null);
    }
  };

  /** 打开迁移弹窗并预填目标版本 */
  const openMigrate = (version: number) => {
    setMigration(null);
    setMigrateVersion(version);
    setMigrateIds('');
    setMigrateOpen(true);
  };

  /** 迁移运行中实例到目标版本（实例 ID 保持字符串，避免雪花 ID 丢精度） */
  const handleMigrate = async () => {
    if (!definitionId) {
      return;
    }
    if (migrateVersion === null) {
      message.warning(t('runtime.migrateTargetRequired'));
      return;
    }
    const ids = migrateIds
      .split(/[\s,，]+/)
      .map((item) => item.trim())
      .filter(Boolean);
    setMigrating(true);
    try {
      const result = await workflowApi.definitionMigrate(definitionId, {
        targetVersion: migrateVersion,
        ...(ids.length > 0 ? { instanceIds: ids } : {}),
      });
      setMigration(result);
      message.success(
        t('runtime.migrateDone', {
          migrated: result.migrated,
          skipped: result.skipped,
          failed: result.failed,
        }),
      );
    } catch (error) {
      message.error(toMessage(error));
    } finally {
      setMigrating(false);
    }
  };

  const versionColumns: TableProps<ProcessDefinitionVersion>['columns'] = [
    {
      title: t('common.version'),
      dataIndex: 'version',
      width: 90,
      render: (version: number) => <Tag color="blue">v{version}</Tag>,
    },
    {
      title: t('common.status'),
      dataIndex: 'publishStatus',
      width: 100,
      render: (status?: number | null) =>
        status === 1 ? (
          <Tag color="green">{t('enum.versionStatus.published')}</Tag>
        ) : (
          <Tag>{t('enum.versionStatus.draft')}</Tag>
        ),
    },
    {
      title: t('common.createTime'),
      dataIndex: 'createTime',
      render: (createTime?: string) => createTime ?? '-',
    },
    {
      title: t('common.action'),
      key: 'action',
      width: 140,
      render: (_, record) => (
        <Space size={4}>
          <Button
            type="link"
            size="small"
            loading={publishingVersion === record.version}
            onClick={() => void handlePublish(record.version)}
          >
            {t('panels.publish')}
          </Button>
          <Button type="link" size="small" onClick={() => openMigrate(record.version)}>
            {t('panels.migrate')}
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <>
      <Drawer
        title={t('panels.versionTitle')}
        width={640}
        open={open}
        onClose={onClose}
        extra={
          <Button size="small" onClick={() => void loadVersions()}>
            {t('common.refresh')}
          </Button>
        }
      >
        <Spin spinning={versionLoading}>
          <Space direction="vertical" style={{ width: '100%' }} size="middle">
            <Typography.Text type="secondary">{t('panels.versionHint')}</Typography.Text>
            <Table
              size="small"
              rowKey="id"
              dataSource={versions}
              columns={versionColumns}
              pagination={false}
              locale={{ emptyText: t('common.noVersions') }}
            />
          </Space>
        </Spin>
      </Drawer>

      <Modal
        title={t('panels.migrateTitle')}
        open={migrateOpen}
        okText={t('panels.startMigrate')}
        confirmLoading={migrating}
        onOk={() => void handleMigrate()}
        onCancel={() => setMigrateOpen(false)}
      >
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          <InputNumber
            min={1}
            precision={0}
            value={migrateVersion}
            onChange={(value) => setMigrateVersion(typeof value === 'number' ? value : null)}
          />
          <Input.TextArea
            rows={4}
            placeholder={t('panels.idPlaceholder')}
            value={migrateIds}
            onChange={(event) => setMigrateIds(event.target.value)}
          />
          <Typography.Text type="secondary">{t('panels.idHint')}</Typography.Text>
          {migration ? (
            <Alert
              type={migration.failed > 0 ? 'warning' : 'success'}
              showIcon
              message={t('runtime.migrateDone', {
                migrated: migration.migrated,
                skipped: migration.skipped,
                failed: migration.failed,
              })}
              description={
                migration.failures.length > 0 ? (
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {migration.failures.map((failure, index) => (
                      <li key={`${failure}-${index}`}>{failure}</li>
                    ))}
                  </ul>
                ) : undefined
              }
            />
          ) : null}
        </Space>
      </Modal>
    </>
  );
}
