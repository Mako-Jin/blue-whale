package com.bluewhale.mail.service.impl;

import com.baomidou.mybatisplus.core.MybatisConfiguration;
import com.baomidou.mybatisplus.core.metadata.TableInfoHelper;
import com.bluewhale.common.tenant.TenantContext;
import com.bluewhale.mail.config.MailProperties;
import com.bluewhale.mail.po.MailAccountPo;
import com.bluewhale.mail.po.MailFolderPo;
import com.bluewhale.mail.po.MailMessagePo;
import com.bluewhale.mail.mapper.MailAccountMapper;
import com.bluewhale.mail.mapper.MailFolderMapper;
import com.bluewhale.mail.mapper.MailMessageMapper;
import com.bluewhale.mail.service.MailAccountService;
import com.bluewhale.mail.service.MailDeliveryReportService;
import com.bluewhale.mail.service.MailFolderService;
import com.bluewhale.mail.service.MailRuleService;
import com.bluewhale.mail.service.MailSearchService;
import com.bluewhale.mail.support.FetchedMail;
import com.bluewhale.mail.support.FetchResult;
import com.bluewhale.mail.support.MailImapSupport;
import com.bluewhale.mail.vo.MailFolderSyncVO;
import org.apache.ibatis.builder.MapperBuilderAssistant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * 收信同步测试：UIDVALIDITY 变化必须清空旧邮件与索引后重建，多实例同步靠账号租约互斥。
 *
 * @author BlueWhale
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class MailSyncServiceImplTest {

    @Mock
    private MailAccountMapper accountMapper;

    @Mock
    private MailFolderMapper folderMapper;

    @Mock
    private MailMessageMapper messageMapper;

    @Mock
    private MailAccountService accountService;

    @Mock
    private MailFolderService folderService;

    @Mock
    private MailImapSupport imapSupport;

    @Mock
    private MailSearchService searchService;

    @Mock
    private MailDeliveryReportService deliveryReportService;

    @Mock
    private MailRuleService ruleService;

    private MailSyncServiceImpl service;

    /**
     * 初始化被测对象
     *
     * <p>{@code LambdaQueryWrapper.select(列)} 依赖 MyBatis-Plus 的实体元数据缓存，
     * 纯单测没有 Spring 上下文时必须手动注册一次，否则构造 wrapper 会抛
     * 「can not find lambda cache」。</p>
     */
    @BeforeEach
    void setUp() {
        TableInfoHelper.initTableInfo(new MapperBuilderAssistant(new MybatisConfiguration(), ""),
                MailMessagePo.class);
        service = new MailSyncServiceImpl(accountMapper, folderMapper, messageMapper, accountService,
                folderService, imapSupport, searchService, deliveryReportService, ruleService,
                new MailProperties());
    }

    @Test
    @DisplayName("UIDVALIDITY 变化时清空该文件夹的邮件与索引后按新 UID 重建")
    void shouldClearFolderAndReindexWhenUidValidityChanged() {
        MailAccountPo account = new MailAccountPo();
        account.setId(1L);
        MailFolderPo folder = new MailFolderPo();
        folder.setId(11L);
        folder.setAccountId(1L);
        folder.setFolderCode("INBOX");
        folder.setFolderType("SYSTEM");
        folder.setImapName("INBOX");
        folder.setSortNo(0);
        folder.setLastUid(5L);
        folder.setUidValidity(100L);
        MailMessagePo stale = new MailMessagePo();
        stale.setId(99L);
        stale.setUid(7L);
        stale.setUidValidity(100L);
        stale.setFolderId(11L);
        stale.setImapFolderId(11L);
        stale.setSubject("旧主题");
        stale.setPreview("旧摘要");
        stale.setBodyText("旧正文");
        stale.setSeen(0);
        stale.setFlagged(0);
        FetchedMail reused = new FetchedMail(7L, "<new@example.com>", "新主题", "a@example.com", "A",
                "me@example.com", null, LocalDateTime.now(), 2048L, true, false, "text/plain");

        when(accountService.requireOwned(1L, 2L)).thenReturn(account);
        when(accountMapper.claimSyncLease(any(), any(), anyInt())).thenReturn(1);
        when(folderService.syncFromServer(account)).thenReturn(new MailFolderSyncVO());
        when(folderMapper.selectList(any())).thenReturn(List.of(folder));
        when(ruleService.loadEnabled(1L)).thenReturn(List.of());
        when(imapSupport.fetchSince(any(), any(), anyInt()))
                .thenReturn(new FetchResult(List.of(reused), 200L));
        // 第一次查是「清空前的旧邮件」，清空后 findByUid 不应再命中
        when(messageMapper.selectList(any())).thenReturn(List.of(stale), List.of());
        when(messageMapper.deleteByImapFolderPhysically(1L, 11L)).thenReturn(1);

        service.syncAccount(1L, 2L);

        // 旧索引必须先删，否则会剩下一批指向已删行的检索结果
        verify(searchService).remove(99L);
        verify(messageMapper).deleteByImapFolderPhysically(1L, 11L);
        ArgumentCaptor<MailMessagePo> captor = ArgumentCaptor.forClass(MailMessagePo.class);
        verify(messageMapper).insert(captor.capture());
        assertEquals("新主题", captor.getValue().getSubject());
        assertEquals(200L, captor.getValue().getUidValidity());
        verify(searchService).index(captor.getValue());
        verify(accountMapper).releaseSyncLease(eq(1L), any());
    }

    @Test
    @DisplayName("定时同步逐账号切换租户上下文并在结束后恢复")
    void shouldSwitchTenantPerAccountAndRestore() {
        MailAccountPo account = new MailAccountPo();
        account.setId(1L);
        account.setTenantId(7L);
        when(accountMapper.selectSyncTargetsAcrossTenants()).thenReturn(List.of(account));
        when(accountMapper.claimSyncLease(any(), any(), anyInt())).thenReturn(1);
        when(folderService.syncFromServer(account)).thenReturn(new MailFolderSyncVO());
        when(folderMapper.selectList(any())).thenReturn(List.of());
        when(ruleService.loadEnabled(1L)).thenReturn(List.of());
        when(accountMapper.updateById(any(MailAccountPo.class))).thenReturn(1);

        TenantContext.set(99L);
        try {
            service.syncAll();
            // 同步在账号租户下完成，结束后必须恢复调用前的上下文
            assertEquals(99L, TenantContext.get());
            verify(accountMapper).updateById(account);
            verify(accountMapper).releaseSyncLease(eq(1L), any());
        } finally {
            TenantContext.set(null);
        }
    }

    @Test
    @DisplayName("租约被其他实例占用时跳过该账号")
    void shouldSkipAccountWhenLeaseHeldByAnotherInstance() {
        MailAccountPo account = new MailAccountPo();
        account.setId(1L);
        when(accountMapper.selectSyncTargetsAcrossTenants()).thenReturn(List.of(account));
        when(accountMapper.claimSyncLease(any(), any(), anyInt())).thenReturn(0);

        assertEquals(0, service.syncAll());
        verify(folderService, never()).syncFromServer(account);
        verify(accountMapper, never()).releaseSyncLease(any(), any());
    }
}
