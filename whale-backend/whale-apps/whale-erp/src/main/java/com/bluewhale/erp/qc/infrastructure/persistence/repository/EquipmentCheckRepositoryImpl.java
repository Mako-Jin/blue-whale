package com.bluewhale.erp.qc.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.erp.qc.domain.model.EquipmentCheck;
import com.bluewhale.erp.qc.domain.model.QcQuery;
import com.bluewhale.erp.qc.domain.repository.EquipmentCheckRepository;
import com.bluewhale.erp.qc.infrastructure.persistence.entity.EquipmentCheckEntity;
import com.bluewhale.erp.qc.infrastructure.persistence.mapper.EquipmentCheckMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Optional;

/**
 * 设备点检记录仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class EquipmentCheckRepositoryImpl implements EquipmentCheckRepository {

    /** 点检单号前缀 */
    private static final String CHECK_PREFIX = "EQCK-";

    /** 单号期间格式 */
    private static final DateTimeFormatter DOC_PERIOD_FORMATTER = DateTimeFormatter.ofPattern("yyyyMM");

    private final EquipmentCheckMapper equipmentCheckMapper;

    @Override
    public List<EquipmentCheck> page(QcQuery query) {
        Page<EquipmentCheckEntity> page = equipmentCheckMapper.selectPage(
                new Page<>(Math.max(query.getCurrent(), 1L), Math.max(query.getSize(), 1L)), filter(query));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(QcQuery query) {
        return equipmentCheckMapper.selectCount(filter(query));
    }

    @Override
    public Optional<EquipmentCheck> findByEquipmentAndDate(String equipmentNo, LocalDate checkDate) {
        EquipmentCheckEntity entity = equipmentCheckMapper.selectOne(new LambdaQueryWrapper<EquipmentCheckEntity>()
                .eq(EquipmentCheckEntity::getEquipmentNo, equipmentNo)
                .eq(EquipmentCheckEntity::getCheckDate, checkDate)
                .last("limit 1"));
        return entity == null ? Optional.empty() : Optional.of(toDomain(entity));
    }

    @Override
    public String nextCheckNo(LocalDate date) {
        String period = date.format(DOC_PERIOD_FORMATTER);
        long sequence = equipmentCheckMapper.selectCount(new LambdaQueryWrapper<EquipmentCheckEntity>()
                .likeRight(EquipmentCheckEntity::getCheckNo, CHECK_PREFIX + period)) + 1;
        return String.format("%s%s-%04d", CHECK_PREFIX, period, sequence);
    }

    @Override
    public void insert(EquipmentCheck check) {
        EquipmentCheckEntity entity = new EquipmentCheckEntity();
        fill(entity, check);
        equipmentCheckMapper.insert(entity);
        check.setId(entity.getId());
    }

    @Override
    public void update(EquipmentCheck check) {
        EquipmentCheckEntity entity = new EquipmentCheckEntity();
        entity.setId(check.getId());
        entity.setChecker(check.getChecker());
        entity.setResult(check.getResult());
        entity.setAbnormalDesc(check.getAbnormalDesc());
        entity.setRemark(check.getRemark());
        equipmentCheckMapper.updateById(entity);
    }

    /**
     * 构建查询条件。
     *
     * @param query 查询条件
     * @return Lambda 条件
     */
    private LambdaQueryWrapper<EquipmentCheckEntity> filter(QcQuery query) {
        LambdaQueryWrapper<EquipmentCheckEntity> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(query.getKeyword())) {
            wrapper.and(w -> w.like(EquipmentCheckEntity::getCheckNo, query.getKeyword())
                    .or().like(EquipmentCheckEntity::getEquipmentNo, query.getKeyword())
                    .or().like(EquipmentCheckEntity::getChecker, query.getKeyword()));
        }
        if (StringUtils.hasText(query.getEquipmentNo())) {
            wrapper.eq(EquipmentCheckEntity::getEquipmentNo, query.getEquipmentNo());
        }
        if (StringUtils.hasText(query.getStatus())) {
            wrapper.eq(EquipmentCheckEntity::getResult, query.getStatus());
        }
        if (query.getFromDate() != null) {
            wrapper.ge(EquipmentCheckEntity::getCheckDate, query.getFromDate());
        }
        if (query.getToDate() != null) {
            wrapper.le(EquipmentCheckEntity::getCheckDate, query.getToDate());
        }
        return wrapper.orderByDesc(EquipmentCheckEntity::getCheckDate)
                .orderByAsc(EquipmentCheckEntity::getEquipmentNo);
    }

    /**
     * 实体转领域模型。
     *
     * @param entity 实体
     * @return 领域模型
     */
    private EquipmentCheck toDomain(EquipmentCheckEntity entity) {
        EquipmentCheck check = new EquipmentCheck();
        check.setId(entity.getId());
        check.setCheckNo(entity.getCheckNo());
        check.setEquipmentNo(entity.getEquipmentNo());
        check.setCheckDate(entity.getCheckDate());
        check.setChecker(entity.getChecker());
        check.setResult(entity.getResult());
        check.setAbnormalDesc(entity.getAbnormalDesc());
        check.setRemark(entity.getRemark());
        return check;
    }

    /**
     * 领域模型写入实体。
     *
     * @param entity 实体
     * @param check 点检记录
     */
    private void fill(EquipmentCheckEntity entity, EquipmentCheck check) {
        entity.setCheckNo(check.getCheckNo());
        entity.setEquipmentNo(check.getEquipmentNo());
        entity.setCheckDate(check.getCheckDate());
        entity.setChecker(check.getChecker());
        entity.setResult(check.getResult());
        entity.setAbnormalDesc(check.getAbnormalDesc());
        entity.setRemark(check.getRemark());
    }
}
