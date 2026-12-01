package com.bluewhale.erp.qc.domain.repository;

import com.bluewhale.erp.qc.domain.model.QcQuery;
import com.bluewhale.erp.qc.domain.model.SpcSample;

import java.time.LocalDate;
import java.util.List;

/**
 * SPC 过程能力样本仓储。
 *
 * @author BlueWhale
 */
public interface SpcSampleRepository {

    /**
     * 分页查询样本。
     *
     * @param query 查询条件
     * @return 样本列表
     */
    List<SpcSample> page(QcQuery query);

    /**
     * 统计样本数量。
     *
     * @param query 查询条件
     * @return 总条数
     */
    long count(QcQuery query);

    /**
     * 查询区间内的样本，用于过程能力汇总。
     *
     * @param itemCode 物料编码（可空，空表示全部物料）
     * @param characteristic 质量特性（可空，空表示全部特性）
     * @param equipmentNo 设备/工序编码（可空，空表示全部设备）
     * @param from 测量日期起
     * @param to 测量日期止
     * @return 样本列表
     */
    List<SpcSample> listInRange(String itemCode, String characteristic, String equipmentNo,
                                LocalDate from, LocalDate to);

    /**
     * 新增样本。
     *
     * @param sample 样本
     */
    void insert(SpcSample sample);
}
