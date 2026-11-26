package com.bluewhale.file.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.Wrapper;
import com.bluewhale.file.domain.model.vo.TenantQuotaSetting;
import com.bluewhale.file.mapper.TenantQuotaMapper;
import com.bluewhale.file.po.TenantQuotaPo;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/**
 * {@link TenantQuotaRepositoryImpl} 单元测试：空值、空记录、插入与更新分支。
 *
 * @author BlueWhale
 */
class TenantQuotaRepositoryImplTest {

    private static final long TENANT_ID = 11L;

    private final TenantQuotaMapper mapper = mock(TenantQuotaMapper.class);

    private final TenantQuotaRepositoryImpl repository = new TenantQuotaRepositoryImpl(mapper);

    @Test
    @DisplayName("findByTenantId：租户为空时返回空且不查库")
    void shouldReturnEmptyWithoutTenant() {
        assertTrue(repository.findByTenantId(null).isEmpty());
        verifyNoInteractions(mapper);
    }

    @Test
    @DisplayName("findByTenantId：无记录返回空")
    void shouldReturnEmptyWhenNoRow() {
        when(mapper.selectOne(any(Wrapper.class))).thenReturn(null);

        assertTrue(repository.findByTenantId(TENANT_ID).isEmpty());
    }

    @Test
    @DisplayName("findByTenantId：映射租户配额，空值折 0")
    void shouldMapQuotaSetting() {
        TenantQuotaPo row = new TenantQuotaPo();
        row.setTenantId(TENANT_ID);
        row.setTenantBytes(900L);
        when(mapper.selectOne(any(Wrapper.class))).thenReturn(row);

        Optional<TenantQuotaSetting> result = repository.findByTenantId(TENANT_ID);

        assertTrue(result.isPresent());
        assertEquals(new TenantQuotaSetting(TENANT_ID, 900L, 0L), result.get());
    }

    @Test
    @DisplayName("save：无记录时插入")
    void shouldInsertWhenAbsent() {
        when(mapper.selectCount(any(Wrapper.class))).thenReturn(0L);

        repository.save(new TenantQuotaSetting(TENANT_ID, 900L, 300L));

        verify(mapper).insert(any(TenantQuotaPo.class));
        verify(mapper, never()).update(any(), any(Wrapper.class));
    }

    @Test
    @DisplayName("save：已有记录时更新")
    void shouldUpdateWhenPresent() {
        when(mapper.selectCount(any(Wrapper.class))).thenReturn(1L);

        repository.save(new TenantQuotaSetting(TENANT_ID, 900L, 300L));

        verify(mapper).update(any(TenantQuotaPo.class), any(Wrapper.class));
        verify(mapper, never()).insert(any(TenantQuotaPo.class));
    }

    @Test
    @DisplayName("save：设置为空时直接返回")
    void shouldIgnoreNullSetting() {
        repository.save(null);
        verifyNoInteractions(mapper);
    }
}
