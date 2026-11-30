package com.bluewhale.erp.hr.domain.repository;

import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.Schedule;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/**
 * 考勤排班仓储。
 *
 * @author BlueWhale
 */
public interface ScheduleRepository {

    /**
     * 分页查询排班。
     *
     * @param query 查询条件
     * @return 排班列表
     */
    List<Schedule> page(HrQuery query);

    /**
     * 统计排班数量。
     *
     * @param query 查询条件
     * @return 总条数
     */
    long count(HrQuery query);

    /**
     * 按员工与日期查询。
     *
     * @param employeeNo 员工编号
     * @param workDate   排班日期
     * @return 排班
     */
    Optional<Schedule> find(String employeeNo, LocalDate workDate);

    /**
     * 新增排班。
     *
     * @param schedule 排班
     */
    void insert(Schedule schedule);

    /**
     * 更新排班。
     *
     * @param schedule 排班
     */
    void update(Schedule schedule);
}
