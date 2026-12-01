// 文档中心首页：M1 骨架阶段展示服务连通性与功能开关，后续接入空间列表与工作台

import { useEffect, useState } from 'react';
import { Alert, Button, Card, Descriptions, Space, Spin, Tag, Typography } from 'antd';
import { docApi, type DocMeta } from '../api/doc';
import { hasPermission } from '../api/client';
import { useI18n } from '../i18n';

/** 字节数转可读文案 */
function formatBytes(bytes: number): string {
  if (bytes <= 0) {
    return '0 B';
  }
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

export default function DocHome() {
  const { t } = useI18n();
  const [meta, setMeta] = useState<DocMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    docApi
      .meta()
      .then((result) => {
        if (active) {
          setMeta(result);
          setError(null);
        }
      })
      .catch((reason: Error) => {
        if (active) {
          setError(reason.message);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div style={{ padding: 24, maxWidth: 960, margin: '0 auto' }}>
      <Space direction="vertical" size={16} style={{ width: '100%' }}>
        <div>
          <Typography.Title level={3} style={{ marginBottom: 4 }}>
            {t('shell.appTitle')}
          </Typography.Title>
          <Typography.Text type="secondary">{t('home.subtitle')}</Typography.Text>
        </div>

        {error ? (
          <Alert
            type="warning"
            showIcon
            message={t('home.serviceUnavailable')}
            description={t('home.serviceUnavailableHint', { error })}
          />
        ) : null}

        <Card
          title={t('home.serviceStatus')}
          extra={
            meta ? (
              <Tag color={meta.collabEnabled ? 'geekblue' : 'default'}>
                {meta.collabEnabled ? t('home.collabOn') : t('home.collabM2')}
              </Tag>
            ) : null
          }
        >
          <Spin spinning={loading}>
            {meta ? (
              <Descriptions
                column={{ xs: 1, sm: 2 }}
                size="small"
                items={[
                  { key: 'service', label: t('home.service'), children: meta.service },
                  { key: 'tenant', label: t('home.tenant'), children: meta.tenantId },
                  { key: 'user', label: t('home.currentUser'), children: meta.userId ?? '-' },
                  {
                    key: 'approval',
                    label: t('home.approval'),
                    children: meta.approvalEnabled ? t('home.enabled') : t('home.m3'),
                  },
                  {
                    key: 'content',
                    label: t('home.contentLimit'),
                    children: formatBytes(meta.contentMaxBytes),
                  },
                  {
                    key: 'attachment',
                    label: t('home.attachmentLimit'),
                    children: formatBytes(meta.attachmentMaxBytes),
                  },
                  { key: 'depth', label: t('home.maxDepth'), children: meta.maxDepth },
                  {
                    key: 'text',
                    label: t('home.textLimit'),
                    children: formatBytes(meta.contentTextMaxBytes),
                  },
                ]}
              />
            ) : (
              <Typography.Text type="secondary">
                {loading ? t('home.readingMeta') : t('home.noMeta')}
              </Typography.Text>
            )}
          </Spin>
        </Card>

        <Card title={t('home.upcoming')}>
          <Space direction="vertical" size={8}>
            <Typography.Text>{t('home.upcomingSpaces')}</Typography.Text>
            <Typography.Text>{t('home.upcomingWorkspace')}</Typography.Text>
            <Typography.Text>{t('home.upcomingEditor')}</Typography.Text>
            <Typography.Text>{t('home.upcomingMore')}</Typography.Text>
          </Space>
          <div style={{ marginTop: 16 }}>
            <Space>
              <Button type="primary" disabled={!hasPermission('sys:doc:space:add')}>
                {t('space.create')}
              </Button>
              <Typography.Text type="secondary">
                {hasPermission('sys:doc:space:add')
                  ? t('home.createLater')
                  : t('home.createDenied')}
              </Typography.Text>
            </Space>
          </div>
        </Card>
      </Space>
    </div>
  );
}
