// 我的作品：短视频 / 视频分页，编辑元数据、发布 / 下架、删除

import {
  Alert,
  App,
  Button,
  Form,
  Input,
  InputNumber,
  Popconfirm,
  Result,
  Select,
  Space,
  Tabs,
  Tooltip,
  Typography,
} from 'antd';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FormModal, ProTable, SearchForm, type ProTableRef } from '@bluewhale/whale-ui';
import {
  deleteShortVideo,
  deleteVideo,
  fetchCategories,
  fetchMyShorts,
  fetchMyVideos,
  fetchOwnerContent,
  fetchSeriesPage,
  fetchTags,
  offlineShortVideo,
  offlineVideo,
  publishShortVideo,
  publishVideo,
  updateShortVideo,
  updateVideo,
  type CategoryView,
  type ContentEditView,
  type ContentVisibility,
  type OwnerContentView,
  type PageQuery,
  type PublishState,
  type SeriesView,
  type TagView,
} from '../api/video';
import { hasPermission } from '../api/client';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';
import {
  formatCount,
  formatDateTime,
  formatDuration,
  renderCopyrightState,
  renderPublishState,
  renderVisibility,
} from '../utils/videoDisplay';

type MineType = 'SHORT_VIDEO' | 'VIDEO';

interface EditFormValues {
  title: string;
  subtitle?: string;
  description?: string;
  categoryId?: number;
  seriesId?: number;
  episodeNo?: number;
  tagIds?: number[];
  visibility: ContentVisibility;
}

/** 选项只存词条键，渲染时现翻 */
const VISIBILITY_KEYS = [
  { value: 'PUBLIC', key: 'enum.public' },
  { value: 'PRIVATE', key: 'enum.private' },
] as const;

const PUBLISH_STATE_KEYS = [
  { value: 'DRAFT', key: 'enum.draft' },
  { value: 'PUBLISHED', key: 'enum.published' },
  { value: 'OFFLINE', key: 'enum.offline' },
] as const;

export default function MinePage() {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const { t } = useI18n();
  const tableRef = useRef<ProTableRef>(null);
  const [editForm] = Form.useForm<EditFormValues>();

  const canUpload = hasPermission('sys:video:upload');
  const [contentType, setContentType] = useState<MineType>('SHORT_VIDEO');
  const [keyword, setKeyword] = useState<string | undefined>(undefined);
  const [visibility, setVisibility] = useState<ContentVisibility | undefined>(undefined);
  const [publishState, setPublishState] = useState<PublishState | undefined>(undefined);

  const [categories, setCategories] = useState<CategoryView[]>([]);
  const [tags, setTags] = useState<TagView[]>([]);
  const [seriesList, setSeriesList] = useState<SeriesView[]>([]);
  const [editing, setEditing] = useState<ContentEditView | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  const visibilityOptions = VISIBILITY_KEYS.map((item) => ({
    value: item.value,
    label: t(item.key),
  }));
  const publishStateOptions = PUBLISH_STATE_KEYS.map((item) => ({
    value: item.value,
    label: t(item.key),
  }));

  useEffect(() => {
    if (!canUpload) {
      return;
    }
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

  const request = (query: PageQuery) =>
    contentType === 'SHORT_VIDEO' ? fetchMyShorts(query) : fetchMyVideos(query);

  const openEdit = async (row: OwnerContentView) => {
    try {
      const data = await fetchOwnerContent(row.id, contentType);
      setEditing(data);
      setEditOpen(true);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('runtime.workDetailLoadFailed'));
    }
  };

  const handleSave = async (values: EditFormValues) => {
    if (!editing?.videoFileId) {
      message.error(t('runtime.missingVideoFileId'));
      throw new Error(t('runtime.missingVideoFileIdShort'));
    }
    const input = {
      videoFileId: editing.videoFileId,
      coverFileId: editing.coverFileId,
      title: values.title,
      subtitle: values.subtitle || undefined,
      description: values.description || undefined,
      durationMs: editing.durationMs,
      width: editing.width,
      height: editing.height,
      sizeBytes: editing.sizeBytes,
      categoryId: values.categoryId,
      seriesId: contentType === 'VIDEO' ? (values.seriesId ?? 0) : 0,
      episodeNo: contentType === 'VIDEO' && values.seriesId ? values.episodeNo : 0,
      tagIds: values.tagIds?.length ? values.tagIds : undefined,
      visibility: values.visibility,
      source: editing.source,
      publishNow: false,
    };
    try {
      if (contentType === 'SHORT_VIDEO') {
        await updateShortVideo(editing.id, input);
      } else {
        await updateVideo(editing.id, input);
      }
      message.success(t('runtime.workUpdated'));
      setEditOpen(false);
      tableRef.current?.reload();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('runtime.workUpdateFailed'));
      throw error;
    }
  };

  const handlePublishToggle = async (row: OwnerContentView, publish: boolean) => {
    try {
      if (contentType === 'SHORT_VIDEO') {
        await (publish ? publishShortVideo(row.id) : offlineShortVideo(row.id));
      } else {
        await (publish ? publishVideo(row.id) : offlineVideo(row.id));
      }
      message.success(publish ? t('runtime.workPublished') : t('runtime.workOfflined'));
      tableRef.current?.reload();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('runtime.operationFailed'));
    }
  };

  const handleDelete = async (row: OwnerContentView) => {
    try {
      await (contentType === 'SHORT_VIDEO' ? deleteShortVideo(row.id) : deleteVideo(row.id));
      message.success(t('runtime.workDeleted'));
      tableRef.current?.reload();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('runtime.deleteFailed'));
    }
  };

  if (!canUpload) {
    return (
      <Result
        status="403"
        title={t('shell.noManagePermission')}
        subTitle={t('shell.managePermissionHint')}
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

  // 当前作品所属系列可能已下架而不在可选列表中，仍需回填展示
  const seriesOptions = seriesList.map((item) => ({
    value: item.id,
    label: t('upload.seriesOption', { title: item.title, count: item.episodeCount }),
  }));
  if (
    editing?.seriesId &&
    editing.seriesId > 0 &&
    !seriesList.some((item) => item.id === editing.seriesId)
  ) {
    seriesOptions.unshift({
      value: editing.seriesId,
      label: t('common.seriesFallback', { id: editing.seriesId }),
    });
  }

  return (
    <>
      <Tabs
        activeKey={contentType}
        onChange={(key) => setContentType(key as MineType)}
        items={[
          { key: 'SHORT_VIDEO', label: t('mine.myShorts') },
          { key: 'VIDEO', label: t('mine.myVideos') },
        ]}
      />
      <ProTable<OwnerContentView, PageQuery>
        key={contentType}
        ref={tableRef}
        rowKey="id"
        title={contentType === 'SHORT_VIDEO' ? t('mine.myShorts') : t('mine.myVideos')}
        request={request}
        params={{ keyword, visibility, publishState }}
        onError={(error) =>
          message.error(error instanceof Error ? error.message : t('runtime.workLoadFailed'))
        }
        search={
          <SearchForm
            items={[
              {
                name: 'keyword',
                label: t('mine.keyword'),
                element: <Input allowClear placeholder={t('mine.keywordPlaceholder')} />,
              },
              {
                name: 'visibility',
                label: t('common.visibility'),
                element: (
                  <Select
                    allowClear
                    placeholder={t('mine.selectAll')}
                    style={{ width: 120 }}
                    options={visibilityOptions}
                  />
                ),
              },
              {
                name: 'publishState',
                label: t('common.status'),
                element: (
                  <Select
                    allowClear
                    placeholder={t('mine.selectAll')}
                    style={{ width: 120 }}
                    options={publishStateOptions}
                  />
                ),
              },
            ]}
            onSearch={(values) => {
              setKeyword((values.keyword as string) || undefined);
              setVisibility((values.visibility as ContentVisibility) || undefined);
              setPublishState((values.publishState as PublishState) || undefined);
            }}
            onReset={() => {
              setKeyword(undefined);
              setVisibility(undefined);
              setPublishState(undefined);
            }}
          />
        }
        toolbar={
          <Button type="primary" onClick={() => navigate('/upload')}>
            {t('mine.uploadNew')}
          </Button>
        }
        columns={[
          {
            title: t('mine.colWork'),
            dataIndex: 'title',
            render: (value: string, row) => (
              <Space direction="vertical" size={0}>
                <Typography.Text strong>{value}</Typography.Text>
                {row.subtitle ? (
                  <Typography.Text type="secondary">{row.subtitle}</Typography.Text>
                ) : null}
                {row.seriesId && row.seriesId > 0 ? (
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {t('mine.seriesEpisode', { id: row.seriesId, no: row.episodeNo || 1 })}
                  </Typography.Text>
                ) : null}
              </Space>
            ),
          },
          {
            title: t('mine.colVisibility'),
            dataIndex: 'visibility',
            width: 90,
            render: (value: ContentVisibility | undefined) => renderVisibility(value),
          },
          {
            title: t('mine.colStatus'),
            dataIndex: 'publishState',
            width: 100,
            render: (value: PublishState | undefined) => renderPublishState(value),
          },
          {
            title: t('mine.colCopyright'),
            dataIndex: 'copyrightState',
            width: 110,
            render: (value, row) => renderCopyrightState(value, row.takedownReason),
          },
          {
            title: t('mine.colDuration'),
            dataIndex: 'durationMs',
            width: 90,
            render: (value: number | undefined) => formatDuration(value),
          },
          {
            title: t('mine.colCounts'),
            key: 'counts',
            width: 120,
            render: (_, row) => `${formatCount(row.playCount)} / ${formatCount(row.likeCount)}`,
          },
          {
            title: t('mine.colCreateTime'),
            dataIndex: 'createTime',
            width: 150,
            render: (value: string | undefined) => formatDateTime(value),
          },
          {
            title: t('mine.colAction'),
            key: 'action',
            width: 260,
            render: (_, row) => (
              <Space size={4} wrap>
                {contentType === 'SHORT_VIDEO' ? (
                  <Button type="link" size="small" onClick={() => navigate(`/shorts/${row.id}`)}>
                    {t('mine.detail')}
                  </Button>
                ) : null}
                <Button type="link" size="small" onClick={() => void openEdit(row)}>
                  {t('common.edit')}
                </Button>
                {row.publishState === 'PUBLISHED' ? (
                  <Button
                    type="link"
                    size="small"
                    onClick={() => void handlePublishToggle(row, false)}
                  >
                    {t('mine.offline')}
                  </Button>
                ) : (
                  <Button
                    type="link"
                    size="small"
                    onClick={() => void handlePublishToggle(row, true)}
                  >
                    {t('mine.publish')}
                  </Button>
                )}
                <Popconfirm
                  title={t('runtime.confirmDeleteWork')}
                  onConfirm={() => void handleDelete(row)}
                >
                  <Button type="link" size="small" danger>
                    {t('common.delete')}
                  </Button>
                </Popconfirm>
              </Space>
            ),
          },
        ]}
        scroll={{ x: 960 }}
      />

      <Alert
        style={{ marginTop: 16 }}
        type="info"
        showIcon
        message={t('mine.declareInfo')}
        description={
          <span>
            {t('mine.declareDesc')}
            {editing?.takedownReason
              ? t('mine.takedownReason', { reason: editing.takedownReason })
              : ''}
          </span>
        }
      />

      <FormModal<EditFormValues>
        open={editOpen}
        title={
          editing ? t('mine.editWorkTitle', { title: editing.title ?? '' }) : t('mine.editWork')
        }
        form={editForm}
        width={640}
        initialValues={{
          title: editing?.title,
          subtitle: editing?.subtitle,
          description: editing?.description,
          categoryId: editing?.categoryId,
          seriesId: editing?.seriesId && editing.seriesId > 0 ? editing.seriesId : undefined,
          episodeNo: editing?.episodeNo && editing.episodeNo > 0 ? editing.episodeNo : undefined,
          tagIds: editing?.tagIds,
          visibility: editing?.visibility ?? 'PUBLIC',
        }}
        onOk={handleSave}
        onCancel={() => setEditOpen(false)}
      >
        <Form.Item
          name="title"
          label={t('common.title')}
          rules={[{ required: true, message: t('upload.enterTitle') }]}
        >
          <Input maxLength={200} showCount />
        </Form.Item>
        <Form.Item name="subtitle" label={t('common.subtitle')}>
          <Input maxLength={200} />
        </Form.Item>
        <Form.Item name="description" label={t('common.description')}>
          <Input.TextArea maxLength={2000} showCount autoSize={{ minRows: 3, maxRows: 6 }} />
        </Form.Item>
        <Form.Item name="categoryId" label={t('common.category')}>
          <Select allowClear placeholder={t('upload.selectCategory')} options={categoryOptions} />
        </Form.Item>
        {contentType === 'VIDEO' ? (
          <>
            <Form.Item name="seriesId" label={t('upload.series')}>
              <Select allowClear placeholder={t('upload.noSeries')} options={seriesOptions} />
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
          <Select options={visibilityOptions} />
        </Form.Item>
        {editing?.publishState === 'PUBLISHED' ? (
          <Tooltip title={t('mine.publishedHint')}>
            <Typography.Text type="secondary">{t('mine.currentPublished')}</Typography.Text>
          </Tooltip>
        ) : null}
      </FormModal>
    </>
  );
}
