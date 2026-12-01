package com.bluewhale.erp.hr.domain.repository;

import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.SalaryAdjustment;

import java.util.List;
import java.util.Optional;

/**
 * 绩效联动调薪建议仓储。
 *
 * @author BlueWhale
 */
public interface SalaryAdjustmentRepository {

    /**
     * 分页查询调薪建议。
     *
     * @param query 查询条件
     * @return 调薪建议列表
     */
    List<SalaryAdjustment> page(HrQuery query);

    /**
     * 统计调薪建议数量。
     *
     * @param query 查询条件
     * @return 总条数
     */
    long count(HrQuery query);

    /**
     * 按主键查询。
     *
     * @param id 主键
     * @return 调薪建议
     */
    Optional<SalaryAdjustment> findById(Long id);

    /**
     * 按员工与调薪年度查询（唯一性校验）。
     *
     * @param employeeNo 员工编号
     * @param adjustYear 调薪年度
     * @return 调薪建议
     */
    Optional<SalaryAdjustment> findByEmployeeAndYear(String employeeNo, int adjustYear);

    /**
     * 新增调薪建议。
     *
     * @param adjustment 调薪建议
     */
    void insert(SalaryAdjustment adjustment);

    /**
     * 更新调薪建议状态。
     *
     * @param adjustment 调薪建议
     */
    void update(SalaryAdjustment adjustment);
}
