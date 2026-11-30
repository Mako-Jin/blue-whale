package com.bluewhale.erp.hr.domain.repository;

import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.Position;

import java.util.List;
import java.util.Optional;

/**
 * 岗位职级仓储。
 *
 * @author BlueWhale
 */
public interface PositionRepository {

    /**
     * 分页查询岗位。
     *
     * @param query 查询条件
     * @return 岗位列表
     */
    List<Position> page(HrQuery query);

    /**
     * 统计岗位数量。
     *
     * @param query 查询条件
     * @return 总条数
     */
    long count(HrQuery query);

    /**
     * 按主键查询。
     *
     * @param id 主键
     * @return 岗位
     */
    Optional<Position> findById(Long id);

    /**
     * 按岗位编码查询。
     *
     * @param positionCode 岗位编码
     * @return 岗位
     */
    Optional<Position> findByCode(String positionCode);

    /**
     * 新增岗位。
     *
     * @param position 岗位
     */
    void insert(Position position);

    /**
     * 更新岗位。
     *
     * @param position 岗位
     */
    void update(Position position);
}
