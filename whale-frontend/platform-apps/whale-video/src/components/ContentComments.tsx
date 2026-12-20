// 评论抽屉：分页加载、发表评论、点赞；私密或已下架内容由后端返回 commentable=false

import { App, Button, Drawer, Empty, Input, List, Space, Spin, Typography } from 'antd';
import { useEffect, useState } from 'react';
import {
  fetchComments,
  likeComment,
  submitComment,
  type CommentView,
  type EntityId,
} from '../api/video';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';
import { formatCount, formatDateTime, toCount } from '../utils/videoDisplay';

export interface ContentCommentsProps {
  contentId: EntityId | null;
  open: boolean;
  commentable?: boolean;
  onClose: () => void;
}

const PAGE_SIZE = 20;

/** 递归展开一级回复，便于平铺展示 */
function flattenReplies(comment: CommentView): CommentView[] {
  return comment.replies?.length ? comment.replies : [];
}

export default function ContentComments({
  contentId,
  open,
  commentable,
  onClose,
}: ContentCommentsProps) {
  const { message } = App.useApp();
  const { t } = useI18n();
  const [records, setRecords] = useState<CommentView[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = (nextPage: number, append: boolean) => {
    if (!contentId) {
      return;
    }
    setLoading(true);
    fetchComments(contentId, { current: nextPage, size: PAGE_SIZE })
      .then((result) => {
        setRecords((previous) => (append ? [...previous, ...result.records] : result.records));
        setTotal(result.total);
        setPage(result.current);
      })
      .catch((error) =>
        message.error(error instanceof Error ? error.message : tt('runtime.commentLoadFailed')),
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (open && contentId) {
      setRecords([]);
      setBody('');
      load(1, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, contentId]);

  const handleSubmit = async () => {
    if (!contentId) {
      return;
    }
    const text = body.trim();
    if (!text) {
      message.warning(t('runtime.commentSubmitEmpty'));
      return;
    }
    setSubmitting(true);
    try {
      await submitComment(contentId, { content: text });
      message.success(t('runtime.commentSubmitted'));
      setBody('');
      load(1, false);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('runtime.commentSubmitFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleLike = async (comment: CommentView) => {
    try {
      await likeComment(comment.id, !comment.liked);
      setRecords((previous) =>
        previous.map((item) =>
          item.id === comment.id
            ? {
                ...item,
                liked: !item.liked,
                likeCount: Math.max(toCount(item.likeCount) + (item.liked ? -1 : 1), 0),
              }
            : item,
        ),
      );
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('runtime.likeFailed'));
    }
  };

  return (
    <Drawer title={t('comments.title')} open={open} onClose={onClose} width={420} destroyOnHidden>
      {commentable === false ? (
        <Empty description={t('runtime.commentsClosed')} image={Empty.PRESENTED_IMAGE_SIMPLE} />
      ) : (
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          <Space.Compact style={{ width: '100%' }}>
            <Input.TextArea
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder={t('comments.placeholder')}
              autoSize={{ minRows: 2, maxRows: 4 }}
              maxLength={500}
              showCount
            />
            <Button type="primary" loading={submitting} onClick={() => void handleSubmit()}>
              {t('comments.submit')}
            </Button>
          </Space.Compact>
          {loading && records.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '24px 0' }}>
              <Spin />
            </div>
          ) : records.length === 0 ? (
            <Empty description={t('comments.noComments')} image={Empty.PRESENTED_IMAGE_SIMPLE} />
          ) : (
            <List<CommentView>
              dataSource={records}
              renderItem={(comment) => (
                <List.Item
                  actions={[
                    <Button
                      key="like"
                      type="link"
                      size="small"
                      onClick={() => void handleLike(comment)}
                    >
                      {comment.liked ? t('detail.praised') : t('detail.like')}{' '}
                      {formatCount(comment.likeCount)}
                    </Button>,
                  ]}
                >
                  <List.Item.Meta
                    title={
                      <Typography.Text type="secondary">
                        {t('comments.user', { id: comment.userId })}
                      </Typography.Text>
                    }
                    description={
                      <>
                        <div>{comment.content}</div>
                        {flattenReplies(comment).map((reply) => (
                          <div key={reply.id} style={{ marginTop: 6, color: 'rgba(0,0,0,0.65)' }}>
                            <Typography.Text type="secondary">
                              {t('comments.replyPrefix')}
                            </Typography.Text>
                            {reply.content}
                          </div>
                        ))}
                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                          {formatDateTime(comment.createTime)}
                        </Typography.Text>
                      </>
                    }
                  />
                </List.Item>
              )}
            />
          )}
          {records.length < total ? (
            <Button block loading={loading} onClick={() => load(page + 1, true)}>
              {t('comments.loadMore', { loaded: records.length, total })}
            </Button>
          ) : null}
        </Space>
      )}
    </Drawer>
  );
}
