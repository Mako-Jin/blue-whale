// 曲库：租户内公开作品列表（关键词 / 标签 / 排序筛选）+ 详情入口

import { App, Input, Select, Space, type TableProps } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ProTable, SearchForm, type ProTableRef } from '@bluewhale/whale-ui';
import {
  listTags,
  pageArtists,
  pagePublicSongs,
  type ArtistView,
  type PublicSongView,
  type SongQuery,
  type TagView,
} from '../api/music';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';
import { formatDuration, renderTags } from '../utils/musicDisplay';
import { usePlayer } from '../player/PlayerContext';

/** 排序选项：只存词条键，渲染时现翻（模块级中文 label 会冻在首屏语言） */
const SORT_KEYS: Array<{ value: 'NEW' | 'HOT'; key: MessageKey }> = [
  { value: 'NEW', key: 'library.sortNew' },
  { value: 'HOT', key: 'library.sortHot' },
];

export default function LibraryPage() {
  const { t } = useI18n();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const tableRef = useRef<ProTableRef>(null);
  const player = usePlayer();

  const [keyword, setKeyword] = useState<string | undefined>(undefined);
  const [tagId, setTagId] = useState<number | undefined>(undefined);
  const [sortBy, setSortBy] = useState<'NEW' | 'HOT'>('NEW');
  const [tags, setTags] = useState<TagView[]>([]);
  const [artists, setArtists] = useState<ArtistView[]>([]);

  useEffect(() => {
    listTags()
      .then(setTags)
      .catch((error) =>
        message.error(error instanceof Error ? error.message : t('runtime.tagsLoadFailed')),
      );
    pageArtists({ current: 1, size: 200 })
      .then((result) => setArtists(result.records))
      .catch((error) =>
        message.error(error instanceof Error ? error.message : t('runtime.artistsLoadFailed')),
      );
  }, [message, t]);

  const artistName = (artistId?: number) =>
    artists.find((item) => item.id === artistId)?.name ?? '-';

  const columns: TableProps<PublicSongView>['columns'] = [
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
      width: 160,
      render: (value: number | undefined) => artistName(value),
    },
    {
      title: t('common.duration'),
      dataIndex: 'durationMs',
      width: 100,
      render: (value: number | undefined) => formatDuration(value),
    },
    {
      title: t('common.play'),
      dataIndex: 'playCount',
      width: 90,
      render: (value: number | undefined) => value ?? 0,
    },
    {
      title: t('common.tags'),
      dataIndex: 'tags',
      render: (value: TagView[] | undefined) => renderTags(value),
    },
    {
      title: t('common.publishedAt'),
      dataIndex: 'publishedAt',
      width: 180,
      render: (value: string | undefined) => value ?? '-',
    },
    {
      title: t('common.action'),
      key: 'action',
      width: 140,
      render: (_, row) => (
        <Space size={8}>
          <a onClick={() => player.play(row)}>{t('common.play')}</a>
          <a onClick={() => navigate(`/song/${row.id}`)}>{t('common.detail')}</a>
        </Space>
      ),
    },
  ];

  return (
    <ProTable<PublicSongView, SongQuery>
      ref={tableRef}
      rowKey="id"
      title={t('library.title')}
      columns={columns}
      request={async (params) => {
        const result = await pagePublicSongs(params);
        return result;
      }}
      params={{ keyword, tagId, sortBy }}
      onError={(error) =>
        message.error(error instanceof Error ? error.message : t('runtime.libraryLoadFailed'))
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
              name: 'tagId',
              label: t('common.tags'),
              element: (
                <Select
                  allowClear
                  placeholder={t('library.tagPlaceholder')}
                  style={{ width: 160 }}
                  options={tags.map((tag) => ({ value: tag.id, label: tag.name }))}
                />
              ),
            },
            {
              name: 'sortBy',
              label: t('library.sortLabel'),
              element: (
                <Select
                  style={{ width: 140 }}
                  options={SORT_KEYS.map((item) => ({ value: item.value, label: t(item.key) }))}
                  defaultValue="NEW"
                />
              ),
            },
          ]}
          onSearch={(values) => {
            setKeyword((values.keyword as string) || undefined);
            setTagId((values.tagId as number) || undefined);
            setSortBy((values.sortBy as 'NEW' | 'HOT') || 'NEW');
          }}
          onReset={() => {
            setKeyword(undefined);
            setTagId(undefined);
            setSortBy('NEW');
          }}
        />
      }
    />
  );
}
