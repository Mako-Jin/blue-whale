// 我的：个人主页（F-07-01）+ 鲸阶（F-07-03）+ 禁言态（F-07-07）+ 我的内容（F-07-02）
//
// 三类数据各自分页、各自加载：切 Tab 才发请求，失败只影响当前 Tab，
// 不让「我的回复」接口抖动把整页打空。禁言文案只展示类型与到期时间，
// 处置原因属治理信息，后端压根不返回。

import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Empty,
  Image,
  Input,
  List,
  Modal,
  Pagination,
  Space,
  Tabs,
  Tag,
  Typography,
  Upload,
  message,
} from 'antd';
import {
  fetchMyFeed,
  fetchMyFollows,
  fetchMyPosts,
  fetchMyThreads,
  fetchProfile,
  removeFollow,
  submitAppeal,
  uploadAppealMaterial,
  type AppealTargetType,
  type BoardItem,
  type FollowItem,
  type MyPost,
  type Profile,
  type ThreadListItem,
} from '../api/forum';
import CollectionsPage from './CollectionsPage';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';
import { tt } from '../i18n/t';

const { Text, Paragraph } = Typography;

/** 申诉材料数量上限，与后端 `appeal-material-limit` 默认值一致 */
const APPEAL_MATERIAL_LIMIT = 5;

/** 已上传的申诉材料（previewUrl 是本地对象 URL，仅图片有，需在移除/关闭时释放） */
interface AppealMaterialItem {
  fileId: string;
  fileName: string;
  previewUrl?: string;
}

/** 帖子状态 → 词条键（只存键，渲染时现翻；模块级中文会冻在首屏语言） */
const THREAD_STATUS_KEYS: Record<string, MessageKey> = {
  PUBLISHED: 'enum.threadPublished',
  SOLVED: 'enum.threadSolved',
  CLOSED: 'enum.threadClosed',
  PENDING: 'enum.threadPending',
  REMOVED: 'enum.threadRemoved',
  OFFLINE: 'enum.threadOffline',
  DRAFT: 'enum.threadDraft',
};

const threadStatusLabel = (status: string) =>
  THREAD_STATUS_KEYS[status] ? tt(THREAD_STATUS_KEYS[status]) : status;

interface Props {
  boards: BoardItem[];
  onOpenThread: (threadId: string) => void;
}

export default function ProfilePage({ boards, onOpenThread }: Props) {
  const { t } = useI18n();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [threads, setThreads] = useState<ThreadListItem[]>([]);
  const [threadTotal, setThreadTotal] = useState(0);
  const [threadPage, setThreadPage] = useState(1);
  const [threadLoading, setThreadLoading] = useState(false);

  const [posts, setPosts] = useState<MyPost[]>([]);
  const [postTotal, setPostTotal] = useState(0);
  const [postPage, setPostPage] = useState(1);
  const [postLoading, setPostLoading] = useState(false);

  const [follows, setFollows] = useState<FollowItem[]>([]);
  const [followTotal, setFollowTotal] = useState(0);
  const [followPage, setFollowPage] = useState(1);
  const [followLoading, setFollowLoading] = useState(false);

  const [feed, setFeed] = useState<ThreadListItem[]>([]);
  const [feedTotal, setFeedTotal] = useState(0);
  const [feedPage, setFeedPage] = useState(1);
  const [feedLoading, setFeedLoading] = useState(false);

  /** 申诉弹窗：target 为空表示关闭；禁言申诉的 targetId 就是本人 userId */
  const [appealTarget, setAppealTarget] = useState<{
    targetType: AppealTargetType;
    targetId: string;
  } | null>(null);
  const [appealReason, setAppealReason] = useState('');
  const [appealSubmitting, setAppealSubmitting] = useState(false);
  const [appealMaterials, setAppealMaterials] = useState<AppealMaterialItem[]>([]);
  const [appealUploading, setAppealUploading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchProfile()
      .then((data) => {
        if (!cancelled) {
          setProfile(data);
          setProfileError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setProfileError(err instanceof Error ? err.message : tt('profile.loadFailed'));
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadThreads = useCallback((page: number) => {
    setThreadLoading(true);
    fetchMyThreads(page, 20)
      .then((result) => {
        setThreads(result.records);
        setThreadTotal(Number(result.total));
      })
      .catch(() => {
        setThreads([]);
        setThreadTotal(0);
      })
      .finally(() => setThreadLoading(false));
  }, []);

  const loadPosts = useCallback((page: number) => {
    setPostLoading(true);
    fetchMyPosts(page, 20)
      .then((result) => {
        setPosts(result.records);
        setPostTotal(Number(result.total));
      })
      .catch(() => {
        setPosts([]);
        setPostTotal(0);
      })
      .finally(() => setPostLoading(false));
  }, []);

  const loadFollows = useCallback((page: number) => {
    setFollowLoading(true);
    fetchMyFollows(undefined, page, 20)
      .then((result) => {
        setFollows(result.records);
        setFollowTotal(Number(result.total));
      })
      .catch(() => {
        setFollows([]);
        setFollowTotal(0);
      })
      .finally(() => setFollowLoading(false));
  }, []);

  const loadFeed = useCallback((page: number) => {
    setFeedLoading(true);
    fetchMyFeed(undefined, page, 20)
      .then((result) => {
        setFeed(result.records);
        setFeedTotal(Number(result.total));
      })
      .catch(() => {
        setFeed([]);
        setFeedTotal(0);
      })
      .finally(() => setFeedLoading(false));
  }, []);

  /** 取关：成功后重取当前页，避免本地删行后页码与总数错位 */
  const onUnfollow = async (item: FollowItem) => {
    try {
      await removeFollow(item.targetType === 'BOARD' ? 'BOARD' : 'USER', item.targetId);
      loadFollows(followPage);
    } catch {
      // 失败保持原样：状态以服务端为准，不本地乐观删除
    }
  };

  /** 关注对象的展示名：版块查本地版块树，作者没有跨服务通讯录，用占位 */
  const followLabel = (item: FollowItem) => {
    if (item.targetType === 'BOARD') {
      return (
        boards.find((board) => board.id === item.targetId)?.name ??
        t('common.boardFallback', { id: item.targetId })
      );
    }
    return t('common.user', { id: item.targetId });
  };

  /** 打开申诉弹窗（禁言 / 已处置帖子） */
  const openAppeal = (targetType: AppealTargetType, targetId: string) => {
    setAppealTarget({ targetType, targetId });
    setAppealReason('');
    setAppealMaterials([]);
  };

  const closeAppeal = () => {
    appealMaterials.forEach((item) => {
      if (item.previewUrl) {
        URL.revokeObjectURL(item.previewUrl);
      }
    });
    setAppealTarget(null);
    setAppealReason('');
    setAppealMaterials([]);
  };

  /** 上传申诉材料：先落 whale-file 拿 fileId，提交工单时只带 ID */
  const onUploadMaterial = async (file: File) => {
    if (appealMaterials.length >= APPEAL_MATERIAL_LIMIT) {
      void message.warning(t('profile.maxMaterials', { count: APPEAL_MATERIAL_LIMIT }));
      return;
    }
    setAppealUploading(true);
    try {
      const uploaded = await uploadAppealMaterial(file);
      // 图片用本地 File 直接出缩略图，不必等服务端快照回填
      const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined;
      setAppealMaterials((prev) => [
        ...prev,
        {
          fileId: uploaded.id,
          fileName: uploaded.originalName ?? uploaded.fileName ?? file.name,
          previewUrl,
        },
      ]);
    } catch (err: unknown) {
      void message.error(err instanceof Error ? err.message : t('profile.materialUploadFailed'));
    } finally {
      setAppealUploading(false);
    }
  };

  /** 移除已上传材料；文件本身留在 whale-file，不做物理删除 */
  const onRemoveMaterial = (fileId: string) => {
    const removed = appealMaterials.find((item) => item.fileId === fileId);
    if (removed?.previewUrl) {
      URL.revokeObjectURL(removed.previewUrl);
    }
    setAppealMaterials((prev) => prev.filter((item) => item.fileId !== fileId));
  };

  /** 提交申诉：理由必填，提交后不本地刷新列表（工单在「我的申诉」里查） */
  const onAppeal = async () => {
    if (!appealTarget) {
      return;
    }
    const reason = appealReason.trim();
    if (!reason) {
      void message.warning(t('profile.appealReasonRequired'));
      return;
    }
    setAppealSubmitting(true);
    try {
      await submitAppeal({
        ...appealTarget,
        reason,
        materialFileIds: appealMaterials.map((item) => item.fileId),
      });
      void message.success(t('profile.appealSubmitted'));
      closeAppeal();
    } catch (err: unknown) {
      void message.error(err instanceof Error ? err.message : t('profile.submitFailed'));
    } finally {
      setAppealSubmitting(false);
    }
  };

  // 默认 Tab 是「我的帖子」：Tabs 的 onChange 首次不触发，这里主动加载
  useEffect(() => {
    loadThreads(1);
  }, [loadThreads]);

  const threadItems = (
    <>
      <List
        loading={threadLoading}
        dataSource={threads}
        locale={{ emptyText: <Empty description={t('profile.noThreads')} /> }}
        renderItem={(item) => (
          <List.Item
            actions={
              item.status === 'REMOVED'
                ? [
                    <Button key="appeal" size="small" onClick={() => openAppeal('THREAD', item.id)}>
                      {t('common.appeal')}
                    </Button>,
                  ]
                : undefined
            }
          >
            <Space size={8} wrap>
              {item.status !== 'PUBLISHED' ? (
                <Tag color={item.status === 'PENDING' ? 'orange' : 'default'}>
                  {threadStatusLabel(item.status)}
                </Tag>
              ) : null}
              {item.essence === 1 ? <Tag color="gold">{t('common.essence')}</Tag> : null}
              <Button type="link" style={{ padding: 0 }} onClick={() => onOpenThread(item.id)}>
                {item.title}
              </Button>
              <Text type="secondary">
                {t('common.replyViewLike', {
                  reply: item.replyCount,
                  view: item.viewCount,
                  like: item.likeCount,
                })}
              </Text>
              <Text type="secondary">{item.publishTime ?? item.lastReplyTime ?? ''}</Text>
            </Space>
          </List.Item>
        )}
      />
      {threadTotal > 20 ? (
        <Pagination
          style={{ marginTop: 12, textAlign: 'right' }}
          current={threadPage}
          pageSize={20}
          total={threadTotal}
          showSizeChanger={false}
          onChange={(page) => {
            setThreadPage(page);
            loadThreads(page);
          }}
        />
      ) : null}
    </>
  );

  const postItems = (
    <>
      <List
        loading={postLoading}
        dataSource={posts}
        locale={{ emptyText: <Empty description={t('profile.noPosts')} /> }}
        renderItem={(item) => (
          <List.Item>
            <div>
              <Space size={8} wrap>
                {item.status !== 'PUBLISHED' ? <Tag>{threadStatusLabel(item.status)}</Tag> : null}
                <Button
                  type="link"
                  style={{ padding: 0 }}
                  onClick={() => onOpenThread(item.threadId)}
                >
                  {item.threadTitle}
                </Button>
                {item.floor ? (
                  <Text type="secondary">{t('common.floorNo', { floor: item.floor })}</Text>
                ) : null}
                <Text type="secondary">{t('common.likes', { count: item.likeCount })}</Text>
                <Text type="secondary">{item.createTime ?? ''}</Text>
              </Space>
              <Paragraph type="secondary" style={{ margin: '4px 0 0' }} ellipsis>
                {item.summary ?? ''}
              </Paragraph>
            </div>
          </List.Item>
        )}
      />
      {postTotal > 20 ? (
        <Pagination
          style={{ marginTop: 12, textAlign: 'right' }}
          current={postPage}
          pageSize={20}
          total={postTotal}
          showSizeChanger={false}
          onChange={(page) => {
            setPostPage(page);
            loadPosts(page);
          }}
        />
      ) : null}
    </>
  );

  const followItems = (
    <>
      <List
        loading={followLoading}
        dataSource={follows}
        locale={{ emptyText: <Empty description={t('profile.noFollows')} /> }}
        renderItem={(item) => (
          <List.Item
            actions={[
              <Button key="unfollow" size="small" onClick={() => onUnfollow(item)}>
                {t('common.unfollow')}
              </Button>,
            ]}
          >
            <Space size={8} wrap>
              <Tag color={item.targetType === 'BOARD' ? 'blue' : 'default'}>
                {item.targetType === 'BOARD' ? t('profile.targetBoard') : t('profile.targetUser')}
              </Tag>
              <Text>{followLabel(item)}</Text>
              <Text type="secondary">{item.createTime ?? ''}</Text>
            </Space>
          </List.Item>
        )}
      />
      {followTotal > 20 ? (
        <Pagination
          style={{ marginTop: 12, textAlign: 'right' }}
          current={followPage}
          pageSize={20}
          total={followTotal}
          showSizeChanger={false}
          onChange={(page) => {
            setFollowPage(page);
            loadFollows(page);
          }}
        />
      ) : null}
    </>
  );

  const feedItems = (
    <>
      <List
        loading={feedLoading}
        dataSource={feed}
        locale={{ emptyText: <Empty description={t('profile.noFeed')} /> }}
        renderItem={(item) => (
          <List.Item>
            <Space size={8} wrap>
              <Tag color="blue">
                {boards.find((board) => board.id === item.boardId)?.name ??
                  t('common.boardFallback', { id: item.boardId })}
              </Tag>
              {item.anonymous === 1 ? <Tag>{t('common.anonymousTag')}</Tag> : null}
              {item.essence === 1 ? <Tag color="gold">{t('common.essence')}</Tag> : null}
              <Button type="link" style={{ padding: 0 }} onClick={() => onOpenThread(item.id)}>
                {item.title}
              </Button>
              <Text type="secondary">
                {t('common.replyViewLike', {
                  reply: item.replyCount,
                  view: item.viewCount,
                  like: item.likeCount,
                })}
              </Text>
              <Text type="secondary">{item.publishTime ?? ''}</Text>
            </Space>
          </List.Item>
        )}
      />
      {feedTotal > 20 ? (
        <Pagination
          style={{ marginTop: 12, textAlign: 'right' }}
          current={feedPage}
          pageSize={20}
          total={feedTotal}
          showSizeChanger={false}
          onChange={(page) => {
            setFeedPage(page);
            loadFeed(page);
          }}
        />
      ) : null}
    </>
  );

  return (
    <div className="forum-page">
      {profileError ? (
        <Alert type="error" showIcon message={t('profile.loadError')} description={profileError} />
      ) : null}

      {profile ? (
        <Card bordered={false}>
          <Space direction="vertical" size={12} style={{ width: '100%' }}>
            <Space size={12} wrap>
              <Text strong style={{ fontSize: 16 }}>
                {t('common.user', { id: profile.userId })}
              </Text>
              <Tag color="blue">
                Lv{profile.level} · {profile.levelName}
              </Tag>
              {profile.banned ? (
                <Tag color="red">
                  {profile.banType === 'BAN' ? t('enum.banBanned') : t('enum.banMuted')}
                </Tag>
              ) : null}
            </Space>
            {profile.banned ? (
              <Alert
                type="warning"
                showIcon
                action={
                  <Button size="small" danger onClick={() => openAppeal('BAN', profile.userId)}>
                    {t('common.appeal')}
                  </Button>
                }
                message={
                  profile.banType === 'BAN'
                    ? t('profile.banMessageBanned')
                    : t('profile.banMessageMuted')
                }
                description={
                  profile.banUntil
                    ? t('profile.banUntil', { time: profile.banUntil })
                    : t('profile.banForever')
                }
              />
            ) : null}
            <Descriptions size="small" column={{ xs: 2, sm: 3, md: 5 }}>
              <Descriptions.Item label={t('profile.exp')}>
                {Number(profile.expTotal)}
              </Descriptions.Item>
              <Descriptions.Item label={t('profile.nextLevel')}>
                {profile.nextLevelExp == null
                  ? t('profile.maxLevel')
                  : Number(profile.nextLevelExp)}
              </Descriptions.Item>
              <Descriptions.Item label={t('profile.postCount')}>
                {Number(profile.threadCount)}
              </Descriptions.Item>
              <Descriptions.Item label={t('profile.likeCount')}>
                {Number(profile.likeCount)}
              </Descriptions.Item>
              <Descriptions.Item label={t('profile.essenceCount')}>
                {Number(profile.essenceCount)}
              </Descriptions.Item>
            </Descriptions>
          </Space>
        </Card>
      ) : null}

      <Card bordered={false}>
        <Tabs
          items={[
            {
              key: 'threads',
              label: t('profile.tabThreads'),
              children: threadItems,
            },
            {
              key: 'posts',
              label: t('profile.tabPosts'),
              children: postItems,
            },
            {
              key: 'follows',
              label: t('profile.tabFollows'),
              children: followItems,
            },
            {
              key: 'feed',
              label: t('profile.tabFeed'),
              children: feedItems,
            },
            {
              key: 'collections',
              label: t('shell.navCollections'),
              children: <CollectionsPage onOpenThread={onOpenThread} />,
            },
          ]}
          onChange={(key) => {
            if (key === 'threads' && threads.length === 0 && !threadLoading) {
              loadThreads(threadPage);
            }
            if (key === 'posts' && posts.length === 0 && !postLoading) {
              loadPosts(postPage);
            }
            if (key === 'follows' && follows.length === 0 && !followLoading) {
              loadFollows(followPage);
            }
            if (key === 'feed' && feed.length === 0 && !feedLoading) {
              loadFeed(feedPage);
            }
          }}
        />
      </Card>

      <Modal
        title={
          appealTarget?.targetType === 'BAN'
            ? t('profile.appealBanTitle')
            : t('profile.appealThreadTitle')
        }
        open={appealTarget !== null}
        confirmLoading={appealSubmitting}
        onOk={onAppeal}
        onCancel={closeAppeal}
        okText={t('profile.appealSubmit')}
        cancelText={t('common.cancel')}
      >
        <Input.TextArea
          rows={5}
          maxLength={500}
          showCount
          value={appealReason}
          onChange={(event) => setAppealReason(event.target.value)}
          placeholder={t('profile.appealPlaceholder')}
        />
        <div style={{ marginTop: 12 }}>
          <Space size={8} wrap>
            <Upload
              multiple
              showUploadList={false}
              disabled={appealUploading || appealMaterials.length >= APPEAL_MATERIAL_LIMIT}
              beforeUpload={(file) => {
                void onUploadMaterial(file);
                // 返回 false 阻止 antd 自动上传，由本组件带鉴权头走统一请求层
                return false;
              }}
            >
              <Button
                loading={appealUploading}
                disabled={appealMaterials.length >= APPEAL_MATERIAL_LIMIT}
              >
                {t('profile.uploadMaterials', {
                  count: appealMaterials.length,
                  max: APPEAL_MATERIAL_LIMIT,
                })}
              </Button>
            </Upload>
            <Text type="secondary">{t('profile.materialHint')}</Text>
          </Space>
          {appealMaterials.length > 0 ? (
            <List
              size="small"
              style={{ marginTop: 8 }}
              dataSource={appealMaterials}
              renderItem={(item) => (
                <List.Item
                  actions={[
                    <Button
                      key="remove"
                      type="link"
                      size="small"
                      onClick={() => onRemoveMaterial(item.fileId)}
                    >
                      {t('common.remove')}
                    </Button>,
                  ]}
                >
                  <Space size={8}>
                    {item.previewUrl ? (
                      <Image
                        src={item.previewUrl}
                        width={64}
                        height={48}
                        alt={item.fileName}
                        style={{ objectFit: 'cover', borderRadius: 4 }}
                      />
                    ) : null}
                    <Text ellipsis style={{ maxWidth: item.previewUrl ? 300 : 360 }}>
                      {item.fileName}
                    </Text>
                  </Space>
                </List.Item>
              )}
            />
          ) : null}
        </div>
      </Modal>
    </div>
  );
}
