package com.bluewhale.erp.hr.domain.repository;

import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.LaborContract;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/**
 * 劳动合同仓储。
 *
 * @author BlueWhale
 */
public interface ContractRepository {

    /**
     * 分页查询合同。
     *
     * @param query 查询条件（fromDate/toDate 对应到期日范围）
     * @return 合同列表
     */
    List<LaborContract> page(HrQuery query);

    /**
     * 统计合同数量。
     *
     * @param query 查询条件
     * @return 总条数
     */
    long count(HrQuery query);

    /**
     * 按主键查询。
     *
     * @param id 主键
     * @return 合同
     */
    Optional<LaborContract> findById(Long id);

    /**
     * 按合同编号查询。
     *
     * @param contractNo 合同编号
     * @return 合同
     */
    Optional<LaborContract> findByContractNo(String contractNo);

    /**
     * 查询指定到期日区间内生效中的合同。
     *
     * @param from 起始日期（含）
     * @param to   结束日期（含）
     * @return 合同列表
     */
    List<LaborContract> listExpiring(LocalDate from, LocalDate to);

    /**
     * 新增合同。
     *
     * @param contract 合同
     */
    void insert(LaborContract contract);

    /**
     * 更新合同。
     *
     * @param contract 合同
     */
    void update(LaborContract contract);
}
