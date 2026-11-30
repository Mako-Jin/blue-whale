package com.bluewhale.erp.hr.domain.repository;

import com.bluewhale.erp.hr.domain.model.AnnualBonus;
import com.bluewhale.erp.hr.domain.model.HrQuery;

import java.util.List;
import java.util.Optional;

/**
 * 年终奖仓储。
 *
 * @author BlueWhale
 */
public interface AnnualBonusRepository {

    /**
     * 分页查询年终奖。
     *
     * @param query 查询条件
     * @return 年终奖列表
     */
    List<AnnualBonus> page(HrQuery query);

    /**
     * 统计年终奖数量。
     *
     * @param query 查询条件
     * @return 总条数
     */
    long count(HrQuery query);

    /**
     * 按主键查询。
     *
     * @param id 主键
     * @return 年终奖
     */
    Optional<AnnualBonus> findById(Long id);

    /**
     * 按员工与年度查询（唯一性校验）。
     *
     * @param employeeNo 员工编号
     * @param bonusYear  奖金年度
     * @return 年终奖
     */
    Optional<AnnualBonus> findByEmployeeAndYear(String employeeNo, int bonusYear);

    /**
     * 生成年终奖单号。
     *
     * @param bonusYear 奖金年度
     * @return 单号
     */
    String nextBonusNo(int bonusYear);

    /**
     * 新增年终奖。
     *
     * @param bonus 年终奖
     */
    void insert(AnnualBonus bonus);

    /**
     * 更新年终奖状态。
     *
     * @param bonus 年终奖
     */
    void update(AnnualBonus bonus);
}
