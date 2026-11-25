// 在线预览：原生 PDF/图片/STL/glTF 直接查看，需转换的格式给出可诊断原因并可重试
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Radio,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import {
  createPreview,
  downloadPreviewContent,
  pagePreviewJobs,
  retryPreview,
  type PreviewJob,
  type PreviewStatus,
  type PreviewType,
} from '../../api/collab';
import {
  listVersions,
  pageDocuments,
  type PdmDocument,
  type PdmDocumentVersion,
} from '../../api/document';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';
import { tt } from '../../i18n/t';

/** 预览状态 → 颜色 + 词条键（模块级只存键，渲染期现翻） */
const STATUS_META: Record<PreviewStatus, { labelKey: MessageKey; color: string }> = {
  PENDING: { labelKey: 'preview.statusPending', color: 'default' },
  RUNNING: { labelKey: 'preview.statusRunning', color: 'processing' },
  SUCCESS: { labelKey: 'preview.statusSuccess', color: 'green' },
  FAILED: { labelKey: 'preview.statusFailed', color: 'red' },
  UNSUPPORTED: { labelKey: 'preview.statusUnsupported', color: 'orange' },
};

export default function PreviewCenter() {
  const { t } = useI18n();
  const [documents, setDocuments] = useState<PdmDocument[]>([]);
  const [documentId, setDocumentId] = useState<number | undefined>();
  const [versions, setVersions] = useState<PdmDocumentVersion[]>([]);
  const [versionId, setVersionId] = useState<number | undefined>();
  const [previewType, setPreviewType] = useState<PreviewType>('2D');
  const [job, setJob] = useState<PreviewJob | null>(null);
  const [contentUrl, setContentUrl] = useState<string | null>(null);
  const [contentType, setContentType] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [jobs, setJobs] = useState<PreviewJob[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(10);
  const [jobsLoading, setJobsLoading] = useState(false);

  const canCreate = hasPermission('sys:pdm:collab:preview:create');
  const canRetry = hasPermission('sys:pdm:collab:preview:retry');

  const loadDocuments = useCallback(async () => {
    try {
      const result = await pageDocuments({ current: 1, size: 100 });
      setDocuments(result.records);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('preview.docLoadFailed'));
    }
  }, []);

  const loadJobs = useCallback(async () => {
    setJobsLoading(true);
    try {
      const result = await pagePreviewJobs({ current, size, documentId, versionId });
      setJobs(result.records);
      setTotal(Number(result.total));
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('preview.jobLoadFailed'));
    } finally {
      setJobsLoading(false);
    }
  }, [current, size, documentId, versionId]);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  useEffect(() => {
    if (!documentId) {
      setVersions([]);
      setVersionId(undefined);
      return;
    }
    void listVersions(documentId)
      .then((list) => {
        setVersions(list);
        const released = list.find((version) => version.status === 'RELEASED') ?? list[0];
        setVersionId(released?.id);
      })
      .catch((error: unknown) => {
        message.error(error instanceof Error ? error.message : tt('preview.versionLoadFailed'));
      });
  }, [documentId]);

  useEffect(() => {
    if (!job || job.status !== 'SUCCESS') {
      setContentUrl(null);
      setContentType(job?.sourceContentType ?? null);
      return;
    }
    if (!job.viewerHint || job.viewerHint === 'STL' || job.viewerHint === 'GLTF') {
      setContentUrl(null);
      setContentType(job.sourceContentType ?? null);
      return;
    }
    let revoked = false;
    let url: string | null = null;
    void downloadPreviewContent(job.id)
      .then((result) => {
        if (revoked) {
          return;
        }
        url = URL.createObjectURL(result.blob);
        setContentUrl(url);
        setContentType(result.blob.type || job.sourceContentType || null);
      })
      .catch((error: unknown) => {
        message.error(error instanceof Error ? error.message : tt('preview.contentLoadFailed'));
      });
    return () => {
      revoked = true;
      if (url) {
        URL.revokeObjectURL(url);
      }
    };
  }, [job]);

  const documentOptions = useMemo(
    () =>
      documents.map((document) => ({
        value: document.id,
        label: `${document.docNo} ${document.title}`,
      })),
    [documents],
  );

  const versionOptions = useMemo(
    () =>
      versions.map((version) => ({
        value: version.id,
        label: `${version.versionNo} · ${version.fileName} (${version.status})`,
      })),
    [versions],
  );

  const onCreate = async () => {
    if (!documentId || !versionId) {
      message.warning(t('preview.selectFirst'));
      return;
    }
    setLoading(true);
    try {
      const created = await createPreview(documentId, versionId, previewType);
      setJob(created);
      message.success(t('preview.created'));
      await loadJobs();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('preview.createFailed'));
    } finally {
      setLoading(false);
    }
  };

  const onRetry = async (jobId: number) => {
    try {
      const retried = await retryPreview(jobId);
      setJob(retried);
      message.info(retried.lastError ?? t('preview.retried'));
      await loadJobs();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('preview.retryFailed'));
    }
  };

  const columns: TableProps<PreviewJob>['columns'] = [
    { title: t('preview.docId'), dataIndex: 'documentId', width: 100 },
    { title: t('preview.version'), dataIndex: 'versionNo', width: 100 },
    { title: t('common.type'), dataIndex: 'previewType', width: 80 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 110,
      render: (value: PreviewStatus) => (
        <Tag color={STATUS_META[value].color}>{t(STATUS_META[value].labelKey)}</Tag>
      ),
    },
    {
      title: t('preview.note'),
      dataIndex: 'lastError',
      ellipsis: true,
      render: (v: string) => v || '-',
    },
    { title: t('preview.retry'), dataIndex: 'retryCount', width: 70 },
    {
      title: t('common.actions'),
      width: 140,
      render: (_, row) => (
        <Space size={4}>
          {canRetry && row.status !== 'SUCCESS' ? (
            <Button type="link" size="small" onClick={() => void onRetry(row.id)}>
              {t('preview.retry')}
            </Button>
          ) : null}
          <Button type="link" size="small" onClick={() => setJob(row)}>
            {t('preview.view')}
          </Button>
        </Space>
      ),
    },
  ];

  const renderViewer = () => {
    if (!job) {
      return <Empty description={t('preview.selectHint')} />;
    }
    if (job.status === 'UNSUPPORTED' || job.status === 'FAILED') {
      return (
        <Alert
          type="warning"
          showIcon
          message={t('preview.cannotPreview')}
          description={job.lastError ?? t('preview.unknownReason')}
        />
      );
    }
    if (job.status !== 'SUCCESS') {
      return (
        <Alert
          type="info"
          showIcon
          message={t('preview.processing')}
          description={job.lastError ?? t('preview.retryLater')}
        />
      );
    }
    if (job.viewerHint === 'STL' || job.viewerHint === 'GLTF') {
      return (
        <Alert
          type="info"
          showIcon
          message={t('preview.nativeFormat', { hint: job.viewerHint })}
          description={t('preview.viewerNotReady')}
        />
      );
    }
    if (!contentUrl) {
      return <Empty description={t('preview.contentLoading')} />;
    }
    if (job.viewerHint === 'IMAGE') {
      return <img src={contentUrl} alt={job.sourceFileName} style={{ maxWidth: '100%' }} />;
    }
    return (
      <iframe
        title={job.sourceFileName ?? t('preview.pdfTitle')}
        src={contentUrl}
        style={{ width: '100%', height: 520, border: 'none' }}
      />
    );
  };

  return (
    <Row gutter={16}>
      <Col span={9}>
        <Card title={t('preview.createCard')}>
          <Space direction="vertical" style={{ width: '100%' }} size="middle">
            <Select
              showSearch
              allowClear
              optionFilterProp="label"
              placeholder={t('preview.selectDoc')}
              style={{ width: '100%' }}
              value={documentId}
              options={documentOptions}
              onChange={(value) => {
                setDocumentId(value);
                setJob(null);
              }}
            />
            <Select
              allowClear
              placeholder={t('preview.selectVersion')}
              style={{ width: '100%' }}
              value={versionId}
              options={versionOptions}
              onChange={setVersionId}
            />
            <Radio.Group
              value={previewType}
              onChange={(event) => setPreviewType(event.target.value)}
            >
              <Radio.Button value="2D">{t('preview.type2d')}</Radio.Button>
              <Radio.Button value="3D">{t('preview.type3d')}</Radio.Button>
            </Radio.Group>
            <Button
              type="primary"
              disabled={!canCreate}
              loading={loading}
              onClick={() => void onCreate()}
            >
              {t('preview.start')}
            </Button>
            {job ? (
              <Card size="small" title={t('preview.jobStatus')}>
                <Space direction="vertical" size={4}>
                  <Space>
                    <Tag color={STATUS_META[job.status].color}>
                      {t(STATUS_META[job.status].labelKey)}
                    </Tag>
                    <Typography.Text type="secondary">
                      {t('preview.retryTimes', { count: job.retryCount })}
                    </Typography.Text>
                  </Space>
                  {job.viewerHint ? (
                    <Typography.Text>
                      {t('preview.viewer', { hint: job.viewerHint })}
                    </Typography.Text>
                  ) : null}
                  {job.lastError ? (
                    <Typography.Text type="warning">{job.lastError}</Typography.Text>
                  ) : null}
                  {job.status !== 'SUCCESS' && canRetry ? (
                    <Button size="small" onClick={() => void onRetry(job.id)}>
                      {t('preview.retry')}
                    </Button>
                  ) : null}
                </Space>
              </Card>
            ) : null}
          </Space>
        </Card>
      </Col>
      <Col span={15}>
        <Card title={t('preview.viewCard')} style={{ marginBottom: 16 }}>
          {renderViewer()}
          {contentType ? (
            <Typography.Text type="secondary" style={{ display: 'block', marginTop: 8 }}>
              {t('preview.contentType', { type: contentType })}
            </Typography.Text>
          ) : null}
        </Card>
        <Card title={t('preview.recentJobs')}>
          <Table<PreviewJob>
            rowKey="id"
            size="small"
            loading={jobsLoading}
            columns={columns}
            dataSource={jobs}
            pagination={{
              current,
              pageSize: size,
              total,
              onChange: (page, pageSize) => {
                setCurrent(page);
                setSize(pageSize);
              },
            }}
          />
        </Card>
      </Col>
    </Row>
  );
}
