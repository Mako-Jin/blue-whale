// 帖子列表页：版块内列表 + 排序/搜索 + 发帖入口
//
// 列表只展示 PUBLISHED/SOLVED/CLOSED（后端已过滤），待审帖子仅作者在详情页可见。

import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Empty,
  Form,
  Input,
  List,
  Modal,
  Segmented,
  Space,
  Tag,
  Typography,
  message,
} from 'antd';
import {
  addFollow,
  createThread,
  fetchFollowState,
  fetchThreads,
  removeFollow,
  searchThreads,
  type BoardItem,
  type ThreadListItem,
} from '../api/forum';
import { hasPermission } from '../api/client';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';

const { Text, Paragraph } = Typography;

/** 排序项（值与后端 ThreadQuery.sort 对齐）；只存词条键，渲染时现翻 */
const SORTS = [
  { labelKey: 'enum.sortLatest', value: 'latest' },
  { labelKey: 'enum.sortHot', value: 'hot' },
  { labelKey: 'enum.sortEssence', value: 'essence' },
] as const;

interface Props {
  board: BoardItem;
  onOpenThread: (threadId: string) => void;
}

/** 状态徽标 */
function statusTag(status: string) {
  if (status === 'PENDING') {
    return <Tag color="orange">{tt('common.pending')}</Tag>;
  }
  if (status === 'SOLVED') {
    return <Tag color="green">{tt('common.solved')}</Tag>;
  }
  if (status === 'CLOSED') {
    return <Tag>{tt('common.closed')}</Tag>;
  }
  return null;
}

export default function ThreadListPage({ board, onOpenThread }: Props) {
  const { t } = useI18n();
  const [items, setItems] = useState<ThreadListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [sort, setSort] = useState('latest');
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm<{ title: string; content: string; tags?: string }>();
  /** 是否已关注本版块（结契：新帖进通知） */
  const [boardFollowed, setBoardFollowed] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchFollowState('BOARD', board.id)
      .then((state) => {
        if (!cancelled) {
          setBoardFollowed(state.following);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setBoardFollowed(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [board.id]);

  /** 关注/取关版块：服务端返回目标态，前端不本地取反 */
  const onToggleFollowBoard = async () => {
    setFollowLoading(true);
    try {
      const next = boardFollowed
        ? await removeFollow('BOARD', board.id)
        : await addFollow('BOARD', board.id);
      setBoardFollowed(next.following);
      void message.success(next.following ? t('thread.followBoardToast') : t('thread.unfollowToast'));
    } catch (err: unknown) {
      void message.error(err instanceof Error ? err.message : t('runtime.operationFailed'));
    } finally {
      setFollowLoading(false);
    }
  };

  const load = useCallback(
    (page: number, activeSort: string, activeKeyword: string) => {
      setLoading(true);
      const trimmed = activeKeyword.trim();
      // 有关键词走检索通道（ngram 全文，标题命中优先）；无关键词走列表通道。
      // 两条通道共用后端同一套可见性判定，这里只是选择入参形态。
      const task = trimmed
        ? searchThreads({ keyword: trimmed, boardId: board.id, current: page })
        : fetchThreads({ boardId: board.id, sort: activeSort, current: page });
      task
        .then((data) => {
          setItems(data.records);
          setTotal(Number(data.total));
          setCurrent(Number(data.current));
          setError(null);
        })
        .catch((err: unknown) => setError(err instanceof Error ? err.message : t('runtime.loadFailed')))
        .finally(() => setLoading(false));
    },
    [board.id, t],
  );

  useEffect(() => {
    load(1, sort, keyword);
    // 切版块时重置到第一页
  }, [load, sort, keyword]);

  const submit = async () => {
    const values = await form.validateFields();
    setSubmitting(true);
    try {
      const created = await createThread({
        boardId: board.id,
        title: values.title,
        content: values.content,
        tags: values.tags?.trim() ? values.tags.trim() : undefined,
      });
      setEditorOpen(false);
      form.resetFields();
      if (created.status === 'PENDING') {
        void message.success(t('thread.submittedAudit'));
        onOpenThread(created.id);
      } else {
        void message.success(t('thread.publishedToast'));
        load(1, sort, keyword);
      }
    } catch (err: unknown) {
      void message.error(err instanceof Error ? err.message : t('thread.publishFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="forum-page">
      <div className="forum-page-head">
        <div>
          <h2>{board.name}</h2>
          {board.description ? <Paragraph type="secondary">{board.description}</Paragraph> : null}
        </div>
        <Space wrap>
          <Button
            type={boardFollowed ? 'primary' : 'default'}
            loading={followLoading}
            onClick={onToggleFollowBoard}
          >
            {boardFollowed ? t('thread.following') : t('thread.followBoard')}
          </Button>
          <Segmented
            options={SORTS.map((item) => ({ label: t(item.labelKey), value: item.value }))}
            value={sort}
            onChange={(value) => {
              setSort(String(value));
              setCurrent(1);
            }}
          />
          <Input.Search
            allowClear
            placeholder={t('thread.searchPlaceholder')}
            style={{ width: 240 }}
            onSearch={(value) => {
              setKeyword(value.trim());
              setCurrent(1);
            }}
          />
          {hasPermission('sys:forum:thread:add') ? (
            <Button type="primary" onClick={() => setEditorOpen(true)}>
              {t('thread.newThread')}
            </Button>
          ) : null}
        </Space>
      </div>

      {keyword ? (
        <Paragraph type="secondary">
          {t('thread.searchHit', { keyword, total })}
        </Paragraph>
      ) : null}

      {error ? (
        <Empty description={error} />
      ) : (
        <List
          loading={loading}
          dataSource={items}
          locale={{ emptyText: t('thread.noThreads') }}
          pagination={{
            current,
            total,
            pageSize: 20,
            showSizeChanger: false,
            onChange: (page) => load(page, sort, keyword),
          }}
          renderItem={(item) => (
            <List.Item
              key={item.id}
              className="forum-thread-item"
              onClick={() => onOpenThread(item.id)}
            >
              <List.Item.Meta
                title={
                  <Space size={4} wrap>
                    {item.pinned === 1 ? <Tag color="red">{t('common.pinned')}</Tag> : null}
                    {item.essence === 1 ? <Tag color="gold">{t('common.essence')}</Tag> : null}
                    {statusTag(item.status)}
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
              {item.summary ? (
                <Paragraph className="forum-thread-summary">{item.summary}</Paragraph>
              ) : null}
            </List.Item>
          )}
        />
      )}

      <Modal
        title={t('thread.newThreadTitle', { board: board.name })}
        open={editorOpen}
        onCancel={() => setEditorOpen(false)}
        onOk={submit}
        confirmLoading={submitting}
        okText={t('thread.publish')}
        destroyOnHidden
        width={720}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="title"
            label={t('common.title')}
            rules={[
              { required: true, message: t('thread.titleRequired') },
              { max: 120, message: t('thread.titleMax') },
            ]}
          >
            <Input placeholder={t('thread.titlePlaceholder')} />
          </Form.Item>
          <Form.Item
            name="content"
            label={t('common.content')}
            rules={[{ required: true, message: t('thread.contentRequired') }]}
            extra={t('thread.contentExtra')}
          >
            <Input.TextArea rows={10} placeholder={t('thread.contentPlaceholder')} />
          </Form.Item>
          <Form.Item
            name="tags"
            label={t('common.tags')}
            extra={t('thread.tagExtra')}
          >
            <Input placeholder={t('thread.tagPlaceholder')} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
