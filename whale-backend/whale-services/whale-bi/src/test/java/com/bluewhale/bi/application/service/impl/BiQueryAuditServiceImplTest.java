package com.bluewhale.bi.application.service.impl;

import com.bluewhale.bi.application.support.QueryAuditEntry;
import com.bluewhale.bi.domain.model.BiQueryLog;
import com.bluewhale.bi.domain.model.QueryChannel;
import com.bluewhale.bi.domain.repository.BiQueryLogRepository;
import com.bluewhale.common.tenant.TenantContext;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

/**
 * 查询审计写入测试：摘要、租户未知跳过、写入失败不阻断。
 *
 * @author BlueWhale
 */
@ExtendWith(MockitoExtension.class)
class BiQueryAuditServiceImplTest {

    @Mock
    private BiQueryLogRepository queryLogRepository;

    @InjectMocks
    private BiQueryAuditServiceImpl auditService;

    @AfterEach
    void clearTenant() {
        TenantContext.clear();
    }

    @Test
    void shouldWriteDigestsOnly() {
        QueryAuditEntry entry = QueryAuditEntry.of(QueryChannel.EMBED);
        entry.setTenantId(9L);
        entry.setShareCode("share_1");
        entry.setSql("SELECT tenant_id, amount FROM v_bi_sales WHERE tenant_id = ?");
        entry.setParams(List.of(9L));
        entry.setScopeType("TENANT");
        entry.setRowCount(3);
        entry.setCostMs(12L);
        entry.setAnonymous(true);

        auditService.record(entry);

        ArgumentCaptor<BiQueryLog> captor = ArgumentCaptor.forClass(BiQueryLog.class);
        verify(queryLogRepository).insert(captor.capture());
        BiQueryLog log = captor.getValue();
        assertEquals(QueryChannel.EMBED, log.getChannel());
        assertEquals("share_1", log.getShareCode());
        assertNull(log.getBlockedReason());
        assertEquals(64, log.getSqlDigest().length());
        assertEquals(64, log.getParamsDigest().length());
        assertEquals(64, log.getScopeDigest().length());
        assertEquals(3, log.getRowCount());
        assertEquals(12L, log.getCostMs());
        assertEquals(true, log.isAnonymous());
    }

    @Test
    void shouldSkipWhenTenantUnknown() {
        QueryAuditEntry entry = QueryAuditEntry.of(QueryChannel.OPENAPI);

        auditService.recordBlocked(entry, "签名校验失败");

        verify(queryLogRepository, never()).insert(any());
    }

    @Test
    void shouldRecordBlockedReason() {
        QueryAuditEntry entry = QueryAuditEntry.of(QueryChannel.EMBED);
        entry.setTenantId(1L);

        auditService.recordBlocked(entry, "分享已撤销");

        ArgumentCaptor<BiQueryLog> captor = ArgumentCaptor.forClass(BiQueryLog.class);
        verify(queryLogRepository).insert(captor.capture());
        assertEquals("分享已撤销", captor.getValue().getBlockedReason());
        assertNull(captor.getValue().getSqlDigest());
    }

    @Test
    void shouldSwallowRepositoryFailure() {
        QueryAuditEntry entry = QueryAuditEntry.of(QueryChannel.ADMIN);
        entry.setTenantId(1L);
        entry.setSql("SELECT 1");
        doThrow(new IllegalStateException("db down")).when(queryLogRepository).insert(any());

        assertDoesNotThrow(() -> auditService.record(entry));
        assertNotNull(entry.getSql());
        assertNull(TenantContext.get());
    }
}
