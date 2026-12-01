package com.bluewhale.erp.qc.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.erp.qc.domain.model.OeeCollectBatch;
import com.bluewhale.erp.qc.domain.model.QcQuery;
import com.bluewhale.erp.qc.domain.repository.OeeCollectBatchRepository;
import com.bluewhale.erp.qc.infrastructure.persistence.entity.OeeCollectBatchEntity;
import com.bluewhale.erp.qc.infrastructure.persistence.mapper.OeeCollectBatchMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;

/**
 * OEE 采集批次仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class OeeCollectBatchRepositoryImpl implements OeeCollectBatchRepository {

    private final OeeCollectBatchMapper oeeCollectBatchMapper;

    @Override
    public List<OeeCollectBatch> page(QcQuery query) {
        Page<OeeCollectBatchEntity> page = oeeCollectBatchMapper.selectPage(
                new Page<>(Math.max(query.getCurrent(), 1L), Math.max(query.getSize(), 1L)), filter(query));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(QcQuery query) {
        return oeeCollectBatchMapper.selectCount(filter(query));
    }

    @Override
    public Optional<OeeCollectBatch> findByBatchNo(String batchNo) {
        OeeCollectBatchEntity entity = oeeCollectBatchMapper.selectOne(
                new LambdaQueryWrapper<OeeCollectBatchEntity>()
                        .eq(OeeCollectBatchEntity::getBatchNo, batchNo)
                        .last("limit 1"));
        return entity == null ? Optional.empty() : Optional.of(toDomain(entity));
    }

    @Override
    public void insert(OeeCollectBatch batch) {
        OeeCollectBatchEntity entity = new OeeCollectBatchEntity();
        entity.setBatchNo(batch.getBatchNo());
        entity.setSource(batch.getSource());
        entity.setRecordCount(batch.getRecordCount());
        entity.setSuccessCount(batch.getSuccessCount());
        entity.setStatus(batch.getStatus());
        entity.setCollectTime(batch.getCollectTime());
        entity.setRemark(batch.getRemark());
        oeeCollectBatchMapper.insert(entity);
        batch.setId(entity.getId());
    }

    /**
     * 构建查询条件。
     *
     * @param query 查询条件
     * @return Lambda 条件
     */
    private LambdaQueryWrapper<OeeCollectBatchEntity> filter(QcQuery query) {
        LambdaQueryWrapper<OeeCollectBatchEntity> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(query.getKeyword())) {
            wrapper.and(condition -> condition
                    .like(OeeCollectBatchEntity::getBatchNo, query.getKeyword())
                    .or()
                    .like(OeeCollectBatchEntity::getSource, query.getKeyword()));
        }
        if (StringUtils.hasText(query.getStatus())) {
            wrapper.eq(OeeCollectBatchEntity::getStatus, query.getStatus());
        }
        if (query.getFromDate() != null) {
            wrapper.ge(OeeCollectBatchEntity::getCollectTime, query.getFromDate().atStartOfDay());
        }
        if (query.getToDate() != null) {
            wrapper.lt(OeeCollectBatchEntity::getCollectTime, query.getToDate().plusDays(1).atStartOfDay());
        }
        return wrapper.orderByDesc(OeeCollectBatchEntity::getCollectTime);
    }

    /**
     * 实体转领域模型。
     *
     * @param entity 实体
     * @return 领域模型
     */
    private OeeCollectBatch toDomain(OeeCollectBatchEntity entity) {
        OeeCollectBatch batch = new OeeCollectBatch();
        batch.setId(entity.getId());
        batch.setBatchNo(entity.getBatchNo());
        batch.setSource(entity.getSource());
        batch.setRecordCount(entity.getRecordCount());
        batch.setSuccessCount(entity.getSuccessCount());
        batch.setStatus(entity.getStatus());
        batch.setCollectTime(entity.getCollectTime());
        batch.setRemark(entity.getRemark());
        return batch;
    }
}
