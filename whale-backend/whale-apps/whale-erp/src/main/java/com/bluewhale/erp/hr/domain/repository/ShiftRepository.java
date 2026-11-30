package com.bluewhale.erp.hr.domain.repository;

import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.Shift;

import java.util.List;
import java.util.Optional;

/**
 * 考勤班次仓储。
 *
 * @author BlueWhale
 */
public interface ShiftRepository {

    /**
     * 分页查询班次。
     *
     * @param query 查询条件
     * @return 班次列表
     */
    List<Shift> page(HrQuery query);

    /**
     * 统计班次数量。
     *
     * @param query 查询条件
     * @return 总条数
     */
    long count(HrQuery query);

    /**
     * 按主键查询。
     *
     * @param id 主键
     * @return 班次
     */
    Optional<Shift> findById(Long id);

    /**
     * 按班次编码查询。
     *
     * @param shiftCode 班次编码
     * @return 班次
     */
    Optional<Shift> findByCode(String shiftCode);

    /**
     * 新增班次。
     *
     * @param shift 班次
     */
    void insert(Shift shift);

    /**
     * 更新班次。
     *
     * @param shift 班次
     */
    void update(Shift shift);
}
