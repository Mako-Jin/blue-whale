package com.bluewhale.mail.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.bluewhale.mail.config.MailProperties;
import com.bluewhale.mail.entity.MailAccount;
import com.bluewhale.mail.entity.MailFolder;
import com.bluewhale.mail.entity.MailMessage;
import com.bluewhale.mail.entity.MailRule;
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

/**
 * 收信同步服务实现。
 *
 * <p>同步是幂等的：以 {@code (account, folder, uid)} 为自然键，已存在则只刷新已读/星标状态；
 * 本地发出的副本（UID 为负）按 Message-ID 去重，避免与服务器回流的同一封邮件重复。</p>
 *
 * <p>并发保护用进程内同步块：同步是有状态的长任务，单实例串行足够；多实例部署时
 * 需换成分布式锁（Redisson 已在 starter 中），见类尾注。</p>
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
        MailAccount account = accountService.requireOwned(accountId, userId);
        return doSync(account);
    }

    @Override
    public int syncAll() {
        // 定时线程没有请求租户上下文：先忽略租户拦截器取全量账号，
        // 再逐账号切换 TenantContext，保证读写落在账号自己的租户下
        List<MailAccount> accounts = accountMapper.selectSyncTargetsAcrossTenants();
        int total = 0;
        for (MailAccount account : accounts) {
            Long previous = TenantContext.get();
            try {
                TenantContext.set(account.getTenantId() == null
                        ? TenantContext.DEFAULT_TENANT_ID : account.getTenantId());
                total += doSync(account);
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
    private void ingestBounce(MailAccount account, MailFolder folder, FetchedMail mail, MailMessage entity) {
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
    private synchronized int doSync(MailAccount account) {
        refreshFolders(account);
        List<MailFolder> folders = folderMapper.selectList(new LambdaQueryWrapper<MailFolder>()
                .eq(MailFolder::getAccountId, account.getId())
                .orderByAsc(MailFolder::getSortNo));
        int added = 0;
        int customBudget = properties.getSync().getMaxCustomFolders();
        // 规则每轮只查一次：逐封查规则会让一轮几百封的同步变成几百次 SQL
        List<MailRule> inboxRules = ruleService.loadEnabled(account.getId());
        for (MailFolder folder : folders) {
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
    private void refreshFolders(MailAccount account) {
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
    private int persist(MailAccount account, MailFolder folder, FetchResult result, List<MailRule> inboxRules) {
        long uidValidity = result.uidValidity();
        boolean uidRebuilt = uidValidity > 0 && folder.getUidValidity() != null
                && folder.getUidValidity() != uidValidity;
        if (uidRebuilt) {
            // UIDVALIDITY 变化意味着服务器侧 UID 空间已重建，旧位点不可信；
            // 同一 UID 现在可能对应另一封邮件，必须用新快照覆盖旧内容，不能当成「已存在」跳过
            log.warn("IMAP UIDVALIDITY 已变化，将覆盖复用 UID 的邮件内容: accountId={}, folder={}, old={}, new={}",
                    account.getId(), folder.getFolderCode(), folder.getUidValidity(), uidValidity);
            folder.setLastUid(0L);
        }
        long maxUid = folder.getLastUid() == null ? 0L : folder.getLastUid();
        boolean applyRules = FOLDER_INBOX.equals(folder.getFolderCode()) && !inboxRules.isEmpty();
        Set<Long> ruleTargets = new LinkedHashSet<>();
        int added = 0;
        for (FetchedMail mail : result.mails()) {
            maxUid = Math.max(maxUid, mail.uid());
            MailMessage existing = findByUid(account.getId(), folder.getId(), mail.uid());
            if (existing != null) {
                if (uidRebuilt) {
                    refreshReused(existing, mail, uidValidity);
                } else {
                    syncFlags(existing, mail);
                }
                continue;
            }
            if (isDuplicateByMessageId(account.getId(), mail.messageId())) {
                // 本地发出的副本已占用同一 Message-ID
                continue;
            }
            MailMessage entity = toEntity(account, folder, mail);
            // 规则在建索引之前套用：先归类再写索引，索引里记的就是最终位置，
            // 不会出现「索引说在收件箱、库里已经在归档夹」这种需要重建才能好的一致性问题
            if (applyRules) {
                MailRule hit = ruleService.match(inboxRules, entity);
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
        if (uidValidity > 0) {
            folder.setUidValidity(uidValidity);
        }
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
    private MailMessage findByUid(Long accountId, Long imapFolderId, long uid) {
        List<MailMessage> found = messageMapper.selectList(new LambdaQueryWrapper<MailMessage>()
                .eq(MailMessage::getAccountId, accountId)
                .eq(MailMessage::getImapFolderId, imapFolderId)
                .eq(MailMessage::getUid, uid)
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
        Long count = messageMapper.selectCount(new LambdaQueryWrapper<MailMessage>()
                .eq(MailMessage::getAccountId, accountId)
                .eq(MailMessage::getMessageId, messageId));
        return count != null && count > 0;
    }

    /**
     * 刷新已有邮件的状态标记
     *
     * @param existing 已有索引
     * @param mail 服务器快照
     */
    private void syncFlags(MailMessage existing, FetchedMail mail) {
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
     * 覆盖被复用的 UID 上的旧邮件内容。
     *
     * <p>UIDVALIDITY 变化后，同一 UID 可能指向一封完全不同的邮件。此时若按常规只同步
     * 已读/星标，旧主题、旧正文与旧附件标记会挂在新邮件上，出现「串号」。
     * 正文缓存属于旧邮件，必须一并清空（用 UpdateWrapper 显式写 null，
     * {@code updateById} 会忽略 null 字段）。</p>
     *
     * @param existing 已入库的旧邮件
     * @param mail 服务器上的新快照
     * @param uidValidity 新的 UIDVALIDITY
     */
    private void refreshReused(MailMessage existing, FetchedMail mail, long uidValidity) {
        existing.setUidValidity(uidValidity);
        existing.setMessageId(mail.messageId());
        existing.setSubject(mail.subject());
        existing.setFromAddr(mail.fromAddr());
        existing.setFromName(mail.fromName());
        existing.setToAddrs(mail.toAddrs());
        existing.setCcAddrs(mail.ccAddrs());
        existing.setSentTime(mail.sentTime() == null ? LocalDateTime.now() : mail.sentTime());
        existing.setReceivedTime(LocalDateTime.now());
        existing.setSizeBytes(mail.sizeBytes());
        existing.setHasAttachment(looksLikeAttachment(mail.contentType()) ? 1 : 0);
        existing.setSeen(mail.seen() ? 1 : 0);
        existing.setFlagged(mail.flagged() ? 1 : 0);
        existing.setPreview(null);
        existing.setBodyText(null);
        existing.setBodyHtml(null);
        messageMapper.update(null, new LambdaUpdateWrapper<MailMessage>()
                .eq(MailMessage::getId, existing.getId())
                .set(MailMessage::getUidValidity, existing.getUidValidity())
                .set(MailMessage::getMessageId, existing.getMessageId())
                .set(MailMessage::getSubject, existing.getSubject())
                .set(MailMessage::getFromAddr, existing.getFromAddr())
                .set(MailMessage::getFromName, existing.getFromName())
                .set(MailMessage::getToAddrs, existing.getToAddrs())
                .set(MailMessage::getCcAddrs, existing.getCcAddrs())
                .set(MailMessage::getSentTime, existing.getSentTime())
                .set(MailMessage::getReceivedTime, existing.getReceivedTime())
                .set(MailMessage::getSizeBytes, existing.getSizeBytes())
                .set(MailMessage::getHasAttachment, existing.getHasAttachment())
                .set(MailMessage::getSeen, existing.getSeen())
                .set(MailMessage::getFlagged, existing.getFlagged())
                .set(MailMessage::getPreview, null)
                .set(MailMessage::getBodyText, null)
                .set(MailMessage::getBodyHtml, null));
        // 内容与位置都可能变化，索引必须重建，否则仍会按旧主题/正文命中
        searchService.index(existing);
    }

    /**
     * 快照转实体
     *
     * @param account 账号
     * @param folder 文件夹
     * @param mail 快照
     * @return 实体
     */
    private MailMessage toEntity(MailAccount account, MailFolder folder, FetchedMail mail) {
        MailMessage message = new MailMessage();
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
