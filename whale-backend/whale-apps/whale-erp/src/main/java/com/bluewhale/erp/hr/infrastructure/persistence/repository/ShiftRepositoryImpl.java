package com.bluewhale.erp.hr.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.Shift;
import com.bluewhale.erp.hr.domain.repository.ShiftRepository;
import com.bluewhale.erp.hr.infrastructure.persistence.entity.ShiftEntity;
import com.bluewhale.erp.hr.infrastructure.persistence.mapper.ShiftMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;

/**
 * 考勤班次仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class ShiftRepositoryImpl implements ShiftRepository {

    private final ShiftMapper shiftMapper;

    @Override
    public List<Shift> page(HrQuery query) {
        Page<ShiftEntity> page = shiftMapper.selectPage(
                new Page<>(Math.max(query.getCurrent(), 1L), Math.max(query.getSize(), 1L)), filter(query));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(HrQuery query) {
        return shiftMapper.selectCount(filter(query));
    }

    @Override
    public Optional<Shift> findById(Long id) {
        return Optional.ofNullable(shiftMapper.selectById(id)).map(this::toDomain);
    }

    @Override
    public Optional<Shift> findByCode(String shiftCode) {
        return Optional.ofNullable(shiftMapper.selectOne(new LambdaQueryWrapper<ShiftEntity>()
                .eq(ShiftEntity::getShiftCode, shiftCode)
                .last("limit 1"))).map(this::toDomain);
    }

    @Override
    public void insert(Shift shift) {
        ShiftEntity entity = new ShiftEntity();
        fill(entity, shift);
        shiftMapper.insert(entity);
        shift.setId(entity.getId());
    }

    @Override
    public void update(Shift shift) {
        ShiftEntity entity = new ShiftEntity();
        entity.setId(shift.getId());
        fill(entity, shift);
        shiftMapper.updateById(entity);
    }

    /**
     * 构建查询条件。
     *
     * @param query 查询条件
     * @return Lambda 条件
     */
    private LambdaQueryWrapper<ShiftEntity> filter(HrQuery query) {
        LambdaQueryWrapper<ShiftEntity> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(query.getKeyword())) {
            wrapper.and(w -> w.like(ShiftEntity::getShiftCode, query.getKeyword())
                    .or().like(ShiftEntity::getName, query.getKeyword()));
        }
        if (StringUtils.hasText(query.getStatus())) {
            wrapper.eq(ShiftEntity::getStatus, query.getStatus());
        }
        return wrapper.orderByAsc(ShiftEntity::getShiftCode);
    }

    /**
     * 实体转领域模型。
     *
     * @param entity 实体
     * @return 领域模型
     */
    private Shift toDomain(ShiftEntity entity) {
        Shift shift = new Shift();
        shift.setId(entity.getId());
        shift.setShiftCode(entity.getShiftCode());
        shift.setName(entity.getName());
        shift.setStartTime(entity.getStartTime());
        shift.setEndTime(entity.getEndTime());
        shift.setWorkHours(entity.getWorkHours());
        shift.setStatus(entity.getStatus());
        shift.setRemark(entity.getRemark());
        return shift;
    }

    /**
     * 领域模型写入实体。
     *
     * @param entity 实体
     * @param shift  领域模型
     */
    private void fill(ShiftEntity entity, Shift shift) {
        entity.setShiftCode(shift.getShiftCode());
        entity.setName(shift.getName());
        entity.setStartTime(shift.getStartTime());
        entity.setEndTime(shift.getEndTime());
        entity.setWorkHours(shift.getWorkHours());
        entity.setStatus(shift.getStatus());
        entity.setRemark(shift.getRemark());
    }
}
