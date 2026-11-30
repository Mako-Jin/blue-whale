package com.bluewhale.erp.hr.domain.repository;

import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.SpecialDeduction;

import java.util.List;
import java.util.Optional;

/**
 * 专项附加扣除仓储。
 *
 * @author BlueWhale
 */
public interface SpecialDeductionRepository {

    /**
     * 分页查询扣除配置。
     *
     * @param query 查询条件
     * @return 扣除配置列表
     */
    List<SpecialDeduction> page(HrQuery query);

    /**
     * 统计扣除配置数量。
     *
     * @param query 查询条件
     * @return 总条数
     */
    long count(HrQuery query);

    /**
     * 按主键查询。
     *
     * @param id 主键
     * @return 扣除配置
     */
    Optional<SpecialDeduction> findById(Long id);

    /**
     * 按员工与扣除类型查询（用于唯一性校验）。
     *
     * @param employeeNo    员工编号
     * @param deductionType 扣除类型
     * @return 扣除配置
     */
    Optional<SpecialDeduction> findByEmployeeAndType(String employeeNo, String deductionType);

    /**
     * 查询全部启用的扣除配置（计税时装载）。
     *
     * @return 启用配置列表
     */
    List<SpecialDeduction> listEnabled();

    /**
     * 新增扣除配置。
     *
     * @param deduction 扣除配置
     */
    void insert(SpecialDeduction deduction);

    /**
     * 更新扣除配置（状态与备注）。
     *
     * @param deduction 扣除配置
     */
    void update(SpecialDeduction deduction);
}
