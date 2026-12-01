package com.bluewhale.erp.qc.domain.repository;

import com.bluewhale.erp.qc.domain.model.QcQuery;
import com.bluewhale.erp.qc.domain.model.SparePart;

import java.util.List;
import java.util.Optional;

/**
 * 设备备件仓储。
 *
 * @author BlueWhale
 */
public interface SparePartRepository {

    /**
     * 分页查询备件。
     *
     * @param query 查询条件
     * @return 备件列表
     */
    List<SparePart> page(QcQuery query);

    /**
     * 统计备件数量。
     *
     * @param query 查询条件
     * @return 总条数
     */
    long count(QcQuery query);

    /**
     * 按备件编号查询。
     *
     * @param spareNo 备件编号
     * @return 备件
     */
    Optional<SparePart> findBySpareNo(String spareNo);

    /**
     * 新增备件。
     *
     * @param sparePart 备件
     */
    void insert(SparePart sparePart);

    /**
     * 更新备件。
     *
     * @param sparePart 备件
     */
    void update(SparePart sparePart);
}
