// 歌单广场：公开歌单（含官方）与我的歌单，支持搜索、分页、新建 / 编辑 / 删除

import {
  App,
  Button,
  Form,
  Input,
  Popconfirm,
  Result,
  Select,
  Space,
  Tag,
  Tabs,
  Typography,
  type TableProps,
} from 'antd';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FormModal, ProTable, SearchForm, type ProTableRef } from '@bluewhale/whale-ui';
import { getCurrentUser, hasPermission } from '../api/client';
import {
  createPlaylist,
  deletePlaylist,
  pagePlaylists,
  updatePlaylist,
  type PlaylistQuery,
  type PlaylistView,
  type PlaylistVisibility,
} from '../api/music';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';
import { PLAYLIST_VISIBILITY_OPTIONS } from '../utils/enumOptions';

interface PlaylistFormValues {
  title: string;
  description?: string;
  visibility: PlaylistVisibility;
}

/** 歌单类型标签（模块级函数，用 tt() 现读语言） */
function renderPlaylistType(playlist: PlaylistView) {
  return playlist.playlistType === 'OFFICIAL' ? (
    <Tag color="blue">{tt('enum.playlistType.OFFICIAL')}</Tag>
  ) : (
    <Tag>{tt('enum.playlistType.USER')}</Tag>
  );
}

export default function PlaylistListPage() {
  const { t } = useI18n();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const tableRef = useRef<ProTableRef>(null);
  const [form] = Form.useForm<PlaylistFormValues>();

  const [mine, setMine] = useState(false);
  const [keyword, setKeyword] = useState<string | undefined>(undefined);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PlaylistView | null>(null);

  const canManage = hasPermission('sys:music:playlist:own');
  const currentUserId = getCurrentUser()?.userId;

  const isOwner = (row: PlaylistView) =>
    row.playlistType !== 'OFFICIAL' &&
    row.ownerId !== undefined &&
    currentUserId !== undefined &&
    String(row.ownerId) === String(currentUserId);

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (row: PlaylistView) => {
    setEditing(row);
    setModalOpen(true);
  };

  const handleSave = async (values: PlaylistFormValues) => {
    const payload = {
      title: values.title,
      description: values.description || undefined,
      visibility: values.visibility,
    };
    try {
      if (editing) {
        await updatePlaylist(editing.id, payload);
        message.success(t('runtime.playlistUpdated'));
      } else {
        await createPlaylist(payload);
        message.success(t('runtime.playlistCreated'));
      }
      setModalOpen(false);
      tableRef.current?.reload();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('runtime.playlistSaveFailed'));
      throw error;
    }
  };

  const handleDelete = async (row: PlaylistView) => {
    try {
      await deletePlaylist(row.id);
      message.success(t('runtime.playlistDeleted'));
      tableRef.current?.reload();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('runtime.playlistDeleteFailed'));
    }
  };

  if (!canManage) {
    return (
      <Result
        status="403"
        title={t('playlist.forbiddenTitle')}
        subTitle={t('playlist.forbiddenSub')}
        extra={
          <Button type="primary" onClick={() => navigate('/discover')}>
            {t('playlist.backToDiscover')}
          </Button>
        }
      />
    );
  }

  const columns: TableProps<PlaylistView>['columns'] = [
    {
      title: t('playlist.colTitle'),
      dataIndex: 'title',
      render: (value: string, row) => (
        <div className="music-song-title">
          <Typography.Link onClick={() => navigate(`/playlist/${row.id}`)}>{value}</Typography.Link>
          {row.description && <span className="music-song-subtitle">{row.description}</span>}
        </div>
      ),
    },
    {
      title: t('playlist.colType'),
      dataIndex: 'playlistType',
      width: 90,
      render: (_, row) => renderPlaylistType(row),
    },
    {
      title: t('common.visibility'),
      dataIndex: 'visibility',
      width: 100,
      render: (value: PlaylistVisibility | undefined) =>
        value === 'PRIVATE' ? (
          <Tag color="orange">{tt('enum.playlistVisibility.PRIVATE')}</Tag>
        ) : (
          <Tag color="blue">{tt('enum.playlistVisibility.PUBLIC')}</Tag>
        ),
    },
    {
      title: t('playlist.colSongCount'),
      dataIndex: 'songCount',
      width: 90,
      render: (value: number | undefined) => value ?? 0,
    },
    {
      title: t('common.playCount'),
      dataIndex: 'playCount',
      width: 90,
      render: (value: number | undefined) => value ?? 0,
    },
    {
      title: t('common.updateTime'),
      dataIndex: 'updateTime',
      width: 180,
      render: (value: string | undefined) => value ?? '-',
    },
    {
      title: t('common.action'),
      key: 'action',
      width: 150,
      render: (_, row) => (
        <Space size={4} wrap>
          <Button type="link" size="small" onClick={() => navigate(`/playlist/${row.id}`)}>
            {t('playlist.view')}
          </Button>
          {isOwner(row) && (
            <>
              <Button type="link" size="small" onClick={() => openEdit(row)}>
                {t('common.edit')}
              </Button>
              <Popconfirm
                title={t('playlist.confirmDelete')}
                onConfirm={() => void handleDelete(row)}
              >
                <Button type="link" size="small" danger>
                  {t('common.delete')}
                </Button>
              </Popconfirm>
            </>
          )}
        </Space>
      ),
    },
  ];

  return (
    <>
      <Tabs
        activeKey={mine ? 'mine' : 'all'}
        onChange={(key) => setMine(key === 'mine')}
        items={[
          { key: 'all', label: t('playlist.plaza') },
          { key: 'mine', label: t('playlist.mine') },
        ]}
      />

      <ProTable<PlaylistView, PlaylistQuery>
        ref={tableRef}
        rowKey="id"
        title={mine ? t('playlist.mine') : t('playlist.plaza')}
        columns={columns}
        request={async (params) => {
          const result = await pagePlaylists(params);
          return result;
        }}
        params={{ keyword, mine: mine ? true : undefined }}
        onError={(error) =>
          message.error(error instanceof Error ? error.message : t('runtime.playlistLoadFailed'))
        }
        search={
          <SearchForm
            items={[
              {
                name: 'keyword',
                label: t('common.keyword'),
                element: <Input allowClear placeholder={t('playlist.keywordPlaceholder')} />,
              },
            ]}
            onSearch={(values) => setKeyword((values.keyword as string) || undefined)}
            onReset={() => setKeyword(undefined)}
          />
        }
        toolbar={
          <Button type="primary" onClick={openCreate}>
            {t('playlist.create')}
          </Button>
        }
      />

      <FormModal<PlaylistFormValues>
        open={modalOpen}
        title={
          editing ? t('playlist.edit', { title: editing.title }) : t('playlist.create')
        }
        form={form}
        width={560}
        initialValues={{
          title: editing?.title,
          description: editing?.description,
          visibility: editing?.visibility ?? 'PUBLIC',
        }}
        onOk={handleSave}
        onCancel={() => setModalOpen(false)}
      >
        <Form.Item
          name="title"
          label={t('playlist.titleLabel')}
          rules={[{ required: true, message: t('playlist.titleRequired') }]}
        >
          <Input maxLength={120} showCount />
        </Form.Item>
        <Form.Item name="description" label={t('playlist.introLabel')}>
          <Input.TextArea
            rows={3}
            maxLength={1000}
            showCount
            placeholder={t('common.optional')}
          />
        </Form.Item>
        <Form.Item
          name="visibility"
          label={t('common.visibility')}
          rules={[{ required: true, message: t('playlist.visibilityRequired') }]}
        >
          <Select
            options={PLAYLIST_VISIBILITY_OPTIONS.map((item) => ({
              value: item.value,
              label: t(item.key),
            }))}
          />
        </Form.Item>
      </FormModal>
    </>
  );
}
