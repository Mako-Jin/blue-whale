package com.bluewhale.oa.common.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.annotation.DbType;
import com.baomidou.mybatisplus.core.toolkit.IdWorker;
import com.bluewhale.common.mybatis.config.DatabaseProperties;
import com.bluewhale.common.mybatis.config.DbTypeParser;
import com.bluewhale.common.tenant.TenantContext;
import com.bluewhale.oa.common.domain.repository.SequenceRepository;
import com.bluewhale.oa.common.infrastructure.persistence.mapper.OaSequenceMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

/**
 * 业务序列号仓储实现（MyBatis-Plus）。
 *
 * <p>按方言选择原子递增语句：MySQL/OceanBase 用 {@code ON DUPLICATE KEY UPDATE}，
 * 金仓/openGauss 用 {@code ON CONFLICT ... RETURNING}（单语句取回序号）。</p>
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class SequenceRepositoryImpl implements SequenceRepository {

    private final OaSequenceMapper oaSequenceMapper;

    private final DatabaseProperties databaseProperties;

    @Override
    public long nextValue(String bizType, String period) {
        Long tenantId = TenantContext.requireId();
        DbType dbType = DbTypeParser.parse(databaseProperties.getType());
        if (dbType == DbType.KINGBASE_ES || dbType == DbType.OPENGAUSS) {
            Long value = oaSequenceMapper.upsertIncrementReturning(
                    IdWorker.getId(), tenantId, bizType, period);
            return value == null ? 1L : value;
        }
        oaSequenceMapper.upsertIncrement(IdWorker.getId(), tenantId, bizType, period);
        Long current = oaSequenceMapper.selectCurrentValue(tenantId, bizType, period);
        return current == null ? 1L : current;
    }
}
