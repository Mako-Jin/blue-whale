package com.bluewhale.file.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.bluewhale.file.domain.file.repository.TenantQuotaRepository;
import com.bluewhale.file.domain.model.vo.TenantQuotaSetting;
import com.bluewhale.file.mapper.TenantQuotaMapper;
import com.bluewhale.file.po.TenantQuotaPo;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

import java.util.Optional;

/**
 * {@link TenantQuotaRepository} 的 MyBatis-Plus 实现。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class TenantQuotaRepositoryImpl implements TenantQuotaRepository {

    private final TenantQuotaMapper tenantQuotaMapper;

    @Override
    public Optional<TenantQuotaSetting> findByTenantId(Long tenantId) {
        if (tenantId == null) {
            return Optional.empty();
        }
        TenantQuotaPo row = tenantQuotaMapper.selectOne(new LambdaQueryWrapper<TenantQuotaPo>()
                .eq(TenantQuotaPo::getTenantId, tenantId)
                .last("LIMIT 1"));
        if (row == null) {
            return Optional.empty();
        }
        return Optional.of(new TenantQuotaSetting(tenantId,
                zeroIfNull(row.getTenantBytes()), zeroIfNull(row.getBucketBytes())));
    }

    @Override
    public void save(TenantQuotaSetting setting) {
        if (setting == null || setting.tenantId() == null) {
            return;
        }
        TenantQuotaPo row = new TenantQuotaPo();
        row.setTenantId(setting.tenantId());
        row.setTenantBytes(setting.tenantBytes());
        row.setBucketBytes(setting.bucketBytes());
        LambdaQueryWrapper<TenantQuotaPo> condition = new LambdaQueryWrapper<TenantQuotaPo>()
                .eq(TenantQuotaPo::getTenantId, setting.tenantId());
        if (tenantQuotaMapper.selectCount(condition) > 0) {
            tenantQuotaMapper.update(row, condition);
        } else {
            tenantQuotaMapper.insert(row);
        }
    }

    /**
     * 空值折 0
     *
     * @param value 聚合值
     * @return 原值；{@code null} 时 0
     */
    private static long zeroIfNull(Long value) {
        return value == null ? 0L : value;
    }
}
