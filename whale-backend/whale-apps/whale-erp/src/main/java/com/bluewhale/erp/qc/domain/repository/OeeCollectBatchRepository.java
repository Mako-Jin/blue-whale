package com.bluewhale.erp.qc.domain.repository;

import com.bluewhale.erp.qc.domain.model.OeeCollectBatch;
import com.bluewhale.erp.qc.domain.model.QcQuery;

import java.util.List;
import java.util.Optional;

/**
 * OEE 采集批次仓储。
 *
 * @author BlueWhale
 */
public interface OeeCollectBatchRepository {

    /**
     * 分页查询采集批次。
     *
     * @param query 查询条件
     * @return 采集批次列表
     */
    List<OeeCollectBatch> page(QcQuery query);

    /**
     * 统计采集批次数量。
     *
     * @param query 查询条件
     * @return 总条数
     */
    long count(QcQuery query);

    /**
     * 按批次号查询，用于重复推送幂等。
     *
     * @param batchNo 批次号
     * @return 采集批次
     */
    Optional<OeeCollectBatch> findByBatchNo(String batchNo);

    /**
     * 新增采集批次。
     *
     * @param batch 采集批次
     */
    void insert(OeeCollectBatch batch);
}
