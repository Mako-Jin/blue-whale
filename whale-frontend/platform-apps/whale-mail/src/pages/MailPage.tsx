// 邮箱主界面：文件夹 / 邮件列表 / 阅读区 三栏。
//
// 三个刻意的取舍：
// 1. 文件夹与选中邮件写进 query string（`?fid=12&folder=CUSTOM&id=5`）：
//    `fid` 精确定位文件夹（自定义文件夹的 `folderCode` 都是 CUSTOM，光靠编码分不出来），
//    `folder` 保留编码是为了兼容旧链接与草稿箱这类按编码判断的语义。
// 2. 草稿箱有两个数据源——后端 `mail_draft`（本机草稿，写信框存的）与
//    同步回来的服务器 DRAFT 文件夹邮件。M0 没有 IMAP APPEND，本机草稿发不出去到服务器，
//    所以默认展示本机草稿，另给一个「服务器」页签避免数据看不见。
// 3. 自定义文件夹随服务器变化：列表接口返回全部文件夹，用户新建的目录会出现在
//    「我的文件夹」分组下；点刷新按钮可立即探测，不必等定时同步。

import {
  Button,
  Divider,
  Empty,
  Input,
  Pagination,
  Result,
  Segmented,
  Spin,
  Tag,
  Tooltip,
  Typography,
  message as toast,
} from 'antd';
import dayjs from 'dayjs';
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  getMessage,
  getUnread,
  listAccounts,
  listFolders,
  markFlagged,
  markSeen,
  pageDrafts,
  pageMessages,
  refreshFolders,
  removeDraft,
  removeMessage,
  syncAccount,
  type MailAccount,
  type MailDraft,
  type MailFolder,
  type MailMessage,
  type MailUnread,
} from '../api/mail';
import ComposeModal from '../components/ComposeModal';
import MailReader from '../components/MailReader';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';

/** 每页条数 */
const PAGE_SIZE = 20;

/** 列表时间显示：当天只显示时分，今年省略年份 */
function formatListTime(value?: string | null): string {
  if (!value) {
    return '';
  }
  const target = dayjs(value);
  if (!target.isValid()) {
    return '';
  }
  const now = dayjs();
  if (target.isSame(now, 'day')) {
    return target.format('HH:mm');
  }
  return target.isSame(now, 'year') ? target.format('MM-DD') : target.format('YYYY-MM-DD');
}

/** 三栏容器样式 */
const PANE_STYLE: CSSProperties = {
  background: '#fff',
  borderRadius: 8,
  border: '1px solid #f0f0f0',
  overflow: 'hidden',
  display: 'flex',
  flexDirection: 'column',
  minHeight: 0,
};

/** 邮箱主界面 */
export default function MailPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const fidParam = searchParams.get('fid');
  const folderIdParam = fidParam ? Number(fidParam) : null;
  const folderCodeParam = searchParams.get('folder') ?? 'INBOX';
  const idParam = searchParams.get('id');
  const selectedId = idParam ? Number(idParam) : null;

  const [accounts, setAccounts] = useState<MailAccount[]>([]);
  const [accountId, setAccountId] = useState<number | undefined>();
  const [accountLoaded, setAccountLoaded] = useState(false);
  const [folders, setFolders] = useState<MailFolder[]>([]);
  const [unread, setUnread] = useState<MailUnread>({ total: 0, byFolder: {} });

  /** 精确选中的文件夹：fid 优先，只有 folder 编码的旧链接回落到编码匹配 */
  const activeFolder = useMemo(() => {
    if (folderIdParam) {
      return folders.find((item) => item.id === folderIdParam) ?? null;
    }
    return folders.find((item) => item.folderCode === folderCodeParam) ?? null;
  }, [folders, folderIdParam, folderCodeParam]);

  const folderCode = activeFolder?.folderCode ?? folderCodeParam;
  const activeFolderId = activeFolder?.id ?? folderIdParam ?? undefined;

  const [rows, setRows] = useState<MailMessage[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keywordInput, setKeywordInput] = useState('');
  const [keyword, setKeyword] = useState('');
  /** 检索范围：默认只在当前文件夹内搜，切到全部才算跨目录 */
  const [scope, setScope] = useState<'FOLDER' | 'ALL'>('FOLDER');
  const [listLoading, setListLoading] = useState(false);

  const [drafts, setDrafts] = useState<MailDraft[]>([]);
  const [draftTotal, setDraftTotal] = useState(0);
  const [draftSource, setDraftSource] = useState<'LOCAL' | 'SERVER'>('LOCAL');

  const [detail, setDetail] = useState<MailMessage | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [composeOpen, setComposeOpen] = useState(false);
  const [editingDraft, setEditingDraft] = useState<MailDraft | null>(null);
  const [replyTo, setReplyTo] = useState<MailMessage | null>(null);

  /** 是否处于「本机草稿」视图：草稿箱 + 本机来源 */
  const localDraftView = folderCode === 'DRAFT' && draftSource === 'LOCAL';

  const loadAccounts = useCallback(async () => {
    try {
      const list = await listAccounts();
      setAccounts(list);
      setAccountId((prev) => prev ?? list[0]?.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tt('mail.msg.accountLoadFailed'));
    } finally {
      setAccountLoaded(true);
    }
  }, []);

  const loadFolders = useCallback(async () => {
    if (!accountId) {
      return;
    }
    try {
      // 不过滤 SYSTEM：自定义文件夹也要出现在侧边栏，否则用户在 Webmail 新建的目录
      // 在平台里永远看不见
      setFolders(await listFolders(accountId));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tt('mail.msg.folderLoadFailed'));
    }
  }, [accountId]);

  const loadUnread = useCallback(async () => {
    try {
      setUnread(await getUnread());
    } catch {
      // 未读统计失败不打断主流程，列表本身仍有未读标记
    }
  }, []);

  const loadList = useCallback(async () => {
    if (!accountId) {
      return;
    }
    setListLoading(true);
    try {
      if (localDraftView) {
        const page = await pageDrafts({ current, size: PAGE_SIZE, accountId });
        setDrafts(page.records);
        setDraftTotal(Number(page.total));
        setRows([]);
        setTotal(0);
      } else {
        const page = await pageMessages({
          accountId,
          folderId: activeFolderId,
          folderCode,
          keyword: keyword || undefined,
          scope: keyword ? scope : undefined,
          current,
          size: PAGE_SIZE,
        });
        setRows(page.records);
        setTotal(Number(page.total));
        setDrafts([]);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tt('mail.msg.listLoadFailed'));
      setRows([]);
      setDrafts([]);
    } finally {
      setListLoading(false);
    }
  }, [accountId, activeFolderId, folderCode, keyword, scope, current, localDraftView]);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  useEffect(() => {
    if (!accountId) {
      return;
    }
    setCurrent(1);
    void loadFolders();
    void loadUnread();
  }, [accountId, loadFolders, loadUnread]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  useEffect(() => {
    if (!selectedId || localDraftView) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    setDetailLoading(true);
    void (async () => {
      try {
        const data = await getMessage(selectedId);
        if (cancelled) {
          return;
        }
        setDetail(data);
        if (data.seen !== 1) {
          // 打开即已读：只做乐观更新，失败不回滚（下次同步会纠正）
          setRows((prev) => prev.map((row) => (row.id === data.id ? { ...row, seen: 1 } : row)));
          await markSeen(data.id, true);
          void loadUnread();
        }
      } catch (err) {
        if (!cancelled) {
          toast.error(err instanceof Error ? err.message : tt('mail.msg.detailLoadFailed'));
        }
      } finally {
        if (!cancelled) {
          setDetailLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedId, localDraftView, loadUnread]);

  /** 文件夹维度的 URL 参数：folder 供语义判断（草稿箱等），fid 供精确定位 */
  const folderParams = useCallback(
    (extra?: Record<string, string>) => {
      const params: Record<string, string> = { folder: folderCode };
      if (activeFolderId) {
        params.fid = String(activeFolderId);
      }
      return { ...params, ...extra };
    },
    [folderCode, activeFolderId],
  );

  /** 切换文件夹（写回 URL 并清空选中邮件） */
  const selectFolder = (folder: MailFolder) => {
    setCurrent(1);
    setSearchParams({ fid: String(folder.id), folder: folder.folderCode });
  };

  /** 选中邮件（写回 URL） */
  const selectMessage = (id: number) => {
    setSearchParams(folderParams({ id: String(id) }));
  };

  /** 打开写信框 */
  const openCompose = (options?: { draft?: MailDraft; reply?: MailMessage }) => {
    setEditingDraft(options?.draft ?? null);
    setReplyTo(options?.reply ?? null);
    setComposeOpen(true);
  };

  /** 手动同步 */
  const handleSync = async () => {
    if (!accountId) {
      return;
    }
    setSyncing(true);
    try {
      const added = await syncAccount(accountId);
      toast.success(
        added > 0 ? t('mail.msg.syncDone', { count: added }) : t('mail.msg.syncNoNew'),
      );
      await Promise.all([loadList(), loadFolders(), loadUnread()]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tt('mail.msg.syncFailed'));
    } finally {
      setSyncing(false);
    }
  };

  /** 切换星标 */
  const handleToggleFlag = async (target: MailMessage) => {
    const next = target.flagged !== 1;
    try {
      await markFlagged(target.id, next);
      setDetail((prev) =>
        prev && prev.id === target.id ? { ...prev, flagged: next ? 1 : 0 } : prev,
      );
      setRows((prev) =>
        prev.map((row) => (row.id === target.id ? { ...row, flagged: next ? 1 : 0 } : row)),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tt('mail.msg.flagFailed'));
    }
  };

  /** 切换已读 */
  const handleToggleSeen = async (target: MailMessage) => {
    const next = target.seen !== 1;
    try {
      await markSeen(target.id, next);
      setDetail((prev) => (prev && prev.id === target.id ? { ...prev, seen: next ? 1 : 0 } : prev));
      setRows((prev) =>
        prev.map((row) => (row.id === target.id ? { ...row, seen: next ? 1 : 0 } : row)),
      );
      void loadUnread();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tt('mail.msg.seenFailed'));
    }
  };

  /** 删除邮件（后端为移入回收站） */
  const handleDelete = async (target: MailMessage) => {
    try {
      await removeMessage(target.id);
      toast.success(tt('mail.msg.movedTrash'));
      setDetail(null);
      setSearchParams(folderParams());
      await Promise.all([loadList(), loadFolders(), loadUnread()]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tt('mail.msg.deleteFailed'));
    }
  };

  /** 删除本机草稿 */
  const handleDeleteDraft = async (draft: MailDraft) => {
    try {
      await removeDraft(draft.id);
      toast.success(tt('mail.msg.draftDeleted'));
      await loadList();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tt('mail.msg.draftDeleteFailed'));
    }
  };

  /** 文件夹刷新（只做 IMAP LIST + 对齐，不拉邮件，比同步快得多） */
  const handleRefreshFolders = async () => {
    if (!accountId) {
      return;
    }
    setRefreshing(true);
    try {
      const result = await refreshFolders(accountId);
      const next = await listFolders(accountId);
      setFolders(next);
      if (activeFolderId && !next.some((item) => item.id === activeFolderId)) {
        // 当前选中的文件夹在服务器上被删了，退回收件箱比留在空白页合理
        setSearchParams({ folder: 'INBOX' });
      }
      void loadUnread();
      const changes: string[] = [];
      if (result.added > 0) {
        changes.push(t('mail.msg.folderAdded', { count: result.added }));
      }
      if (result.removed > 0) {
        changes.push(t('mail.msg.folderRemoved', { count: result.removed }));
      }
      toast.success(
        changes.length > 0
          ? t('mail.msg.folderUpdated', { changes: changes.join(t('common.listSep')) })
          : t('mail.msg.folderUpToDate'),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tt('mail.msg.folderRefreshFailed'));
    } finally {
      setRefreshing(false);
    }
  };

  const systemFolders = useMemo(
    () => folders.filter((item) => item.folderType === 'SYSTEM'),
    [folders],
  );

  const customFolders = useMemo(
    () => folders.filter((item) => item.folderType !== 'SYSTEM'),
    [folders],
  );

  /** 渲染单个文件夹条目 */
  const renderFolder = (folder: MailFolder) => {
    const active = activeFolder ? folder.id === activeFolder.id : folder.folderCode === folderCode;
    // 与后端 MailMessageServiceImpl#folderKey 对齐：自定义文件夹按 id 分桶，否则角标会互相覆盖
    const badgeKey =
      folder.folderType === 'CUSTOM' ? `${folder.folderCode}:${folder.id}` : folder.folderCode;
    const badge = unread.byFolder[badgeKey] ?? folder.unreadCount ?? 0;
    return (
      <div
        key={folder.id}
        onClick={() => selectFolder(folder)}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
          padding: '8px 10px',
          borderRadius: 6,
          cursor: 'pointer',
          background: active ? '#e6f4ff' : 'transparent',
          color: active ? '#1677ff' : '#1f2328',
          fontWeight: active ? 600 : 400,
          marginBottom: 2,
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {folder.name}
        </span>
        {badge > 0 ? (
          <Tag color="red" style={{ marginInlineEnd: 0 }}>
            {badge}
          </Tag>
        ) : null}
      </div>
    );
  };

  if (accountLoaded && accounts.length === 0) {
    return (
      <Result
        status="info"
        title={t('mail.bind.title')}
        subTitle={t('mail.bind.desc')}
        extra={
          <Button type="primary" onClick={() => navigate('/account')}>
            {t('mail.bind.action')}
          </Button>
        }
      />
    );
  }

  return (
    <div style={{ display: 'flex', gap: 12, width: '100%', minHeight: 0 }}>
      {/* 第一栏：文件夹 */}
      <div style={{ ...PANE_STYLE, width: 180, flex: '0 0 180px' }}>
        <div style={{ padding: 12, borderBottom: '1px solid #f0f0f0' }}>
          <Button type="primary" block onClick={() => openCompose()}>
            {t('mail.compose')}
          </Button>
        </div>
        <div style={{ flex: 1, overflow: 'auto', padding: 8 }}>
          {folders.length === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('mail.folder.empty')} />
          ) : (
            <>
              {systemFolders.map(renderFolder)}
              {customFolders.length > 0 ? (
                <>
                  <Divider plain style={{ margin: '10px 0 4px', fontSize: 12, color: '#8c8c8c' }}>
                    {t('mail.folder.title')}
                  </Divider>
                  {customFolders.map(renderFolder)}
                </>
              ) : null}
            </>
          )}
        </div>
        <div style={{ padding: 8, borderTop: '1px solid #f0f0f0', display: 'flex', gap: 6 }}>
          <Button style={{ flex: 1 }} loading={syncing} onClick={handleSync}>
            {t('mail.sync')}
          </Button>
          <Tooltip title={t('mail.refresh.tip')}>
            <Button loading={refreshing} onClick={handleRefreshFolders}>
              {t('mail.refresh')}
            </Button>
          </Tooltip>
        </div>
      </div>

      {/* 第二栏：列表 */}
      <div style={{ ...PANE_STYLE, width: 360, flex: '0 0 360px' }}>
        <div style={{ padding: 8, borderBottom: '1px solid #f0f0f0' }}>
          <Input.Search
            allowClear
            placeholder={t('mail.search.placeholder')}
            value={keywordInput}
            onChange={(event) => setKeywordInput(event.target.value)}
            onSearch={(value) => {
              setKeyword(value.trim());
              setCurrent(1);
            }}
            disabled={localDraftView}
          />
          {!localDraftView && keyword ? (
            <Segmented
              block
              size="small"
              style={{ marginTop: 8 }}
              value={scope}
              onChange={(value) => {
                setCurrent(1);
                setScope(value as 'FOLDER' | 'ALL');
              }}
              options={[
                { label: t('mail.scope.folder'), value: 'FOLDER' },
                { label: t('mail.scope.all'), value: 'ALL' },
              ]}
            />
          ) : null}
          {folderCode === 'DRAFT' ? (
            <Segmented
              block
              size="small"
              style={{ marginTop: 8 }}
              value={draftSource}
              onChange={(value) => {
                setCurrent(1);
                setDraftSource(value as 'LOCAL' | 'SERVER');
              }}
              options={[
                { label: t('mail.source.local'), value: 'LOCAL' },
                { label: t('mail.source.server'), value: 'SERVER' },
              ]}
            />
          ) : null}
        </div>

        <div style={{ flex: 1, overflow: 'auto', minHeight: 0 }}>
          {listLoading ? (
            <div style={{ padding: 40, textAlign: 'center' }}>
              <Spin />
            </div>
          ) : localDraftView ? (
            drafts.length === 0 ? (
              <Empty
                style={{ marginTop: 48 }}
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={t('mail.draft.empty')}
              />
            ) : (
              drafts.map((draft) => (
                <div
                  key={draft.id}
                  onClick={() => openCompose({ draft })}
                  style={{
                    padding: '10px 12px',
                    borderBottom: '1px solid #f5f5f5',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <Typography.Text strong ellipsis style={{ flex: 1 }}>
                      {draft.subject || t('mail.noSubject')}
                    </Typography.Text>
                    <Typography.Text
                      type="secondary"
                      style={{ fontSize: 12, whiteSpace: 'nowrap' }}
                    >
                      {formatListTime(draft.updateTime)}
                    </Typography.Text>
                  </div>
                  <div style={{ marginTop: 4, fontSize: 12, color: '#8c8c8c' }}>
                    <span style={{ marginRight: 8 }}>
                      {t('mail.to.prefix')}
                      {draft.toAddrs || t('mail.to.missing')}
                    </span>
                    <Button
                      type="link"
                      size="small"
                      danger
                      style={{ padding: 0, height: 'auto', fontSize: 12 }}
                      onClick={(event) => {
                        event.stopPropagation();
                        void handleDeleteDraft(draft);
                      }}
                    >
                      {t('common.delete')}
                    </Button>
                  </div>
                </div>
              ))
            )
          ) : rows.length === 0 ? (
            <Empty
              style={{ marginTop: 48 }}
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={t('mail.list.empty')}
            />
          ) : (
            rows.map((row) => {
              const active = row.id === selectedId;
              return (
                <div
                  key={row.id}
                  onClick={() => selectMessage(row.id)}
                  style={{
                    padding: '10px 12px',
                    borderBottom: '1px solid #f5f5f5',
                    cursor: 'pointer',
                    background: active ? '#e6f4ff' : 'transparent',
                    borderLeft: row.seen === 1 ? '3px solid transparent' : '3px solid #1677ff',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <Typography.Text
                      strong={row.seen !== 1}
                      ellipsis
                      style={{ flex: 1, fontSize: 13 }}
                    >
                      {row.fromName || row.fromAddr || t('mail.sender.unknown')}
                    </Typography.Text>
                    <Typography.Text
                      type="secondary"
                      style={{ fontSize: 12, whiteSpace: 'nowrap' }}
                    >
                      {formatListTime(row.sentTime)}
                    </Typography.Text>
                  </div>
                  <div style={{ marginTop: 2 }}>
                    <Typography.Text
                      ellipsis
                      style={{ fontSize: 13, fontWeight: row.seen !== 1 ? 600 : 400 }}
                    >
                      {row.subject || t('mail.noSubject')}
                    </Typography.Text>
                  </div>
                  <div
                    style={{
                      marginTop: 2,
                      fontSize: 12,
                      color: '#8c8c8c',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {row.flagged === 1 ? (
                      <span style={{ color: '#faad14', marginRight: 4 }}>★</span>
                    ) : null}
                    {row.hasAttachment === 1 ? <span style={{ marginRight: 4 }}>📎</span> : null}
                    {row.preview || ''}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div style={{ padding: '6px 8px', borderTop: '1px solid #f0f0f0', flex: '0 0 auto' }}>
          <Pagination
            size="small"
            simple
            current={current}
            pageSize={PAGE_SIZE}
            total={localDraftView ? draftTotal : total}
            onChange={setCurrent}
            style={{ textAlign: 'center' }}
          />
        </div>
      </div>

      {/* 第三栏：阅读区 */}
      <div style={{ ...PANE_STYLE, flex: 1, minWidth: 0 }}>
        {localDraftView ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
            }}
          >
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('mail.draft.pick')} />
          </div>
        ) : (
          <MailReader
            message={detail}
            loading={detailLoading}
            onToggleFlag={handleToggleFlag}
            onToggleSeen={handleToggleSeen}
            onDelete={handleDelete}
            onReply={(target) => openCompose({ reply: target })}
          />
        )}
      </div>

      <ComposeModal
        open={composeOpen}
        accounts={accounts}
        defaultAccountId={accountId}
        draft={editingDraft}
        replyTo={replyTo}
        onClose={() => setComposeOpen(false)}
        onChanged={() => {
          void loadList();
          void loadFolders();
          void loadUnread();
        }}
      />
    </div>
  );
}
