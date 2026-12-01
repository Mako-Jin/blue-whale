package com.bluewhale.erp.qc.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.erp.qc.domain.model.Fmea;
import com.bluewhale.erp.qc.domain.model.QcQuery;
import com.bluewhale.erp.qc.domain.repository.FmeaRepository;
import com.bluewhale.erp.qc.infrastructure.persistence.entity.FmeaEntity;
import com.bluewhale.erp.qc.infrastructure.persistence.mapper.FmeaMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Optional;

/**
 * FMEA 仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class FmeaRepositoryImpl implements FmeaRepository {

    /** 编号前缀 */
    private static final String DOC_PREFIX = "FMEA-";

    /** 编号期间格式 */
    private static final DateTimeFormatter DOC_PERIOD_FORMATTER = DateTimeFormatter.ofPattern("yyyyMM");

    private final FmeaMapper fmeaMapper;

    @Override
    public List<Fmea> page(QcQuery query) {
        Page<FmeaEntity> page = fmeaMapper.selectPage(
                new Page<>(Math.max(query.getCurrent(), 1L), Math.max(query.getSize(), 1L)), filter(query));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(QcQuery query) {
        return fmeaMapper.selectCount(filter(query));
    }

    @Override
    public Optional<Fmea> findById(Long id) {
        FmeaEntity entity = fmeaMapper.selectById(id);
        return entity == null ? Optional.empty() : Optional.of(toDomain(entity));
    }

    @Override
    public String nextFmeaNo(LocalDate date) {
        String period = date.format(DOC_PERIOD_FORMATTER);
        long sequence = fmeaMapper.selectCount(new LambdaQueryWrapper<FmeaEntity>()
                .likeRight(FmeaEntity::getFmeaNo, DOC_PREFIX + period)) + 1;
        return String.format("%s%s-%04d", DOC_PREFIX, period, sequence);
    }

    @Override
    public void insert(Fmea fmea) {
        FmeaEntity entity = new FmeaEntity();
        fill(entity, fmea);
        fmeaMapper.insert(entity);
        fmea.setId(entity.getId());
    }

    @Override
    public void update(Fmea fmea) {
        FmeaEntity entity = new FmeaEntity();
        entity.setId(fmea.getId());
        entity.setItemCode(fmea.getItemCode());
        entity.setItemName(fmea.getItemName());
        entity.setProcessName(fmea.getProcessName());
        entity.setFailureMode(fmea.getFailureMode());
        entity.setFailureEffect(fmea.getFailureEffect());
        entity.setFailureCause(fmea.getFailureCause());
        entity.setSeverity(fmea.getSeverity());
        entity.setOccurrence(fmea.getOccurrence());
        entity.setDetection(fmea.getDetection());
        entity.setRpn(fmea.getRpn());
        entity.setActionPlan(fmea.getActionPlan());
        entity.setResponsible(fmea.getResponsible());
        entity.setTargetDate(fmea.getTargetDate());
        entity.setStatus(fmea.getStatus());
        entity.setRemark(fmea.getRemark());
        fmeaMapper.updateById(entity);
    }

    /**
     * 构建查询条件。
     *
     * @param query 查询条件
     * @return Lambda 条件
     */
    private LambdaQueryWrapper<FmeaEntity> filter(QcQuery query) {
        LambdaQueryWrapper<FmeaEntity> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(query.getKeyword())) {
            wrapper.and(w -> w.like(FmeaEntity::getFmeaNo, query.getKeyword())
                    .or().like(FmeaEntity::getItemCode, query.getKeyword())
                    .or().like(FmeaEntity::getItemName, query.getKeyword())
                    .or().like(FmeaEntity::getProcessName, query.getKeyword())
                    .or().like(FmeaEntity::getFailureMode, query.getKeyword()));
        }
        if (StringUtils.hasText(query.getItemCode())) {
            wrapper.eq(FmeaEntity::getItemCode, query.getItemCode());
        }
        if (StringUtils.hasText(query.getStatus())) {
            wrapper.eq(FmeaEntity::getStatus, query.getStatus());
        }
        return wrapper.orderByDesc(FmeaEntity::getRpn).orderByDesc(FmeaEntity::getCreateTime);
    }

    /**
     * 实体转领域模型。
     *
     * @param entity 实体
     * @return 领域模型
     */
    private Fmea toDomain(FmeaEntity entity) {
        Fmea fmea = new Fmea();
        fmea.setId(entity.getId());
        fmea.setFmeaNo(entity.getFmeaNo());
        fmea.setItemCode(entity.getItemCode());
        fmea.setItemName(entity.getItemName());
        fmea.setProcessName(entity.getProcessName());
        fmea.setFailureMode(entity.getFailureMode());
        fmea.setFailureEffect(entity.getFailureEffect());
        fmea.setFailureCause(entity.getFailureCause());
        fmea.setSeverity(entity.getSeverity());
        fmea.setOccurrence(entity.getOccurrence());
        fmea.setDetection(entity.getDetection());
        fmea.setRpn(entity.getRpn());
        fmea.setActionPlan(entity.getActionPlan());
        fmea.setResponsible(entity.getResponsible());
        fmea.setTargetDate(entity.getTargetDate());
        fmea.setStatus(entity.getStatus());
        fmea.setRemark(entity.getRemark());
        return fmea;
    }

    /**
     * 领域模型写入实体。
     *
     * @param entity 实体
     * @param fmea 领域模型
     */
    private void fill(FmeaEntity entity, Fmea fmea) {
        entity.setFmeaNo(fmea.getFmeaNo());
        entity.setItemCode(fmea.getItemCode());
        entity.setItemName(fmea.getItemName());
        entity.setProcessName(fmea.getProcessName());
        entity.setFailureMode(fmea.getFailureMode());
        entity.setFailureEffect(fmea.getFailureEffect());
        entity.setFailureCause(fmea.getFailureCause());
        entity.setSeverity(fmea.getSeverity());
        entity.setOccurrence(fmea.getOccurrence());
        entity.setDetection(fmea.getDetection());
        entity.setRpn(fmea.getRpn());
        entity.setActionPlan(fmea.getActionPlan());
        entity.setResponsible(fmea.getResponsible());
        entity.setTargetDate(fmea.getTargetDate());
        entity.setStatus(fmea.getStatus());
        entity.setRemark(fmea.getRemark());
    }
}
