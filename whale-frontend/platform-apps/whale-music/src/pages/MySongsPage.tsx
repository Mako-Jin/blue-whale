// 我的作品：公开 / 自听筛选、编辑与删除（含自听作品，列表返回运营视图便于回填）
// 版权下架作品由上传者本人在此处提交申诉（POST /music/song/{id}/appeal）

import {
  App,
  Button,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Tag,
  Tooltip,
  type TableProps,
} from 'antd';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FormModal, ProTable, SearchForm, type ProTableRef } from '@bluewhale/whale-ui';
import {
  deleteMySong,
  listTags,
  pageAlbums,
  pageArtists,
  pageMySongs,
  submitAppeal,
  updateMySong,
  type AlbumView,
  type ArtistView,
  type SongQuery,
  type SongView,
  type SongVisibility,
  type TagView,
} from '../api/music';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';
import {
  LANGUAGE_OPTIONS,
  SONG_VISIBILITY_EDIT_OPTIONS,
  SONG_VISIBILITY_OPTIONS,
} from '../utils/enumOptions';
import {
  formatDuration,
  renderCopyrightState,
  renderPublishState,
  renderTags,
  renderVisibility,
} from '../utils/musicDisplay';

interface EditFormValues {
  title: string;
  subtitle?: string;
  artistId: number;
  albumId?: number;
  language?: string;
  visibility: SongVisibility;
  tagIds?: number[];
  lyricText?: string;
}

export default function MySongsPage() {
  const { t } = useI18n();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const tableRef = useRef<ProTableRef>(null);
  const [editForm] = Form.useForm<EditFormValues>();

  const [keyword, setKeyword] = useState<string | undefined>(undefined);
  const [visibility, setVisibility] = useState<SongVisibility | undefined>(undefined);

  const [artists, setArtists] = useState<ArtistView[]>([]);
  const [albums, setAlbums] = useState<AlbumView[]>([]);
  const [tags, setTags] = useState<TagView[]>([]);

  const [editing, setEditing] = useState<SongView | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  const [appealTarget, setAppealTarget] = useState<SongView | null>(null);
  const [appealReason, setAppealReason] = useState('');
  const [appealSubmitting, setAppealSubmitting] = useState(false);

  useEffect(() => {
    pageArtists({ current: 1, size: 200 })
      .then((result) => setArtists(result.records))
      .catch((error) =>
        message.error(error instanceof Error ? error.message : t('runtime.artistsLoadFailed')),
      );
    pageAlbums({ current: 1, size: 200 })
      .then((result) => setAlbums(result.records))
      .catch((error) =>
        message.error(error instanceof Error ? error.message : t('runtime.albumsLoadFailed')),
      );
    listTags()
      .then(setTags)
      .catch((error) =>
        message.error(error instanceof Error ? error.message : t('runtime.tagsLoadFailed')),
      );
  }, [message, t]);

  const artistName = (artistId?: number) =>
    artists.find((item) => item.id === artistId)?.name ?? '-';

  const openEdit = (row: SongView) => {
    setEditing(row);
    setEditOpen(true);
  };

  const handleSave = async (values: EditFormValues) => {
    if (!editing) {
      return;
    }
    if (!editing.audioFileId) {
      message.error(t('runtime.audioFileMissing'));
      return;
    }
    try {
      await updateMySong(editing.id, {
        artistId: values.artistId,
        albumId: values.albumId,
        title: values.title,
        subtitle: values.subtitle || undefined,
        language: values.language || undefined,
        visibility: values.visibility,
        tagIds: values.tagIds?.length ? values.tagIds : undefined,
        lyricText: values.lyricText || undefined,
        audioFileId: editing.audioFileId,
        coverFileId: editing.coverFileId,
        durationMs: editing.durationMs,
      });
      message.success(t('runtime.songUpdated'));
      setEditOpen(false);
      tableRef.current?.reload();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('runtime.updateFailed'));
      throw error;
    }
  };

  const handleDelete = async (row: SongView) => {
    try {
      await deleteMySong(row.id);
      message.success(t('runtime.songDeleted'));
      tableRef.current?.reload();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('runtime.deleteFailed'));
    }
  };

  const openAppeal = (row: SongView) => {
    setAppealTarget(row);
    setAppealReason('');
  };

  const handleAppealSubmit = async () => {
    if (!appealTarget) {
      return;
    }
    const reason = appealReason.trim();
    if (!reason) {
      message.warning(t('runtime.appealRequired'));
      return;
    }
    setAppealSubmitting(true);
    try {
      await submitAppeal(appealTarget.id, reason);
      message.success(t('runtime.appealSubmitted'));
      setAppealTarget(null);
      setAppealReason('');
      tableRef.current?.reload();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('runtime.appealFailed'));
    } finally {
      setAppealSubmitting(false);
    }
  };

  const columns: TableProps<SongView>['columns'] = [
    {
      title: t('common.song'),
      dataIndex: 'title',
      render: (value: string, row) => (
        <div className="music-song-title">
          <span>{value}</span>
          {row.subtitle && <span className="music-song-subtitle">{row.subtitle}</span>}
        </div>
      ),
    },
    {
      title: t('common.artist'),
      dataIndex: 'artistId',
      width: 140,
      render: (value: number | undefined) => artistName(value),
    },
    {
      title: t('common.visibility'),
      dataIndex: 'visibility',
      width: 90,
      render: (value: SongVisibility | undefined) => renderVisibility(value),
    },
    {
      title: t('common.status'),
      dataIndex: 'publishState',
      width: 100,
      render: (value: SongView['publishState']) => renderPublishState(value),
    },
    {
      title: t('mine.colCopyright'),
      dataIndex: 'copyrightState',
      width: 110,
      render: (value: SongView['copyrightState'], row) =>
        row.takedownReason ? (
          <Tooltip title={t('mine.takedownReason', { reason: row.takedownReason })}>
            {renderCopyrightState(value)}
          </Tooltip>
        ) : (
          renderCopyrightState(value)
        ),
    },
    {
      title: t('common.duration'),
      dataIndex: 'durationMs',
      width: 90,
      render: (value: number | undefined) => formatDuration(value),
    },
    {
      title: t('common.playCount'),
      dataIndex: 'playCount',
      width: 80,
      render: (value: number | undefined) => value ?? 0,
    },
    {
      title: t('common.tags'),
      dataIndex: 'tags',
      render: (value: TagView[] | undefined) => renderTags(value),
    },
    {
      title: t('common.action'),
      key: 'action',
      width: 200,
      render: (_, row) => (
        <Space size={4}>
          {row.publishState === 'PUBLISHED' && row.visibility === 'PUBLIC' && (
            <a onClick={() => navigate(`/song/${row.id}`)}>{t('common.viewDetail')}</a>
          )}
          {row.copyrightState === 'TAKEDOWN' && (
            <Button type="link" size="small" onClick={() => openAppeal(row)}>
              {t('mine.appeal')}
            </Button>
          )}
          <Button type="link" size="small" onClick={() => openEdit(row)}>
            {t('common.edit')}
          </Button>
          <Popconfirm title={t('mine.confirmDelete')} onConfirm={() => void handleDelete(row)}>
            <Button type="link" size="small" danger>
              {t('common.delete')}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const watchedArtistId = Form.useWatch('artistId', editForm);
  const albumOptions = albums
    .filter((album) =>
      (watchedArtistId ?? editing?.artistId)
        ? album.artistId === (watchedArtistId ?? editing?.artistId)
        : true,
    )
    .map((album) => ({ value: album.id, label: album.title }));

  return (
    <>
      <ProTable<SongView, SongQuery>
        ref={tableRef}
        rowKey="id"
        title={t('mine.title')}
        columns={columns}
        request={async (params) => {
          const result = await pageMySongs(params);
          return result;
        }}
        params={{ keyword, visibility }}
        onError={(error) =>
          message.error(error instanceof Error ? error.message : t('runtime.songLoadFailed'))
        }
        search={
          <SearchForm
            items={[
              {
                name: 'keyword',
                label: t('common.keyword'),
                element: <Input allowClear placeholder={t('library.keywordPlaceholder')} />,
              },
              {
                name: 'visibility',
                label: t('common.visibility'),
                element: (
                  <Select
                    allowClear
                    placeholder={t('library.tagPlaceholder')}
                    style={{ width: 120 }}
                    options={SONG_VISIBILITY_OPTIONS.map((item) => ({
                      value: item.value,
                      label: t(item.key),
                    }))}
                  />
                ),
              },
            ]}
            onSearch={(values) => {
              setKeyword((values.keyword as string) || undefined);
              setVisibility((values.visibility as SongVisibility) || undefined);
            }}
            onReset={() => {
              setKeyword(undefined);
              setVisibility(undefined);
            }}
          />
        }
        toolbar={
          <Button type="primary" onClick={() => navigate('/upload')}>
            {t('mine.uploadNew')}
          </Button>
        }
      />

      <FormModal<EditFormValues>
        open={editOpen}
        title={editing ? t('mine.editTitle', { title: editing.title }) : t('mine.title')}
        form={editForm}
        width={640}
        initialValues={{
          title: editing?.title,
          subtitle: editing?.subtitle,
          artistId: editing?.artistId,
          albumId: editing?.albumId,
          language: editing?.language,
          visibility: editing?.visibility ?? 'PUBLIC',
          tagIds: editing?.tags?.map((tag) => tag.id),
          lyricText: editing?.lyricText,
        }}
        onOk={handleSave}
        onCancel={() => setEditOpen(false)}
      >
        <Form.Item
          name="title"
          label={t('common.songTitle')}
          rules={[{ required: true, message: t('upload.titleRequired') }]}
        >
          <Input maxLength={120} showCount />
        </Form.Item>
        <Form.Item name="subtitle" label={t('common.subtitle')}>
          <Input maxLength={200} />
        </Form.Item>
        <Form.Item
          name="artistId"
          label={t('common.artist')}
          rules={[{ required: true, message: t('upload.artistRequired') }]}
        >
          <Select
            showSearch
            optionFilterProp="label"
            options={artists.map((artist) => ({ value: artist.id, label: artist.name }))}
          />
        </Form.Item>
        <Form.Item name="albumId" label={t('common.album')}>
          <Select allowClear options={albumOptions} placeholder={t('common.optional')} />
        </Form.Item>
        <Form.Item name="language" label={t('common.language')}>
          <Select
            allowClear
            options={LANGUAGE_OPTIONS.map((item) => ({ value: item.value, label: t(item.key) }))}
            placeholder={t('common.optional')}
          />
        </Form.Item>
        <Form.Item
          name="visibility"
          label={t('common.visibility')}
          rules={[{ required: true, message: t('upload.visibilityRequired') }]}
        >
          <Select
            options={SONG_VISIBILITY_EDIT_OPTIONS.map((item) => ({
              value: item.value,
              label: t(item.key),
            }))}
          />
        </Form.Item>
        <Form.Item name="tagIds" label={t('common.tags')}>
          <Select
            mode="multiple"
            allowClear
            maxCount={5}
            options={tags.map((tag) => ({ value: tag.id, label: tag.name }))}
          />
        </Form.Item>
        <Form.Item name="lyricText" label={t('upload.lyricLabel')}>
          <Input.TextArea rows={4} maxLength={5000} showCount />
        </Form.Item>
        {editing?.visibility === 'PRIVATE' && (
          <Tag color="orange">{t('mine.privateHint')}</Tag>
        )}
      </FormModal>

      <Modal
        open={appealTarget !== null}
        title={
          appealTarget ? t('mine.appealTitle', { title: appealTarget.title }) : t('mine.appeal')
        }
        okText={t('mine.appealSubmit')}
        cancelText={t('common.cancel')}
        confirmLoading={appealSubmitting}
        onOk={() => void handleAppealSubmit()}
        onCancel={() => setAppealTarget(null)}
        destroyOnHidden
      >
        <Space direction="vertical" size={8} style={{ width: '100%' }}>
          {appealTarget?.takedownReason && (
            <Tag color="red">
              {t('mine.takedownReason', { reason: appealTarget.takedownReason })}
            </Tag>
          )}
          <Input.TextArea
            value={appealReason}
            onChange={(event) => setAppealReason(event.target.value)}
            rows={5}
            maxLength={500}
            showCount
            placeholder={t('mine.appealPlaceholder')}
          />
          <Tag color="gold">{tt('mine.appealNote')}</Tag>
        </Space>
      </Modal>
    </>
  );
}
