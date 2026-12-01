package com.bluewhale.erp.hr.domain.repository;

import com.bluewhale.erp.hr.domain.model.AnnualSettlement;
import com.bluewhale.erp.hr.domain.model.HrQuery;

import java.util.List;
import java.util.Optional;

/**
 * 薪资年度汇算仓储。
 *
 * @author BlueWhale
 */
public interface AnnualSettlementRepository {

    /**
     * 分页查询年度汇算。
     *
     * @param query 查询条件
     * @return 年度汇算列表
     */
    List<AnnualSettlement> page(HrQuery query);

    /**
     * 统计年度汇算数量。
     *
     * @param query 查询条件
     * @return 总条数
     */
    long count(HrQuery query);

    /**
     * 按主键查询。
     *
     * @param id 主键
     * @return 年度汇算
     */
    Optional<AnnualSettlement> findById(Long id);

    /**
     * 按员工与纳税年度查询（唯一性校验）。
     *
     * @param employeeNo 员工编号
     * @param taxYear    纳税年度
     * @return 年度汇算
     */
    Optional<AnnualSettlement> findByEmployeeAndYear(String employeeNo, int taxYear);

    /**
     * 新增年度汇算。
     *
     * @param settlement 年度汇算
     */
    void insert(AnnualSettlement settlement);

    /**
     * 更新年度汇算状态。
     *
     * @param settlement 年度汇算
     */
    void update(AnnualSettlement settlement);
}
