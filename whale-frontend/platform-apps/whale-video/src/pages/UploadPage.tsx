// 上传中心：签署《内容合法与版权无争议声明》→ 分片上传视频 / 封面 → 填写元数据 → 提交（可立即发布）

import {
  Alert,
  App,
  Button,
  Card,
  Checkbox,
  Form,
  Input,
  InputNumber,
  Modal,
  Progress,
  Radio,
  Result,
  Select,
  Space,
  Typography,
  Upload,
} from 'antd';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  acceptDeclaration,
  createShortVideo,
  createVideo,
  fetchCategories,
  fetchDeclaration,
  fetchMeta,
  fetchSeriesPage,
  fetchTags,
  type CategoryView,
  type ContentSource,
  type ContentType,
  type ContentVisibility,
  type SeriesView,
  type TagView,
  type UploadDeclaration,
  type VideoMeta,
} from '../api/video';
import { hasPermission } from '../api/client';
import { readVideoMetadata, uploadFile, uploadVideoFile } from '../api/file';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';

/** 内容来源选项：只存词条键，渲染时现翻 */
const SOURCE_KEYS = [
  { value: 'ORIGINAL', key: 'enum.sourceOriginal' },
  { value: 'AUTHORIZED', key: 'enum.sourceAuthorized' },
  { value: 'ROYALTY_FREE', key: 'enum.sourceRoyaltyFree' },
] as const;

interface UploadFormValues {
  title: string;
  subtitle?: string;
  description?: string;
  categoryId?: number;
  seriesId?: number;
  episodeNo?: number;
  tagIds?: number[];
  visibility: ContentVisibility;
  publishNow: boolean;
}

/** 字节数格式化 */
function formatBytes(bytes?: number): string {
  if (!bytes) {
    return '-';
  }
  const gb = bytes / 1073741824;
  return gb >= 1 ? `${gb.toFixed(1)} GB` : `${Math.round(bytes / 1048576)} MB`;
}

export default function UploadPage() {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const { t } = useI18n();
  const [form] = Form.useForm<UploadFormValues>();

  const canUpload = hasPermission('sys:video:upload');
  const [meta, setMeta] = useState<VideoMeta | null>(null);
  const [declaration, setDeclaration] = useState<UploadDeclaration | null>(null);
  const [declarationOpen, setDeclarationOpen] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [contentSource, setContentSource] = useState<ContentSource>('ORIGINAL');

  const [contentType, setContentType] =
    useState<Extract<ContentType, 'SHORT_VIDEO' | 'VIDEO'>>('SHORT_VIDEO');
  const [categories, setCategories] = useState<CategoryView[]>([]);
  const [tags, setTags] = useState<TagView[]>([]);
  const [seriesList, setSeriesList] = useState<SeriesView[]>([]);

  const [videoFileId, setVideoFileId] = useState<number | undefined>(undefined);
  const [videoName, setVideoName] = useState('');
  const [durationMs, setDurationMs] = useState<number | undefined>(undefined);
  const [width, setWidth] = useState<number | undefined>(undefined);
  const [height, setHeight] = useState<number | undefined>(undefined);
  const [sizeBytes, setSizeBytes] = useState<number | undefined>(undefined);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);

  const [coverFileId, setCoverFileId] = useState<number | undefined>(undefined);
  const [coverName, setCoverName] = useState('');
  const [uploadingCover, setUploadingCover] = useState(false);

  const [submitting, setSubmitting] = useState(false);

  const sourceOptions = SOURCE_KEYS.map((item) => ({ value: item.value, label: t(item.key) }));

  useEffect(() => {
    if (!canUpload) {
      return;
    }
    fetchMeta()
      .then(setMeta)
      .catch((error) =>
        message.error(error instanceof Error ? error.message : tt('runtime.serviceInfoLoadFailed')),
      );
    fetchDeclaration()
      .then((status) => {
        setDeclaration(status);
        setContentSource(status.contentSource ?? 'ORIGINAL');
        if (!status.accepted) {
          setDeclarationOpen(true);
        }
      })
      .catch((error) =>
        message.error(error instanceof Error ? error.message : tt('runtime.declarationLoadFailed')),
      );
    fetchCategories()
      .then(setCategories)
      .catch((error) =>
        message.error(error instanceof Error ? error.message : tt('runtime.categoryLoadFailed')),
      );
    fetchTags()
      .then(setTags)
      .catch((error) =>
        message.error(error instanceof Error ? error.message : tt('runtime.tagLoadFailed')),
      );
    fetchSeriesPage({ size: 100 })
      .then((page) => setSeriesList(page.records))
      .catch(() => setSeriesList([]));
  }, [canUpload, message]);

  const handleAccept = async () => {
    if (!declaration) {
      return;
    }
    if (!agreed) {
      message.warning(t('runtime.declarationConfirmRequired'));
      return;
    }
    setAccepting(true);
    try {
      const status = await acceptDeclaration(declaration.version, contentSource);
      setDeclaration(status);
      setDeclarationOpen(false);
      message.success(t('runtime.declarationAccepted'));
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('runtime.declarationAcceptFailed'));
    } finally {
      setAccepting(false);
    }
  };

  const maxBytes = contentType === 'SHORT_VIDEO' ? meta?.shortMaxBytes : meta?.videoMaxBytes;

  const handleVideoSelect = async (file: File) => {
    if (maxBytes && file.size > maxBytes) {
      message.error(t('runtime.fileTooLarge', { size: formatBytes(maxBytes) }));
      return;
    }
    setUploadingVideo(true);
    setUploadPercent(0);
    try {
      const metadata = await readVideoMetadata(file);
      const uploaded = await uploadVideoFile(file, (uploadedBytes, totalBytes) => {
        setUploadPercent(
          totalBytes > 0 ? Math.min(Math.round((uploadedBytes / totalBytes) * 100), 99) : 0,
        );
      });
      setVideoFileId(uploaded.id);
      setVideoName(uploaded.originalName ?? file.name);
      setDurationMs(metadata.durationMs);
      setWidth(metadata.width);
      setHeight(metadata.height);
      setSizeBytes(uploaded.fileSize ?? file.size);
      setUploadPercent(100);
      message.success(t('runtime.videoUploaded'));
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('runtime.videoUploadFailed'));
      setUploadPercent(0);
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleCoverSelect = async (file: File) => {
    setUploadingCover(true);
    try {
      const uploaded = await uploadFile(file);
      setCoverFileId(uploaded.id);
      setCoverName(uploaded.originalName ?? file.name);
      message.success(t('runtime.coverUploaded'));
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('runtime.coverUploadFailed'));
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSubmit = async (values: UploadFormValues) => {
    if (!declaration?.accepted) {
      setDeclarationOpen(true);
      message.warning(t('runtime.declarationSignFirst'));
      return;
    }
    if (!videoFileId) {
      message.warning(t('runtime.videoUploadFirst'));
      return;
    }
    if (!durationMs) {
      message.warning(t('runtime.durationNotReady'));
      return;
    }
    setSubmitting(true);
    try {
      const input = {
        videoFileId,
        title: values.title,
        subtitle: values.subtitle || undefined,
        description: values.description || undefined,
        coverFileId,
        durationMs,
        width,
        height,
        sizeBytes,
        categoryId: values.categoryId,
        seriesId: contentType === 'VIDEO' ? values.seriesId : undefined,
        episodeNo: contentType === 'VIDEO' && values.seriesId ? values.episodeNo : undefined,
        tagIds: values.tagIds?.length ? values.tagIds : undefined,
        visibility: values.visibility,
        source: contentSource,
        publishNow: values.publishNow,
      };
      if (contentType === 'SHORT_VIDEO') {
        await createShortVideo(input);
      } else {
        await createVideo(input);
      }
      message.success(
        values.publishNow ? t('runtime.workPublishedAndUploaded') : t('runtime.workSavedAsDraft'),
      );
      form.resetFields();
      setVideoFileId(undefined);
      setVideoName('');
      setDurationMs(undefined);
      setWidth(undefined);
      setHeight(undefined);
      setSizeBytes(undefined);
      setUploadPercent(0);
      setCoverFileId(undefined);
      setCoverName('');
      navigate('/mine');
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('runtime.workSubmitFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  if (!canUpload) {
    return (
      <Result
        status="403"
        title={t('shell.noUploadPermission')}
        subTitle={t('shell.uploadPermissionHint')}
        extra={
          <Button type="primary" onClick={() => navigate('/home')}>
            {t('common.backHome')}
          </Button>
        }
      />
    );
  }

  const categoryOptions = categories
    .filter(
      (category) =>
        category.contentTypeScope === 'ALL' || category.contentTypeScope === contentType,
    )
    .map((category) => ({ value: category.id, label: category.name }));

  return (
    <div style={{ maxWidth: 880, margin: '0 auto' }}>
      <Card
        title={t('upload.title')}
        extra={
          declaration?.accepted ? (
            <Typography.Text type="secondary">
              {t('upload.declared', { version: declaration.version })}
            </Typography.Text>
          ) : (
            <Button size="small" danger onClick={() => setDeclarationOpen(true)}>
              {t('upload.declarePending')}
            </Button>
          )
        }
      >
        <Alert
          style={{ marginBottom: 16 }}
          type="warning"
          showIcon
          message={t('upload.declareRequired')}
          description={t('upload.declareDesc')}
        />
        {meta ? (
          <Typography.Paragraph type="secondary">
            {t('upload.formats', {
              types: meta.contentTypes.join(' / '),
              shortLimit: formatBytes(meta.shortMaxBytes),
              videoLimit: formatBytes(meta.videoMaxBytes),
              ttl: meta.playTicketTtlSeconds,
            })}
          </Typography.Paragraph>
        ) : null}

        <Form
          form={form}
          layout="vertical"
          initialValues={{ visibility: 'PUBLIC', publishNow: true }}
          onFinish={(values) => void handleSubmit(values)}
        >
          <Form.Item label={t('upload.contentType')} required>
            <Radio.Group
              value={contentType}
              onChange={(event) => setContentType(event.target.value as 'SHORT_VIDEO' | 'VIDEO')}
            >
              <Radio.Button value="SHORT_VIDEO">{t('enum.shortVideo')}</Radio.Button>
              <Radio.Button value="VIDEO">{t('enum.video')}</Radio.Button>
            </Radio.Group>
          </Form.Item>

          <Form.Item label={t('upload.videoFile')}>
            <Space direction="vertical" size={6} style={{ width: '100%' }}>
              <Space>
                <Upload
                  showUploadList={false}
                  accept="video/*"
                  beforeUpload={(file) => {
                    void handleVideoSelect(file);
                    return false;
                  }}
                >
                  <Button loading={uploadingVideo}>
                    {videoFileId ? t('upload.reuploadVideo') : t('upload.selectVideo')}
                  </Button>
                </Upload>
                {videoName ? (
                  <Typography.Text>
                    {videoName}
                    {durationMs ? `（${Math.round(durationMs / 1000)} ${t('upload.seconds')}` : ''}
                    {width && height ? `，${width}×${height}` : ''}
                    {durationMs ? '）' : ''}
                  </Typography.Text>
                ) : null}
              </Space>
              {uploadingVideo || uploadPercent > 0 ? (
                <Progress percent={uploadPercent} size="small" />
              ) : null}
            </Space>
          </Form.Item>

          <Form.Item label={t('upload.cover')}>
            <Space>
              <Upload
                showUploadList={false}
                accept="image/*"
                beforeUpload={(file) => {
                  void handleCoverSelect(file);
                  return false;
                }}
              >
                <Button loading={uploadingCover}>
                  {coverFileId ? t('upload.reuploadCover') : t('upload.selectCover')}
                </Button>
              </Upload>
              {coverName ? <Typography.Text>{coverName}</Typography.Text> : null}
            </Space>
          </Form.Item>

          <Form.Item
            name="title"
            label={t('common.title')}
            rules={[{ required: true, message: t('upload.enterTitle') }]}
          >
            <Input maxLength={200} showCount placeholder={t('upload.titlePlaceholder')} />
          </Form.Item>
          <Form.Item name="subtitle" label={t('common.subtitle')}>
            <Input maxLength={200} placeholder={t('upload.optional')} />
          </Form.Item>
          <Form.Item name="description" label={t('common.description')}>
            <Input.TextArea
              maxLength={2000}
              showCount
              autoSize={{ minRows: 3, maxRows: 6 }}
              placeholder={t('upload.descriptionPlaceholder')}
            />
          </Form.Item>
          <Form.Item name="categoryId" label={t('common.category')}>
            <Select allowClear placeholder={t('upload.selectCategory')} options={categoryOptions} />
          </Form.Item>
          {contentType === 'VIDEO' ? (
            <>
              <Form.Item
                name="seriesId"
                label={t('upload.series')}
                extra={seriesList.length === 0 ? t('upload.noSeriesHint') : undefined}
              >
                <Select
                  allowClear
                  placeholder={t('upload.noSeries')}
                  options={seriesList.map((item) => ({
                    value: item.id,
                    label: t('upload.seriesOption', {
                      title: item.title,
                      count: item.episodeCount,
                    }),
                  }))}
                />
              </Form.Item>
              <Form.Item
                noStyle
                shouldUpdate={(previous, next) => previous.seriesId !== next.seriesId}
              >
                {({ getFieldValue }) =>
                  getFieldValue('seriesId') ? (
                    <Form.Item
                      name="episodeNo"
                      label={t('upload.episodeNo')}
                      rules={[{ required: true, message: t('upload.enterEpisode') }]}
                    >
                      <InputNumber
                        min={1}
                        precision={0}
                        style={{ width: 160 }}
                        placeholder={t('upload.episodePlaceholder')}
                      />
                    </Form.Item>
                  ) : null
                }
              </Form.Item>
            </>
          ) : null}
          <Form.Item name="tagIds" label={t('common.tags')}>
            <Select
              mode="multiple"
              allowClear
              placeholder={t('upload.tagPlaceholder')}
              options={tags.map((tag) => ({ value: tag.id, label: tag.name }))}
            />
          </Form.Item>
          <Form.Item name="visibility" label={t('common.visibility')} rules={[{ required: true }]}>
            <Radio.Group>
              <Radio value="PUBLIC">{t('enum.publicScope')}</Radio>
              <Radio value="PRIVATE">{t('enum.privateScope')}</Radio>
            </Radio.Group>
          </Form.Item>
          <Form.Item label={t('upload.source')} required>
            <Select
              value={contentSource}
              onChange={(value) => setContentSource(value)}
              options={sourceOptions}
            />
          </Form.Item>
          <Form.Item name="publishNow" valuePropName="checked">
            <Checkbox>{t('upload.publishNow')}</Checkbox>
          </Form.Item>
          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit" loading={submitting}>
                {t('upload.submit')}
              </Button>
              <Button onClick={() => navigate('/mine')}>{t('upload.backMine')}</Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>

      <Modal
        title={declaration?.title ?? t('upload.declarationTitle')}
        open={declarationOpen}
        width={680}
        confirmLoading={accepting}
        onOk={() => void handleAccept()}
        onCancel={() => setDeclarationOpen(false)}
        okText={t('upload.confirmSign')}
        cancelText={t('upload.later')}
      >
        <Typography.Paragraph type="secondary">
          {t('upload.version', { version: declaration?.version ?? '-' })}
        </Typography.Paragraph>
        <div
          style={{
            maxHeight: 320,
            overflowY: 'auto',
            padding: 12,
            background: '#fafafa',
            whiteSpace: 'pre-wrap',
            lineHeight: 1.7,
          }}
        >
          {declaration?.text ?? t('upload.declarationLoading')}
        </div>
        <Select
          style={{ width: '100%', marginTop: 12 }}
          value={contentSource}
          onChange={(value) => setContentSource(value)}
          options={sourceOptions}
        />
        <Checkbox
          style={{ marginTop: 12 }}
          checked={agreed}
          onChange={(event) => setAgreed(event.target.checked)}
        >
          {t('upload.agreement')}
        </Checkbox>
      </Modal>
    </div>
  );
}
