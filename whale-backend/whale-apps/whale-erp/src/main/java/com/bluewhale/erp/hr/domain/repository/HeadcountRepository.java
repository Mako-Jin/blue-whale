package com.bluewhale.erp.hr.domain.repository;

import com.bluewhale.erp.hr.domain.model.Headcount;
import com.bluewhale.erp.hr.domain.model.HrQuery;

import java.util.List;
import java.util.Optional;

/**
 * 人力编制仓储。
 *
 * @author BlueWhale
 */
public interface HeadcountRepository {

    /**
     * 分页查询编制。
     *
     * @param query 查询条件
     * @return 编制列表
     */
    List<Headcount> page(HrQuery query);

    /**
     * 统计编制数量。
     *
     * @param query 查询条件
     * @return 总条数
     */
    long count(HrQuery query);

    /**
     * 按主键查询。
     *
     * @param id 主键
     * @return 编制记录
     */
    Optional<Headcount> findById(Long id);

    /**
     * 按「组织 + 岗位」查询。
     *
     * @param orgCode  组织编码
     * @param position 岗位名称
     * @return 编制记录
     */
    Optional<Headcount> findByOrgAndPosition(String orgCode, String position);

    /**
     * 新增编制。
     *
     * @param headcount 编制记录
     */
    void insert(Headcount headcount);

    /**
     * 更新编制。
     *
     * @param headcount 编制记录
     */
    void update(Headcount headcount);
}
