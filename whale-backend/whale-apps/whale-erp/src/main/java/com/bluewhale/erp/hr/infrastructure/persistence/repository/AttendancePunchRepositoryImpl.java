package com.bluewhale.erp.hr.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.erp.hr.domain.model.AttendancePunch;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.repository.AttendancePunchRepository;
import com.bluewhale.erp.hr.infrastructure.persistence.entity.AttendancePunchEntity;
import com.bluewhale.erp.hr.infrastructure.persistence.mapper.AttendancePunchMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 考勤打卡明细仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class AttendancePunchRepositoryImpl implements AttendancePunchRepository {

    private final AttendancePunchMapper attendancePunchMapper;

    @Override
    public List<AttendancePunch> page(HrQuery query) {
        Page<AttendancePunchEntity> page = attendancePunchMapper.selectPage(
                new Page<>(Math.max(query.getCurrent(), 1L), Math.max(query.getSize(), 1L)), filter(query));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(HrQuery query) {
        return attendancePunchMapper.selectCount(filter(query));
    }

    @Override
    public boolean exists(String employeeNo, LocalDateTime punchTime, String punchType) {
        return attendancePunchMapper.selectCount(new LambdaQueryWrapper<AttendancePunchEntity>()
                .eq(AttendancePunchEntity::getEmployeeNo, employeeNo)
                .eq(AttendancePunchEntity::getPunchTime, punchTime)
                .eq(AttendancePunchEntity::getPunchType, punchType)) > 0;
    }

    @Override
    public void insert(AttendancePunch punch) {
        AttendancePunchEntity entity = new AttendancePunchEntity();
        entity.setEmployeeNo(punch.getEmployeeNo());
        entity.setEmployeeName(punch.getEmployeeName());
        entity.setPunchDate(punch.getPunchDate());
        entity.setPunchTime(punch.getPunchTime());
        entity.setPunchType(punch.getPunchType());
        entity.setSource(punch.getSource());
        entity.setRemark(punch.getRemark());
        attendancePunchMapper.insert(entity);
        punch.setId(entity.getId());
    }

    /**
     * 构建查询条件。
     *
     * @param query 查询条件
     * @return Lambda 条件
     */
    private LambdaQueryWrapper<AttendancePunchEntity> filter(HrQuery query) {
        LambdaQueryWrapper<AttendancePunchEntity> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(query.getKeyword())) {
            wrapper.and(condition -> condition
                    .like(AttendancePunchEntity::getEmployeeNo, query.getKeyword())
                    .or()
                    .like(AttendancePunchEntity::getEmployeeName, query.getKeyword()));
        }
        if (StringUtils.hasText(query.getEmployeeNo())) {
            wrapper.eq(AttendancePunchEntity::getEmployeeNo, query.getEmployeeNo());
        }
        if (query.getFromDate() != null) {
            wrapper.ge(AttendancePunchEntity::getPunchDate, query.getFromDate());
        }
        if (query.getToDate() != null) {
            wrapper.le(AttendancePunchEntity::getPunchDate, query.getToDate());
        }
        return wrapper.orderByDesc(AttendancePunchEntity::getPunchTime)
                .orderByDesc(AttendancePunchEntity::getId);
    }

    /**
     * 实体转领域模型。
     *
     * @param entity 实体
     * @return 领域模型
     */
    private AttendancePunch toDomain(AttendancePunchEntity entity) {
        AttendancePunch punch = new AttendancePunch();
        punch.setId(entity.getId());
        punch.setEmployeeNo(entity.getEmployeeNo());
        punch.setEmployeeName(entity.getEmployeeName());
        punch.setPunchDate(entity.getPunchDate());
        punch.setPunchTime(entity.getPunchTime());
        punch.setPunchType(entity.getPunchType());
        punch.setSource(entity.getSource());
        punch.setRemark(entity.getRemark());
        return punch;
    }
}
