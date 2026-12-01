package com.bluewhale.erp.qc.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.common.Quantities;
import lombok.Data;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.Set;

/**
 * 设备 OEE 记录聚合。
 *
 * <p>不变量：计划运行分钟为正；运行/停机/产量/合格量为非负；合格量不超过实际产量；
 * 各分项率与 OEE 上限为 1，OEE = 时间开动率 × 性能开动率 × 合格率（4 位小数）；
 * 停机分类为空或取自固定枚举，停机原因不超过 255 个字符。
 * 按「设备编码 + 统计日期」唯一，MES 重复回传覆盖同一记录。</p>
 *
 * @author BlueWhale
 */
@Data
public class OeeRecord {

    /** 比率小数位 */
    private static final int RATE_SCALE = 4;

    /** 单件率上限 */
    private static final BigDecimal MAX_RATE = BigDecimal.ONE;

    /** 停机原因最大长度 */
    private static final int STOP_REASON_MAX_LENGTH = 255;

    /** 产线最大长度 */
    private static final int PRODUCTION_LINE_MAX_LENGTH = 64;

    /** 允许的停机分类 */
    private static final Set<String> STOP_CATEGORIES = Set.of(QcStatus.STOP_EQUIPMENT,
            QcStatus.STOP_MATERIAL, QcStatus.STOP_CHANGEOVER, QcStatus.STOP_QUALITY, QcStatus.STOP_OTHER);

    /** 主键 */
    private Long id;

    /** 设备编码 */
    private String equipmentNo;

    /** 统计日期 */
    private LocalDate recordDate;

    /** 计划运行分钟 */
    private BigDecimal plannedMinutes;

    /** 实际运行分钟 */
    private BigDecimal runMinutes;

    /** 停机分钟 */
    private BigDecimal downMinutes;

    /** 停机分类 */
    private String stopCategory;

    /** 停机原因 */
    private String stopReason;

    /** 班次：DAY / NIGHT，空表示未登记 */
    private String shift;

    /** 产线，空表示未登记 */
    private String productionLine;

    /** 理论产量 */
    private BigDecimal idealQty;

    /** 实际产量 */
    private BigDecimal outputQty;

    /** 合格产量 */
    private BigDecimal goodQty;

    /** 时间开动率 */
    private BigDecimal availabilityRate;

    /** 性能开动率 */
    private BigDecimal performanceRate;

    /** 合格率 */
    private BigDecimal qualityRate;

    /** OEE */
    private BigDecimal oeeRate;

    /**
     * 校验并计算 OEE 各分项率。
     */
    public void compute() {
        if (equipmentNo == null || equipmentNo.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "OEE 设备编码不能为空");
        }
        if (recordDate == null) {
            throw ErpErrorCode.exception(ErpErrorCode.DOC_DATE_INVALID, "OEE 统计日期不能为空");
        }
        if (plannedMinutes == null || plannedMinutes.signum() <= 0) {
            throw ErpErrorCode.exception(ErpErrorCode.OEE_PARAM_INVALID, "计划运行分钟必须大于 0");
        }
        runMinutes = Quantities.nonNegative(runMinutes, "实际运行分钟");
        downMinutes = Quantities.nonNegative(downMinutes, "停机分钟");
        normalizeStopCategory();
        normalizeStopReason();
        normalizeShift();
        normalizeProductionLine();
        outputQty = Quantities.nonNegative(outputQty, "实际产量");
        goodQty = Quantities.nonNegative(goodQty, "合格产量");
        if (idealQty == null || idealQty.signum() <= 0) {
            throw ErpErrorCode.exception(ErpErrorCode.OEE_PARAM_INVALID, "理论产量必须大于 0");
        }
        if (goodQty.compareTo(outputQty) > 0) {
            throw ErpErrorCode.exception(ErpErrorCode.OEE_PARAM_INVALID, "合格产量不能大于实际产量");
        }
        availabilityRate = ratio(runMinutes, plannedMinutes);
        performanceRate = ratio(outputQty, idealQty);
        qualityRate = outputQty.signum() == 0 ? BigDecimal.ZERO : ratio(goodQty, outputQty);
        oeeRate = availabilityRate.multiply(performanceRate).multiply(qualityRate)
                .setScale(RATE_SCALE, RoundingMode.HALF_UP);
    }

    /**
     * 校验并规范化停机分类：空值视为未登记。
     */
    private void normalizeStopCategory() {
        if (stopCategory == null || stopCategory.isBlank()) {
            stopCategory = null;
            return;
        }
        String target = stopCategory.trim();
        if (!STOP_CATEGORIES.contains(target)) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID,
                    "停机分类只能为 EQUIPMENT / MATERIAL / CHANGEOVER / QUALITY / OTHER");
        }
        stopCategory = target;
    }

    /**
     * 校验并规范化停机原因：空值视为未登记，长度不超过 255。
     */
    private void normalizeStopReason() {
        if (stopReason == null || stopReason.isBlank()) {
            stopReason = null;
            return;
        }
        String target = stopReason.trim();
        if (target.length() > STOP_REASON_MAX_LENGTH) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "停机原因不能超过 255 个字符");
        }
        stopReason = target;
    }

    /**
     * 校验并规范化班次：空值视为未登记，取值只能为 DAY / NIGHT。
     */
    private void normalizeShift() {
        if (shift == null || shift.isBlank()) {
            shift = null;
            return;
        }
        String target = shift.trim();
        if (!QcStatus.SHIFT_DAY.equals(target) && !QcStatus.SHIFT_NIGHT.equals(target)) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "班次只能为 DAY / NIGHT");
        }
        shift = target;
    }

    /**
     * 校验并规范化产线：空值视为未登记，长度不超过 64。
     */
    private void normalizeProductionLine() {
        if (productionLine == null || productionLine.isBlank()) {
            productionLine = null;
            return;
        }
        String target = productionLine.trim();
        if (target.length() > PRODUCTION_LINE_MAX_LENGTH) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "产线不能超过 64 个字符");
        }
        productionLine = target;
    }

    /**
     * 计算比率并封顶为 1。
     *
     * @param numerator 分子
     * @param denominator 分母
     * @return 比率
     */
    private BigDecimal ratio(BigDecimal numerator, BigDecimal denominator) {
        BigDecimal value = numerator.divide(denominator, RATE_SCALE, RoundingMode.HALF_UP);
        return value.compareTo(MAX_RATE) > 0 ? MAX_RATE : value;
    }
}
