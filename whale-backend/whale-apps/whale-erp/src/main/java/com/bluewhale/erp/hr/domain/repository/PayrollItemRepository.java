package com.bluewhale.erp.hr.domain.repository;

import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.PayrollItem;

import java.util.List;
import java.util.Optional;

/**
 * 自定义薪资项仓储。
 *
 * @author BlueWhale
 */
public interface PayrollItemRepository {

    /**
     * 分页查询薪资项。
     *
     * @param query 查询条件
     * @return 薪资项列表
     */
    List<PayrollItem> page(HrQuery query);

    /**
     * 统计薪资项数量。
     *
     * @param query 查询条件
     * @return 总条数
     */
    long count(HrQuery query);

    /**
     * 按主键查询。
     *
     * @param id 主键
     * @return 薪资项
     */
    Optional<PayrollItem> findById(Long id);

    /**
     * 按编码查询（唯一性校验）。
     *
     * @param itemCode 薪资项编码
     * @return 薪资项
     */
    Optional<PayrollItem> findByCode(String itemCode);

    /**
     * 查询全部启用的薪资项（计薪时装载）。
     *
     * @return 启用薪资项
     */
    List<PayrollItem> listEnabled();

    /**
     * 新增薪资项。
     *
     * @param item 薪资项
     */
    void insert(PayrollItem item);

    /**
     * 更新薪资项状态。
     *
     * @param item 薪资项
     */
    void update(PayrollItem item);
}
