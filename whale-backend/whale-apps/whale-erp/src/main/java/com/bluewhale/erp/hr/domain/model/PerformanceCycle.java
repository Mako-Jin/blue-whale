package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;

/**
 * 绩效周期聚合。
 *
 * <p>不变量：编号与名称非空；结束日期不早于开始日期；关闭后不可再录入考核；
 * 评估人权重各自在 0–100 之间且合计为 100。</p>
 *
 * @author BlueWhale
 */
@Data
public class PerformanceCycle {

    /** 权重上限 */
    private static final BigDecimal MAX_WEIGHT = new BigDecimal("100");

    /** 权重合计 */
    private static final BigDecimal TOTAL_WEIGHT = new BigDecimal("100");

    /** 权重精度 */
    private static final int WEIGHT_SCALE = 2;

    /** 主键 */
    private Long id;

    /** 周期编号 */
    private String cycleNo;

    /** 周期名称 */
    private String name;

    /** 考核期间（YYYY-MM） */
    private String period;

    /** 考核开始日期 */
    private LocalDate startDate;

    /** 考核结束日期 */
    private LocalDate endDate;

    /** 自评权重（百分比，默认 20） */
    private BigDecimal selfWeight = new BigDecimal("20.00");

    /** 上级评估权重（百分比，默认 60） */
    private BigDecimal managerWeight = new BigDecimal("60.00");

    /** 同事评估权重（百分比，默认 20） */
    private BigDecimal peerWeight = new BigDecimal("20.00");

    /** 状态：DRAFT / IN_PROGRESS / CLOSED */
    private String status;

    /** 备注 */
    private String remark;

    /**
     * 校验周期信息。
     */
    public void validate() {
        if (cycleNo == null || cycleNo.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_INVALID, "周期编号不能为空");
        }
        if (name == null || name.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_INVALID, "周期名称不能为空");
        }
        if (period == null || period.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_INVALID, "考核期间不能为空");
        }
        if (startDate == null || endDate == null || endDate.isBefore(startDate)) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_INVALID, "考核结束日期不能早于开始日期");
        }
    }

    /**
     * 启动考核（草稿 → 进行中）。
     */
    public void start() {
        if (!HrStatus.CYCLE_DRAFT.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_STATE_CONFLICT, "只有草稿绩效周期可以启动");
        }
        status = HrStatus.CYCLE_IN_PROGRESS;
    }

    /**
     * 关闭考核。
     */
    public void close() {
        if (HrStatus.CYCLE_CLOSED.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_STATE_CONFLICT, "绩效周期已关闭");
        }
        status = HrStatus.CYCLE_CLOSED;
    }

    /**
     * 配置 360 评估人权重。
     *
     * @param selfWeight 自评权重
     * @param managerWeight 上级评估权重
     * @param peerWeight 同事评估权重
     */
    public void configureRaterWeights(BigDecimal selfWeight, BigDecimal managerWeight, BigDecimal peerWeight) {
        if (HrStatus.CYCLE_CLOSED.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_STATE_CONFLICT, "绩效周期已关闭，不可调整评估人权重");
        }
        BigDecimal self = requireWeight("自评权重", selfWeight);
        BigDecimal manager = requireWeight("上级评估权重", managerWeight);
        BigDecimal peer = requireWeight("同事评估权重", peerWeight);
        if (self.add(manager).add(peer).compareTo(TOTAL_WEIGHT) != 0) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_INVALID, "评估人权重合计必须为 100");
        }
        this.selfWeight = self;
        this.managerWeight = manager;
        this.peerWeight = peer;
    }

    /**
     * 校验单个权重。
     *
     * @param label 字段名称
     * @param weight 权重
     * @return 规范化权重
     */
    private static BigDecimal requireWeight(String label, BigDecimal weight) {
        if (weight == null || weight.signum() < 0 || weight.compareTo(MAX_WEIGHT) > 0) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_INVALID, label + "必须在 0–100 之间");
        }
        return weight.setScale(WEIGHT_SCALE, RoundingMode.HALF_UP);
    }

    /**
     * 判断是否可录入考核结果。
     *
     * @return 是否允许录入
     */
    public boolean appraisable() {
        return !HrStatus.CYCLE_CLOSED.equals(status);
    }
}
