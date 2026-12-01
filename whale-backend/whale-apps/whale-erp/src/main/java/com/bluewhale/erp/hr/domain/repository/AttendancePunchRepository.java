package com.bluewhale.erp.hr.domain.repository;

import com.bluewhale.erp.hr.domain.model.AttendancePunch;
import com.bluewhale.erp.hr.domain.model.HrQuery;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 考勤打卡明细仓储。
 *
 * @author BlueWhale
 */
public interface AttendancePunchRepository {

    /**
     * 分页查询打卡明细。
     *
     * @param query 查询条件
     * @return 打卡明细
     */
    List<AttendancePunch> page(HrQuery query);

    /**
     * 统计打卡明细条数。
     *
     * @param query 查询条件
     * @return 条数
     */
    long count(HrQuery query);

    /**
     * 判断同一员工同一时刻同一类型打卡是否已存在。
     *
     * @param employeeNo 员工编号
     * @param punchTime  打卡时间
     * @param punchType  打卡类型
     * @return 是否已存在
     */
    boolean exists(String employeeNo, LocalDateTime punchTime, String punchType);

    /**
     * 新增打卡明细。
     *
     * @param punch 打卡明细
     */
    void insert(AttendancePunch punch);
}
