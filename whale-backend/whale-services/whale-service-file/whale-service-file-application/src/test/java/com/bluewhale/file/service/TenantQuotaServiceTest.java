package com.bluewhale.file.service;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.tenant.TenantContext;
import com.bluewhale.file.config.FileProperties;
import com.bluewhale.file.domain.file.repository.TenantQuotaRepository;
import com.bluewhale.file.domain.model.vo.TenantQuotaSetting;
import com.bluewhale.file.model.result.FileQuotaSettingsResult;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * 租户差异化配额设置测试：覆盖来源判定、覆盖优先、仓储异常降级与负数拒绝。
 *
 * @author BlueWhale
 */
class TenantQuotaServiceTest {

    private static final long TENANT_ID = 11L;

    private final TenantQuotaRepository repository = mock(TenantQuotaRepository.class);

    private final FileProperties fileProperties = new FileProperties();

    private final TenantQuotaService service = new TenantQuotaService(repository, fileProperties);

    @AfterEach
    void clearTenant() {
        TenantContext.clear();
    }

    @Test
    @DisplayName("无租户上下文：返回全局配置且不查仓储")
    void shouldReturnGlobalWithoutTenant() {
        fileProperties.getQuota().setTenantBytes(100L);
        fileProperties.getQuota().setBucketBytes(50L);

        FileQuotaSettingsResult result = service.currentSettings();

        assertNull(result.tenantId());
        assertEquals(100L, result.tenantBytes());
        assertEquals(50L, result.bucketBytes());
        assertEquals(FileQuotaSettingsResult.SOURCE_GLOBAL, result.source());
        verify(repository, never()).findByTenantId(any());
    }

    @Test
    @DisplayName("有租户覆盖：返回覆盖值与 OVERRIDE 来源")
    void shouldReturnOverrideWhenPresent() {
        TenantContext.set(TENANT_ID);
        when(repository.findByTenantId(TENANT_ID))
                .thenReturn(Optional.of(new TenantQuotaSetting(TENANT_ID, 900L, 300L)));

        FileQuotaSettingsResult result = service.currentSettings();

        assertEquals(TENANT_ID, result.tenantId());
        assertEquals(900L, result.tenantBytes());
        assertEquals(300L, result.bucketBytes());
        assertEquals(FileQuotaSettingsResult.SOURCE_OVERRIDE, result.source());
    }

    @Test
    @DisplayName("无租户覆盖：回落全局配置并标记 GLOBAL")
    void shouldFallBackToGlobalWhenNoOverride() {
        TenantContext.set(TENANT_ID);
        fileProperties.getQuota().setTenantBytes(700L);
        fileProperties.getQuota().setBucketBytes(70L);
        when(repository.findByTenantId(TENANT_ID)).thenReturn(Optional.empty());

        FileQuotaSettingsResult result = service.currentSettings();

        assertEquals(700L, result.tenantBytes());
        assertEquals(70L, result.bucketBytes());
        assertEquals(FileQuotaSettingsResult.SOURCE_GLOBAL, result.source());
    }

    @Test
    @DisplayName("生效配额：租户覆盖优先于全局配置")
    void shouldPreferOverrideForEffectiveQuota() {
        TenantContext.set(TENANT_ID);
        fileProperties.getQuota().setTenantBytes(700L);
        fileProperties.getQuota().setBucketBytes(70L);
        when(repository.findByTenantId(TENANT_ID))
                .thenReturn(Optional.of(new TenantQuotaSetting(TENANT_ID, 900L, 300L)));

        assertEquals(900L, service.effectiveTenantBytes());
        assertEquals(300L, service.effectiveBucketBytes());
    }

    @Test
    @DisplayName("仓储异常：上传链路按全局配置放行并告警，不抛出")
    void shouldFallBackWhenRepositoryFails() {
        TenantContext.set(TENANT_ID);
        fileProperties.getQuota().setTenantBytes(700L);
        fileProperties.getQuota().setBucketBytes(70L);
        when(repository.findByTenantId(TENANT_ID)).thenThrow(new IllegalStateException("db down"));

        assertEquals(700L, service.effectiveTenantBytes());
        assertEquals(70L, service.effectiveBucketBytes());
    }

    @Test
    @DisplayName("保存：拒绝负数配额")
    void shouldRejectNegativeQuota() {
        BizException ex = assertThrows(BizException.class, () -> service.save(-1L, 0L));
        assertEquals(400, ex.getCode());
        verify(repository, never()).save(any());
    }

    @Test
    @DisplayName("保存：按当前租户写入覆盖设置")
    void shouldSaveCurrentTenantQuota() {
        TenantContext.set(TENANT_ID);
        when(repository.findByTenantId(TENANT_ID))
                .thenReturn(Optional.of(new TenantQuotaSetting(TENANT_ID, 1200L, 250L)));

        FileQuotaSettingsResult result = service.save(1200L, 250L);

        verify(repository).save(new TenantQuotaSetting(TENANT_ID, 1200L, 250L));
        assertEquals(1200L, result.tenantBytes());
        assertEquals(FileQuotaSettingsResult.SOURCE_OVERRIDE, result.source());
    }
}
