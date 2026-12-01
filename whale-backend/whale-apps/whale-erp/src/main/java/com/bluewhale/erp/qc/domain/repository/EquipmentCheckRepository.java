package com.bluewhale.erp.qc.domain.repository;

import com.bluewhale.erp.qc.domain.model.EquipmentCheck;
import com.bluewhale.erp.qc.domain.model.QcQuery;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/**
 * 设备点检记录仓储。
 *
 * @author BlueWhale
 */
public interface EquipmentCheckRepository {

    /**
     * 分页查询设备点检记录。
     *
     * @param query 查询条件
     * @return 点检记录列表
     */
    List<EquipmentCheck> page(QcQuery query);

    /**
     * 统计设备点检记录数量。
     *
     * @param query 查询条件
     * @return 总条数
     */
    long count(QcQuery query);

    /**
     * 按设备与点检日期查询，用于同设备同日重复上报幂等覆盖。
     *
     * @param equipmentNo 设备编码
     * @param checkDate 点检日期
     * @return 点检记录
     */
    Optional<EquipmentCheck> findByEquipmentAndDate(String equipmentNo, LocalDate checkDate);

    /**
     * 生成点检单号。
     *
     * @param date 点检日期
     * @return 点检单号
     */
    String nextCheckNo(LocalDate date);

    /**
     * 新增点检记录。
     *
     * @param check 点检记录
     */
    void insert(EquipmentCheck check);

    /**
     * 更新点检记录。
     *
     * @param check 点检记录
     */
    void update(EquipmentCheck check);
}
