package com.bluewhale.erp.hr.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.Schedule;
import com.bluewhale.erp.hr.domain.repository.ScheduleRepository;
import com.bluewhale.erp.hr.infrastructure.persistence.entity.ScheduleEntity;
import com.bluewhale.erp.hr.infrastructure.persistence.mapper.ScheduleMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/**
 * 考勤排班仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class ScheduleRepositoryImpl implements ScheduleRepository {

    private final ScheduleMapper scheduleMapper;

    @Override
    public List<Schedule> page(HrQuery query) {
        Page<ScheduleEntity> page = scheduleMapper.selectPage(
                new Page<>(Math.max(query.getCurrent(), 1L), Math.max(query.getSize(), 1L)), filter(query));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(HrQuery query) {
        return scheduleMapper.selectCount(filter(query));
    }

    @Override
    public Optional<Schedule> find(String employeeNo, LocalDate workDate) {
        return Optional.ofNullable(scheduleMapper.selectOne(new LambdaQueryWrapper<ScheduleEntity>()
                .eq(ScheduleEntity::getEmployeeNo, employeeNo)
                .eq(ScheduleEntity::getWorkDate, workDate)
                .last("limit 1"))).map(this::toDomain);
    }

    @Override
    public void insert(Schedule schedule) {
        ScheduleEntity entity = new ScheduleEntity();
        fill(entity, schedule);
        scheduleMapper.insert(entity);
        schedule.setId(entity.getId());
    }

    @Override
    public void update(Schedule schedule) {
        ScheduleEntity entity = new ScheduleEntity();
        entity.setId(schedule.getId());
        entity.setShiftCode(schedule.getShiftCode());
        entity.setRemark(schedule.getRemark());
        scheduleMapper.updateById(entity);
    }

    /**
     * 构建查询条件。
     *
     * @param query 查询条件
     * @return Lambda 条件
     */
    private LambdaQueryWrapper<ScheduleEntity> filter(HrQuery query) {
        LambdaQueryWrapper<ScheduleEntity> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(query.getKeyword())) {
            wrapper.like(ScheduleEntity::getEmployeeNo, query.getKeyword());
        }
        if (StringUtils.hasText(query.getEmployeeNo())) {
            wrapper.eq(ScheduleEntity::getEmployeeNo, query.getEmployeeNo());
        }
        if (query.getFromDate() != null) {
            wrapper.ge(ScheduleEntity::getWorkDate, query.getFromDate());
        }
        if (query.getToDate() != null) {
            wrapper.le(ScheduleEntity::getWorkDate, query.getToDate());
        }
        return wrapper.orderByDesc(ScheduleEntity::getWorkDate)
                .orderByAsc(ScheduleEntity::getEmployeeNo);
    }

    /**
     * 实体转领域模型。
     *
     * @param entity 实体
     * @return 领域模型
     */
    private Schedule toDomain(ScheduleEntity entity) {
        Schedule schedule = new Schedule();
        schedule.setId(entity.getId());
        schedule.setEmployeeNo(entity.getEmployeeNo());
        schedule.setWorkDate(entity.getWorkDate());
        schedule.setShiftCode(entity.getShiftCode());
        schedule.setRemark(entity.getRemark());
        return schedule;
    }

    /**
     * 领域模型写入实体。
     *
     * @param entity   实体
     * @param schedule 领域模型
     */
    private void fill(ScheduleEntity entity, Schedule schedule) {
        entity.setEmployeeNo(schedule.getEmployeeNo());
        entity.setWorkDate(schedule.getWorkDate());
        entity.setShiftCode(schedule.getShiftCode());
        entity.setRemark(schedule.getRemark());
    }
}
