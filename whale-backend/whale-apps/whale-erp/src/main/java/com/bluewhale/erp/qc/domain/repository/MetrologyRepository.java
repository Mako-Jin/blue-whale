package com.bluewhale.erp.qc.domain.repository;

import com.bluewhale.erp.qc.domain.model.CalibrationPlan;
import com.bluewhale.erp.qc.domain.model.CalibrationRecord;
import com.bluewhale.erp.qc.domain.model.MeasuringTool;
import com.bluewhale.erp.qc.domain.model.QcQuery;
import com.bluewhale.erp.qc.domain.model.ToolLoan;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/**
 * 计量器具、校准计划与校准记录仓储。
 *
 * @author BlueWhale
 */
public interface MetrologyRepository {

    /**
     * 分页查询量具。
     *
     * @param query 查询条件
     * @return 量具列表
     */
    List<MeasuringTool> pageTools(QcQuery query);

    /**
     * 统计量具数量。
     *
     * @param query 查询条件
     * @return 总条数
     */
    long countTools(QcQuery query);

    /**
     * 查询指定截止日期前需校准的启用量具。
     *
     * @param deadline 截止日期（含）
     * @return 量具列表，按下次校准日升序
     */
    List<MeasuringTool> listCalibrationDue(LocalDate deadline);

    /**
     * 查询启用但校准已超期的量具。
     *
     * @param date 基准日期
     * @return 量具列表，按下次校准日升序
     */
    List<MeasuringTool> listOverdueEnabled(LocalDate date);

    /**
     * 按量具编号查询。
     *
     * @param toolNo 量具编号
     * @return 量具
     */
    Optional<MeasuringTool> findToolByNo(String toolNo);

    /**
     * 新增量具。
     *
     * @param tool 量具
     */
    void insertTool(MeasuringTool tool);

    /**
     * 更新量具。
     *
     * @param tool 量具
     */
    void updateTool(MeasuringTool tool);

    /**
     * 分页查询量具借还记录。
     *
     * @param query 查询条件
     * @return 借还记录列表
     */
    List<ToolLoan> pageLoans(QcQuery query);

    /**
     * 统计量具借还记录数量。
     *
     * @param query 查询条件
     * @return 总条数
     */
    long countLoans(QcQuery query);

    /**
     * 按主键查询借还记录。
     *
     * @param id 主键
     * @return 借还记录
     */
    Optional<ToolLoan> findLoanById(Long id);

    /**
     * 查询量具当前未归还的借出记录。
     *
     * @param toolNo 量具编号
     * @return 未归还记录
     */
    Optional<ToolLoan> findOpenLoanByToolNo(String toolNo);

    /**
     * 生成借还单号。
     *
     * @param date 建单日期
     * @return 借还单号
     */
    String nextLoanNo(LocalDate date);

    /**
     * 新增借还记录。
     *
     * @param loan 借还记录
     */
    void insertLoan(ToolLoan loan);

    /**
     * 更新借还记录。
     *
     * @param loan 借还记录
     */
    void updateLoan(ToolLoan loan);

    /**
     * 分页查询校准计划。
     *
     * @param query 查询条件
     * @return 校准计划列表
     */
    List<CalibrationPlan> pagePlans(QcQuery query);

    /**
     * 统计校准计划数量。
     *
     * @param query 查询条件
     * @return 总条数
     */
    long countPlans(QcQuery query);

    /**
     * 按主键查询校准计划。
     *
     * @param id 主键
     * @return 校准计划
     */
    Optional<CalibrationPlan> findPlanById(Long id);

    /**
     * 生成校准计划号。
     *
     * @param date 建单日期
     * @return 校准计划号
     */
    String nextPlanNo(LocalDate date);

    /**
     * 新增校准计划。
     *
     * @param plan 校准计划
     */
    void insertPlan(CalibrationPlan plan);

    /**
     * 更新校准计划。
     *
     * @param plan 校准计划
     */
    void updatePlan(CalibrationPlan plan);

    /**
     * 分页查询校准记录。
     *
     * @param query 查询条件
     * @return 校准记录列表
     */
    List<CalibrationRecord> pageRecords(QcQuery query);

    /**
     * 统计校准记录数量。
     *
     * @param query 查询条件
     * @return 总条数
     */
    long countRecords(QcQuery query);

    /**
     * 生成校准记录号。
     *
     * @param date 校准日期
     * @return 校准记录号
     */
    String nextRecordNo(LocalDate date);

    /**
     * 新增校准记录。
     *
     * @param record 校准记录
     */
    void insertRecord(CalibrationRecord record);
}
