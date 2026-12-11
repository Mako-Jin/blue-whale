package com.bluewhale.mail.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import com.bluewhale.mail.config.MailProperties;
import com.bluewhale.mail.po.MailAccountPo;
import com.bluewhale.mail.po.MailFolderPo;
import com.bluewhale.mail.po.MailMessagePo;
import com.bluewhale.mail.po.MailRulePo;
import com.bluewhale.mail.mapper.MailAccountMapper;
import com.bluewhale.mail.mapper.MailFolderMapper;
import com.bluewhale.mail.mapper.MailMessageMapper;
import com.bluewhale.mail.service.MailAccountService;
import com.bluewhale.mail.service.MailDeliveryReportService;
import com.bluewhale.mail.service.MailFolderService;
import com.bluewhale.mail.service.MailRuleService;
import com.bluewhale.mail.service.MailSearchService;
import com.bluewhale.mail.service.MailSyncService;
import com.bluewhale.mail.support.FetchedMail;
import com.bluewhale.mail.support.FetchResult;
import com.bluewhale.mail.support.MailImapSupport;
import com.bluewhale.common.tenant.TenantContext;
import com.bluewhale.mail.vo.MailFolderSyncVO;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

/**
 * 收信同步服务实现。
 *
 * <p>同步是幂等的：以 {@code (account, folder, uid)} 为自然键，已存在则只刷新已读/星标状态；
 * 本地发出的副本（UID 为负）按 Message-ID 去重，避免与服务器回流的同一封邮件重复。</p>
 *
 * <p>并发保护分两层：进程内用 {@code synchronized} 串行；多实例部署时用
 * {@code mail_account} 上的同步租约列（见 {@code V8__sync_lease.sql}）保证
 * 同一账号同一时刻只有一个实例在拉取。租约带到期时间，实例被强杀后自动失效，
 * 不需要额外的人工解锁。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class MailSyncServiceImpl implements MailSyncService {

    /** 系统文件夹类型 */
    private static final String FOLDER_TYPE_SYSTEM = "SYSTEM";

    /** 收件箱编码（规则只作用于新到收件箱的邮件） */
    private static final String FOLDER_INBOX = "INBOX";

    /** 含附件的顶层 MIME 类型启发（真实结构打开详情时才解析） */
    private static final String MIME_MIXED = "multipart/mixed";

    /** 本实例标识：多实例部署时用于抢占账号同步租约，进程重启后自动换新 */
    private final String instanceId = "mail-" + UUID.randomUUID();

    private final MailAccountMapper accountMapper;

    private final MailFolderMapper folderMapper;

    private final MailMessageMapper messageMapper;

    private final MailAccountService accountService;

    private final MailFolderService folderService;

    private final MailImapSupport imapSupport;

    private final MailSearchService searchService;

    private final MailDeliveryReportService deliveryReportService;

    private final MailRuleService ruleService;

    private final MailProperties properties;

    @Override
    public int syncAccount(Long accountId, Long userId) {
        MailAccountPo account = accountService.requireOwned(accountId, userId);
        // 手动同步与定时同步走同一把租约锁：两个入口同时拉同一账号会双写唯一键
        if (!claim(accountId)) {
            throw new BizException(ErrorCode.REPEAT_SUBMIT, "mail.sync.busy", "该邮箱正在同步中，请稍后再试");
        }
        try {
            return doSync(account);
        } finally {
            accountMapper.releaseSyncLease(accountId, instanceId);
        }
    }

    @Override
    public int syncAll() {
        // 定时线程没有请求租户上下文：先忽略租户拦截器取全量账号，
        // 再逐账号切换 TenantContext，保证读写落在账号自己的租户下
        List<MailAccountPo> accounts = accountMapper.selectSyncTargetsAcrossTenants();
        int total = 0;
        for (MailAccountPo account : accounts) {
            Long previous = TenantContext.get();
            try {
                TenantContext.set(account.getTenantId() == null
                        ? TenantContext.DEFAULT_TENANT_ID : account.getTenantId());
                if (!claim(account.getId())) {
                    // 其他实例正在同步这个账号：跳过即可，下一轮再试
                    log.debug("账号同步租约被占用，跳过: accountId={}", account.getId());
                    continue;
                }
                try {
                    total += doSync(account);
                } finally {
                    accountMapper.releaseSyncLease(account.getId(), instanceId);
                }
            } catch (Exception e) {
                // 单账号失败不影响其余账号；连续失败应由监控告警而非重试风暴兜底
                log.warn("邮箱同步失败: accountId={}, reason={}", account.getId(), e.getMessage());
            } finally {
                TenantContext.set(previous);
            }
        }
        return total;
    }

    /**
     * 抢占账号同步租约
     *
     * @param accountId 账号ID
     * @return 抢到返回 {@code true}
     */
    private boolean claim(Long accountId) {
        return accountMapper.claimSyncLease(accountId, instanceId,
                properties.getSync().getLeaseSeconds()) > 0;
    }

    /**
     * 定时触发全量账号同步
     */
    @Scheduled(fixedDelayString = "${whale.mail.sync.fixed-delay-millis:300000}", initialDelay = 60_000)
    public void scheduledSync() {
        if (!properties.isSyncEnabled()) {
            return;
        }
        int added = syncAll();
        if (added > 0) {
            log.info("定时邮箱同步完成，新增邮件 {} 封", added);
        }
    }

    /**
     * 退信识别：只在顶层 Content-Type 是 {@code multipart/report} 时回源解析。
     *
     * <p>同步主流程不能被退信解析拖住甚至打断——退信是少数邮件，但一封畸形 DSN
     * 让整轮同步失败是不可接受的。因此这里吞掉异常，只记日志。</p>
     *
     * @param account 账号
     * @param folder 文件夹
     * @param mail 服务器快照
     * @param entity 已入库的邮件索引
     */
    private void ingestBounce(MailAccountPo account, MailFolderPo folder, FetchedMail mail, MailMessagePo entity) {
        String contentType = mail.contentType();
        if (contentType == null || !contentType.toLowerCase(Locale.ROOT).contains("multipart/report")) {
            return;
        }
        try {
            deliveryReportService.ingest(account, folder, entity);
        } catch (Exception e) {
            log.warn("退信回执处理失败: accountId={}, messageId={}, reason={}",
                    account.getId(), entity.getId(), e.getMessage());
        }
    }

    /**
     * 同步单个账号
     *
     * @param account 账号
     * @return 新增邮件数
     */
    private synchronized int doSync(MailAccountPo account) {
        refreshFolders(account);
        List<MailFolderPo> folders = folderMapper.selectList(new LambdaQueryWrapper<MailFolderPo>()
                .eq(MailFolderPo::getAccountId, account.getId())
                .orderByAsc(MailFolderPo::getSortNo));
        int added = 0;
        int customBudget = properties.getSync().getMaxCustomFolders();
        // 规则每轮只查一次：逐封查规则会让一轮几百封的同步变成几百次 SQL
        List<MailRulePo> inboxRules = ruleService.loadEnabled(account.getId());
        for (MailFolderPo folder : folders) {
            boolean custom = !FOLDER_TYPE_SYSTEM.equals(folder.getFolderType());
            if (custom) {
                if (customBudget <= 0) {
                    // 归档目录过多时按排序号截断，剩下的仍可在界面看到（点开时按需回源）
                    continue;
                }
                customBudget--;
            }
            int limit = custom ? properties.getSync().getCustomMaxMessages() : properties.getMaxMessagesPerSync();
            FetchResult result;
            try {
                result = imapSupport.fetchSince(account, folder, limit);
            } catch (Exception e) {
                log.warn("文件夹同步失败: accountId={}, folder={}, reason={}",
                        account.getId(), folder.getFolderCode(), e.getMessage());
                continue;
            }
            added += persist(account, folder, result, inboxRules);
        }
        // 租约列只由 claim/release 的专用 SQL 维护：这里先清掉内存值再整体更新，
        // 避免把扫描账号时读到的旧租约原样写回（updateById 忽略 null，不会误清库里的租约）
        account.setSyncLeaseOwner(null);
        account.setSyncLeaseUntil(null);
        account.setLastSyncTime(LocalDateTime.now());
        accountMapper.updateById(account);
        return added;
    }

    /**
     * 探测服务器文件夹并与本地对齐
     *
     * <p>探测失败只降级、不中断：本地索引里的位点仍然有效，按上一轮的文件夹集合继续增量，
     * 比整轮同步失败要好。文件夹探测是「让索引更完整」的优化，不是同步的前置条件。</p>
     *
     * @param account 账号
     */
    private void refreshFolders(MailAccountPo account) {
        try {
            MailFolderSyncVO stat = folderService.syncFromServer(account);
            if (stat.getAdded() > 0 || stat.getUpdated() > 0 || stat.getRemoved() > 0) {
                log.info("文件夹对齐完成: accountId={}, added={}, updated={}, removed={}",
                        account.getId(), stat.getAdded(), stat.getUpdated(), stat.getRemoved());
            }
        } catch (Exception e) {
            log.warn("文件夹探测失败，按本地索引继续同步: accountId={}, reason={}",
                    account.getId(), e.getMessage());
        }
    }

    /**
     * 落库单文件夹的拉取结果
     *
     * @param account 账号
     * @param folder 文件夹
     * @param result 拉取结果
     * @param inboxRules 启用中的收信规则（只有收件箱用得上）
     * @return 新增邮件数
     */
    private int persist(MailAccountPo account, MailFolderPo folder, FetchResult result, List<MailRulePo> inboxRules) {
        long uidValidity = result.uidValidity();
        boolean uidRebuilt = uidValidity > 0 && folder.getUidValidity() != null
                && folder.getUidValidity() != uidValidity;
        if (uidRebuilt) {
            // UIDVALIDITY 变化意味着服务器侧 UID 空间已重建：旧 UID 不再可信，同一 UID
            // 可能对应另一封邮件。本地必须整夹清空（库 + 索引）后按新 UID 重建，
            // 否则会同时出现「串号」与「旧邮件永远留在本地」两种脏数据
            rebuildFolder(account, folder);
            folder.setLastUid(0L);
        }
        if (uidValidity > 0) {
            // 必须在逐封落库之前更新：toEntity 读的是 folder 上的 UIDVALIDITY，
            // 放到循环之后会让本批邮件全部记成旧的（重建场景下等同于错误的归属）
            folder.setUidValidity(uidValidity);
        }
        long maxUid = folder.getLastUid() == null ? 0L : folder.getLastUid();
        boolean applyRules = FOLDER_INBOX.equals(folder.getFolderCode()) && !inboxRules.isEmpty();
        Set<Long> ruleTargets = new LinkedHashSet<>();
        int added = 0;
        for (FetchedMail mail : result.mails()) {
            maxUid = Math.max(maxUid, mail.uid());
            MailMessagePo existing = findByUid(account.getId(), folder.getId(), mail.uid());
            if (existing != null) {
                syncFlags(existing, mail);
                continue;
            }
            if (isDuplicateByMessageId(account.getId(), mail.messageId())) {
                // 本地发出的副本已占用同一 Message-ID
                continue;
            }
            MailMessagePo entity = toEntity(account, folder, mail);
            // 规则在建索引之前套用：先归类再写索引，索引里记的就是最终位置，
            // 不会出现「索引说在收件箱、库里已经在归档夹」这种需要重建才能好的一致性问题
            if (applyRules) {
                MailRulePo hit = ruleService.match(inboxRules, entity);
                if (hit != null) {
                    ruleService.recordHit(hit);
                    ruleTargets.add(entity.getFolderId());
                }
            }
            messageMapper.insert(entity);
            // 同步入口也是检索索引的写入口：Lucene 引擎下不写这里，新邮件就搜不到
            searchService.index(entity);
            ingestBounce(account, folder, mail, entity);
            added++;
        }
        folder.setLastUid(maxUid);
        folderMapper.updateById(folder);
        folderService.refreshCounters(folder.getId());
        for (Long targetId : ruleTargets) {
            if (!Objects.equals(targetId, folder.getId())) {
                folderService.refreshCounters(targetId);
            }
        }
        return added;
    }

    /**
     * 按 UID 查已有索引
     *
     * <p>锚点是 {@code imap_folder_id} 而不是展示用的 {@code folder_id}：
     * 规则把邮件归到别的文件夹之后，展示位置变了，但它在服务器上仍躺在原文件夹的原 UID，
     * 拿展示位置去查会查不到（进而每轮重复插入，撞唯一键）。</p>
     *
     * @param accountId 账号ID
     * @param imapFolderId 实际所在的 IMAP 文件夹ID
     * @param uid UID
     * @return 邮件；不存在返回 {@code null}
     */
    private MailMessagePo findByUid(Long accountId, Long imapFolderId, long uid) {
        List<MailMessagePo> found = messageMapper.selectList(new LambdaQueryWrapper<MailMessagePo>()
                .eq(MailMessagePo::getAccountId, accountId)
                .eq(MailMessagePo::getImapFolderId, imapFolderId)
                .eq(MailMessagePo::getUid, uid)
                .last("LIMIT 1"));
        return found.isEmpty() ? null : found.get(0);
    }

    /**
     * 判断同账号下是否已存在相同 Message-ID
     *
     * @param accountId 账号ID
     * @param messageId Message-ID
     * @return 存在返回 {@code true}
     */
    private boolean isDuplicateByMessageId(Long accountId, String messageId) {
        if (messageId == null || messageId.isBlank()) {
            return false;
        }
        Long count = messageMapper.selectCount(new LambdaQueryWrapper<MailMessagePo>()
                .eq(MailMessagePo::getAccountId, accountId)
                .eq(MailMessagePo::getMessageId, messageId));
        return count != null && count > 0;
    }

    /**
     * 刷新已有邮件的状态标记
     *
     * @param existing 已有索引
     * @param mail 服务器快照
     */
    private void syncFlags(MailMessagePo existing, FetchedMail mail) {
        int seen = mail.seen() ? 1 : 0;
        int flagged = mail.flagged() ? 1 : 0;
        if (Objects.equals(existing.getSeen(), seen) && Objects.equals(existing.getFlagged(), flagged)) {
            return;
        }
        existing.setSeen(seen);
        existing.setFlagged(flagged);
        messageMapper.updateById(existing);
    }

    /**
     * 清空某个 IMAP 文件夹在本地的邮件与检索索引（UIDVALIDITY 重建）。
     *
     * <p>顺序固定为「先删索引、再删库」：反过来的话，删库成功而索引删除失败时，
     * 检索会返回一批已不存在的 ID，列表为空但总数不为零，比全部搜不到更难排查。</p>
     *
     * <p>删除是物理删除，原因见 {@link MailMessageMapper#deleteByImapFolderPhysically}：
     * 唯一键不看逻辑删除列，留行会挡住新 UID 的插入。</p>
     *
     * @param account 账号
     * @param folder 文件夹
     */
    private void rebuildFolder(MailAccountPo account, MailFolderPo folder) {
        List<MailMessagePo> stale = messageMapper.selectList(new LambdaQueryWrapper<MailMessagePo>()
                .eq(MailMessagePo::getAccountId, account.getId())
                .eq(MailMessagePo::getImapFolderId, folder.getId())
                .select(MailMessagePo::getId, MailMessagePo::getFolderId));
        Set<Long> touched = new LinkedHashSet<>();
        for (MailMessagePo message : stale) {
            searchService.remove(message.getId());
            if (message.getFolderId() != null) {
                touched.add(message.getFolderId());
            }
        }
        messageMapper.deleteByImapFolderPhysically(account.getId(), folder.getId());
        for (Long folderId : touched) {
            folderService.refreshCounters(folderId);
        }
        log.warn("IMAP UIDVALIDITY 已重建，已清空该文件夹本地邮件与索引: accountId={}, folder={}, removed={}",
                account.getId(), folder.getFolderCode(), stale.size());
    }

    /**
     * 快照转实体
     *
     * @param account 账号
     * @param folder 文件夹
     * @param mail 快照
     * @return 实体
     */
    private MailMessagePo toEntity(MailAccountPo account, MailFolderPo folder, FetchedMail mail) {
        MailMessagePo message = new MailMessagePo();
        message.setAccountId(account.getId());
        message.setFolderId(folder.getId());
        message.setImapFolderId(folder.getId());
        message.setUid(mail.uid());
        message.setUidValidity(folder.getUidValidity());
        message.setMessageId(mail.messageId());
        message.setSubject(mail.subject());
        message.setFromAddr(mail.fromAddr());
        message.setFromName(mail.fromName());
        message.setToAddrs(mail.toAddrs());
        message.setCcAddrs(mail.ccAddrs());
        message.setSentTime(mail.sentTime() == null ? LocalDateTime.now() : mail.sentTime());
        message.setReceivedTime(LocalDateTime.now());
        message.setSizeBytes(mail.sizeBytes());
        // 附件标记只能靠顶层 Content-Type 猜：multipart/mixed 是「带附件」的通用信号，
        // multipart/alternative 是纯文本+HTML，multipart/related 是内联图片。
        // 真正的结构在打开详情时才解析，那时可以用实际解析结果覆盖这个猜测。
        message.setHasAttachment(looksLikeAttachment(mail.contentType()) ? 1 : 0);
        message.setSeen(mail.seen() ? 1 : 0);
        message.setFlagged(mail.flagged() ? 1 : 0);
        message.setAnswered(0);
        message.setForwarded(0);
        message.setPriority(3);
        return message;
    }

    /**
     * 按顶层 Content-Type 判断是否可能带附件
     *
     * @param contentType 顶层 Content-Type
     * @return 可能带附件返回 {@code true}
     */
    private boolean looksLikeAttachment(String contentType) {
        return contentType != null && contentType.toLowerCase(Locale.ROOT).contains(MIME_MIXED);
    }
}
