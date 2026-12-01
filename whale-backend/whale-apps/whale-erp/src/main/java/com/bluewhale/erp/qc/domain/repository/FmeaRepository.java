package com.bluewhale.erp.qc.domain.repository;

import com.bluewhale.erp.qc.domain.model.Fmea;
import com.bluewhale.erp.qc.domain.model.QcQuery;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/**
 * FMEA 失效模式与影响分析仓储。
 *
 * @author BlueWhale
 */
public interface FmeaRepository {

    /**
     * 分页查询 FMEA 条目。
     *
     * @param query 查询条件
     * @return 条目列表
     */
    List<Fmea> page(QcQuery query);

    /**
     * 统计条目数量。
     *
     * @param query 查询条件
     * @return 总条数
     */
    long count(QcQuery query);

    /**
     * 按主键查询。
     *
     * @param id 主键
     * @return 条目
     */
    Optional<Fmea> findById(Long id);

    /**
     * 生成下一个 FMEA 编号。
     *
     * @param date 生成日期
     * @return 编号
     */
    String nextFmeaNo(LocalDate date);

    /**
     * 新增条目。
     *
     * @param fmea 条目
     */
    void insert(Fmea fmea);

    /**
     * 更新条目。
     *
     * @param fmea 条目
     */
    void update(Fmea fmea);
}
