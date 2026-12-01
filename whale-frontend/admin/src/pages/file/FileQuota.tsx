// Quota usage (tenant administrator view): personal / tenant / bucket dimensions
// plus a per-bucket breakdown. Data comes from the three-dimension quota API.

import { App, Button, Card, Col, InputNumber, Row, Space, Table, Tag, type TableProps } from 'antd';
import { useEffect, useState } from 'react';
import { usePermission } from '@bluewhale/whale-ui';
import {
  getFileQuota,
  getFileQuotaBuckets,
  getFileQuotaSettings,
  saveFileQuotaSettings,
  type FileBucketQuotaVO,
  type FileQuotaVO,
} from '../../api/file';
import { useI18n } from '../../i18n';

/** Format bytes as B / KB / MB / GB (backend Long arrives as a string). */
function formatSize(size?: string | number): string {
  if (size === undefined || size === null) {
    return '-';
  }
  const bytes = typeof size === 'string' ? Number(size) : size;
  if (!Number.isFinite(bytes)) {
    return '-';
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  }
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export default function FileQuota() {
  const { message } = App.useApp();
  const { t } = useI18n();
  const { has } = usePermission();
  const canManage = has('sys:file:quota:manage');
  const [quota, setQuota] = useState<FileQuotaVO | undefined>(undefined);
  const [buckets, setBuckets] = useState<FileBucketQuotaVO[]>([]);
  const [tenantBytes, setTenantBytes] = useState<string>('0');
  const [bucketBytes, setBucketBytes] = useState<string>('0');
  const [override, setOverride] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);

  const load = () => {
    setLoading(true);
    Promise.all([getFileQuota(), getFileQuotaBuckets(), getFileQuotaSettings()])
      .then(([quotaResult, bucketResult, settings]) => {
        setQuota(quotaResult);
        setBuckets(bucketResult ?? []);
        setTenantBytes(settings?.tenantBytes ?? '0');
        setBucketBytes(settings?.bucketBytes ?? '0');
        setOverride(settings?.source === 'OVERRIDE');
      })
      .catch((error: unknown) => {
        message.error(error instanceof Error ? error.message : t('file.quota.loadFailed'));
      })
      .finally(() => setLoading(false));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveFileQuotaSettings({
        tenantBytes: String(tenantBytes),
        bucketBytes: String(bucketBytes),
      });
      message.success(t('file.quota.settings.saved'));
      load();
    } catch (error: unknown) {
      message.error(error instanceof Error ? error.message : t('file.quota.settings.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load only on first mount
  }, []);

  const dimensionText = (
    used?: string,
    limit?: string,
    remaining?: string,
    unlimited?: boolean,
  ): string => {
    if (unlimited) {
      return t('file.quota.unlimited', { used: formatSize(used) });
    }
    return t('file.quota.used', {
      used: formatSize(used),
      quota: formatSize(limit),
      remaining: formatSize(remaining),
    });
  };

  const columns: TableProps<FileBucketQuotaVO>['columns'] = [
    {
      title: t('file.quota.col.bucket'),
      dataIndex: 'bucket',
      render: (value: string | undefined) => value ?? '-',
    },
    {
      title: t('file.quota.col.used'),
      dataIndex: 'usedBytes',
      render: (value: string | undefined) => formatSize(value),
    },
    {
      title: t('file.quota.col.quota'),
      dataIndex: 'quotaBytes',
      render: (value: string | undefined, row) =>
        row.unlimited ? <Tag>{t('file.quota.tag.unlimited')}</Tag> : formatSize(value),
    },
    {
      title: t('file.quota.col.remaining'),
      dataIndex: 'remainingBytes',
      render: (value: string | undefined, row) => (row.unlimited ? '-' : formatSize(value)),
    },
  ];

  return (
    <>
      {canManage && (
        <Card
          size="small"
          style={{ marginBottom: 12 }}
          title={t('file.quota.settings.title')}
          extra={
            <Tag color={override ? 'blue' : undefined}>
              {t(
                override
                  ? 'file.quota.settings.source.override'
                  : 'file.quota.settings.source.global',
              )}
            </Tag>
          }
        >
          <Space wrap>
            <span>{t('file.quota.settings.tenant')}</span>
            <InputNumber
              min={0}
              value={Number(tenantBytes)}
              onChange={(value) => setTenantBytes(String(value ?? 0))}
            />
            <span>{t('file.quota.settings.bucket')}</span>
            <InputNumber
              min={0}
              value={Number(bucketBytes)}
              onChange={(value) => setBucketBytes(String(value ?? 0))}
            />
            <Button type="primary" loading={saving} onClick={() => void handleSave()}>
              {t('file.quota.settings.save')}
            </Button>
          </Space>
        </Card>
      )}
      <Row gutter={12} style={{ marginBottom: 12 }}>
        <Col span={8}>
          <Card size="small" title={t('file.quota.dim.user')} loading={loading}>
            {dimensionText(
              quota?.usedBytes,
              quota?.quotaBytes,
              quota?.remainingBytes,
              quota?.unlimited,
            )}
          </Card>
        </Col>
        <Col span={8}>
          <Card size="small" title={t('file.quota.dim.tenant')} loading={loading}>
            {dimensionText(
              quota?.tenantUsedBytes,
              quota?.tenantQuotaBytes,
              quota?.tenantRemainingBytes,
              quota?.tenantUnlimited,
            )}
          </Card>
        </Col>
        <Col span={8}>
          <Card size="small" title={t('file.quota.dim.bucket')} loading={loading}>
            {dimensionText(
              quota?.bucketUsedBytes,
              quota?.bucketQuotaBytes,
              quota?.bucketRemainingBytes,
              quota?.bucketUnlimited,
            )}
          </Card>
        </Col>
      </Row>
      <Table<FileBucketQuotaVO>
        rowKey={(row) => row.bucket ?? 'UNKNOWN'}
        title={() => t('file.quota.buckets.title')}
        columns={columns}
        dataSource={buckets}
        loading={loading}
        pagination={false}
        size="small"
        locale={{ emptyText: t('file.quota.buckets.empty') }}
      />
    </>
  );
}
