package com.bluewhale.mail.service.impl;

import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.bluewhale.common.tenant.TenantContext;
import com.bluewhale.mail.config.MailProperties;
import com.bluewhale.mail.entity.MailAccount;
import com.bluewhale.mail.entity.MailFolder;
import com.bluewhale.mail.entity.MailMessage;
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
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * 收信同步测试：UIDVALIDITY 变化后复用 UID 的邮件必须被新快照覆盖。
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

    @BeforeEach
    void setUp() {
        service = new MailSyncServiceImpl(accountMapper, folderMapper, messageMapper, accountService,
                folderService, imapSupport, searchService, deliveryReportService, ruleService,
                new MailProperties());
    }

    @Test
    @DisplayName("UIDVALIDITY 变化时覆盖同 UID 的旧邮件内容并重建索引")
    void shouldOverwriteReusedUidWhenUidValidityChanged() {
        MailAccount account = new MailAccount();
        account.setId(1L);
        MailFolder folder = new MailFolder();
        folder.setId(11L);
        folder.setAccountId(1L);
        folder.setFolderCode("INBOX");
        folder.setFolderType("SYSTEM");
        folder.setImapName("INBOX");
        folder.setSortNo(0);
        folder.setLastUid(5L);
        folder.setUidValidity(100L);
        MailMessage existing = new MailMessage();
        existing.setId(99L);
        existing.setUid(7L);
        existing.setUidValidity(100L);
        existing.setFolderId(11L);
        existing.setImapFolderId(11L);
        existing.setSubject("旧主题");
        existing.setPreview("旧摘要");
        existing.setBodyText("旧正文");
        existing.setSeen(0);
        existing.setFlagged(0);
        FetchedMail reused = new FetchedMail(7L, "<new@example.com>", "新主题", "a@example.com", "A",
                "me@example.com", null, LocalDateTime.now(), 2048L, true, false, "text/plain");

        when(accountService.requireOwned(1L, 2L)).thenReturn(account);
        when(folderService.syncFromServer(account)).thenReturn(new MailFolderSyncVO());
        when(folderMapper.selectList(any())).thenReturn(List.of(folder));
        when(ruleService.loadEnabled(1L)).thenReturn(List.of());
        when(imapSupport.fetchSince(any(), any(), anyInt()))
                .thenReturn(new FetchResult(List.of(reused), 200L));
        when(messageMapper.selectList(any())).thenReturn(List.of(existing));
        when(messageMapper.update(isNull(), any(LambdaUpdateWrapper.class))).thenReturn(1);

        service.syncAccount(1L, 2L);

        assertEquals(200L, existing.getUidValidity());
        assertEquals("新主题", existing.getSubject());
        assertNull(existing.getBodyText());
        assertNull(existing.getPreview());
        verify(messageMapper).update(isNull(), any(LambdaUpdateWrapper.class));
        verify(messageMapper, never()).insert(any(MailMessage.class));
        verify(searchService).index(existing);
    }

    @Test
    @DisplayName("定时同步逐账号切换租户上下文并在结束后恢复")
    void shouldSwitchTenantPerAccountAndRestore() {
        MailAccount account = new MailAccount();
        account.setId(1L);
        account.setTenantId(7L);
        when(accountMapper.selectSyncTargetsAcrossTenants()).thenReturn(List.of(account));
        when(folderService.syncFromServer(account)).thenReturn(new MailFolderSyncVO());
        when(folderMapper.selectList(any())).thenReturn(List.of());
        when(ruleService.loadEnabled(1L)).thenReturn(List.of());
        when(accountMapper.updateById(any(MailAccount.class))).thenReturn(1);

        TenantContext.set(99L);
        try {
            service.syncAll();
            // 同步在账号租户下完成，结束后必须恢复调用前的上下文
            assertEquals(99L, TenantContext.get());
            verify(accountMapper).updateById(account);
        } finally {
            TenantContext.set(null);
        }
    }
}
