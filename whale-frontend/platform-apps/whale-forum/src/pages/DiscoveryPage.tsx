// 发现页：精华榜（F-06-06）与标签页（F-06-07），共用一套筛选（F-06-04）
//
// 精华榜不单独开接口：复用 /forum/thread/page?essenceOnly=true，
// 避免「同一个查询两个契约」后两处排序/可见性慢慢分叉。
// 标签筛选走服务端的 fm_thread_tag 精确匹配，不在前端对逗号串做 includes。

import { useCallback, useEffect, useState } from 'react';
import { Button, Card, Empty, Input, List, Segmented, Select, Space, Tag, Typography } from 'antd';
import {
  fetchTags,
  fetchThreads,
  searchThreads,
  type BoardItem,
  type TagStat,
  type ThreadListItem,
} from '../api/forum';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';

const { Text, Paragraph } = Typography;

type Mode = 'essence' | 'tag';

interface Props {
  boards: BoardItem[];
  onOpenThread: (threadId: string) => void;
}

export default function DiscoveryPage({ boards, onOpenThread }: Props) {
  const { t } = useI18n();
  const [mode, setMode] = useState<Mode>('essence');
  const [boardId, setBoardId] = useState<string | undefined>();
  const [authorId, setAuthorId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [keyword, setKeyword] = useState('');
  const [tag, setTag] = useState<string | undefined>();
  const [tags, setTags] = useState<TagStat[]>([]);
  const [items, setItems] = useState<ThreadListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** 标签云：只统计可见版块，取前 60 个；失败静默降级为空 */
  useEffect(() => {
    let cancelled = false;
    fetchTags(60)
      .then((data) => {
        if (!cancelled) {
          setTags(data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTags([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // 标签页在未选标签时没有查询对象：此时只展示标签云，不发空查询
  const enabled = mode === 'essence' || Boolean(tag);

  const load = useCallback(
    (page = 1) => {
      if (!enabled) {
        return;
      }
      if (from && to && from > to) {
        setError(tt('discovery.invalidDate'));
        return;
      }
      setLoading(true);
      const params = {
        boardId,
        essenceOnly: mode === 'essence' ? true : undefined,
        authorId: authorId.trim() || undefined,
        from: from || undefined,
        to: to || undefined,
        tag: mode === 'tag' ? tag : undefined,
        current: page,
      };
      const trimmed = keyword.trim();
      // 与列表页同一口径：有关键词走检索通道，否则走列表通道
      const task = trimmed ? searchThreads({ keyword: trimmed, ...params }) : fetchThreads(params);
      task
        .then((data) => {
          setItems(data.records);
          setTotal(Number(data.total));
          setCurrent(Number(data.current));
          setError(null);
        })
        .catch((err: unknown) =>
          setError(err instanceof Error ? err.message : tt('runtime.loadFailed')),
        )
        .finally(() => setLoading(false));
    },
    [enabled, mode, boardId, authorId, from, to, tag, keyword],
  );

  useEffect(() => {
    load(1);
  }, [load]);

  const reset = () => {
    setBoardId(undefined);
    setAuthorId('');
    setFrom('');
    setTo('');
    setKeyword('');
    setTag(undefined);
    setError(null);
  };

  return (
    <div className="forum-page">
      <div className="forum-page-head">
        <div>
          <h2>{t('discovery.title')}</h2>
          <Paragraph type="secondary">{t('discovery.desc')}</Paragraph>
        </div>
        <Segmented
          value={mode}
          onChange={(value) => {
            setMode(value as Mode);
            setTag(undefined);
            setCurrent(1);
          }}
          options={[
            { label: t('discovery.modeEssence'), value: 'essence' },
            { label: t('discovery.modeTag'), value: 'tag' },
          ]}
        />
      </div>

      <Card bordered={false} style={{ marginBottom: 12 }}>
        <Space wrap>
          <Select
            allowClear
            placeholder={t('discovery.allBoards')}
            style={{ width: 180 }}
            value={boardId}
            onChange={(value) => setBoardId(value)}
            options={boards.map((board) => ({ label: board.name, value: board.id }))}
          />
          <Input
            placeholder={t('discovery.authorId')}
            style={{ width: 140 }}
            value={authorId}
            onChange={(event) => setAuthorId(event.target.value)}
          />
          <Input
            type="date"
            aria-label={t('discovery.from')}
            style={{ width: 150 }}
            value={from}
            onChange={(event) => setFrom(event.target.value)}
          />
          <Input
            type="date"
            aria-label={t('discovery.to')}
            style={{ width: 150 }}
            value={to}
            onChange={(event) => setTo(event.target.value)}
          />
          <Input.Search
            allowClear
            placeholder={t('thread.searchPlaceholder')}
            style={{ width: 220 }}
            onSearch={(value) => {
              setKeyword(value.trim());
              setCurrent(1);
            }}
          />
          <Button onClick={reset}>{t('common.reset')}</Button>
        </Space>
      </Card>

      {mode === 'tag' ? (
        <Card bordered={false} title={t('discovery.hotTags')} style={{ marginBottom: 12 }}>
          {tags.length > 0 ? (
            <Space wrap>
              {tags.map((item) => (
                <Tag.CheckableTag
                  key={item.tag}
                  checked={tag === item.tag}
                  onChange={() => {
                    setTag(item.tag);
                    setCurrent(1);
                  }}
                >
                  {item.tag} · {Number(item.threadCount)}
                </Tag.CheckableTag>
              ))}
            </Space>
          ) : (
            <Text type="secondary">{t('discovery.noTags')}</Text>
          )}
        </Card>
      ) : null}

      {error ? (
        <Empty description={error} />
      ) : !enabled ? (
        <Empty description={t('discovery.pickTag')} />
      ) : (
        <List
          loading={loading}
          dataSource={items}
          locale={{
            emptyText: t(mode === 'essence' ? 'discovery.noEssence' : 'discovery.noTagged'),
          }}
          pagination={{
            current,
            total,
            pageSize: 20,
            showSizeChanger: false,
            onChange: (page) => load(page),
          }}
          renderItem={(item) => (
            <List.Item key={item.id} onClick={() => onOpenThread(item.id)}>
              <List.Item.Meta
                title={
                  <Space size={4} wrap>
                    {item.pinned === 1 ? <Tag color="red">{t('common.pinned')}</Tag> : null}
                    {item.essence === 1 ? <Tag color="gold">{t('common.essence')}</Tag> : null}
                    <a>{item.title}</a>
                  </Space>
                }
                description={
                  <Space size={12} wrap>
                    <Text type="secondary">
                      {item.anonymous === 1
                        ? t('common.anonymous', { no: item.anonymousNo ?? '' })
                        : t('common.user', { id: item.authorId })}
                    </Text>
                    <Text type="secondary">{item.publishTime ?? item.lastReplyTime ?? ''}</Text>
                    <Text type="secondary">{t('common.replies', { count: item.replyCount })}</Text>
                    <Text type="secondary">{t('common.views', { count: item.viewCount })}</Text>
                  </Space>
                }
              />
            </List.Item>
          )}
        />
      )}
    </div>
  );
}
