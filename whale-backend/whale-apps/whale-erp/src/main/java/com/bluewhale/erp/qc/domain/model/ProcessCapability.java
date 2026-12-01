package com.bluewhale.erp.qc.domain.model;

import lombok.Data;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

/**
 * 过程能力指数（Cp / Cpk）计算结果。
 *
 * <p>按样本标准差（n-1）计算：Cp = (USL - LSL) / 6σ，Cpu = (USL - μ) / 3σ，
 * Cpl = (μ - LSL) / 3σ，Cpk 取可计算单侧指数的较小值。
 * 样本不足 2 个或标准差为 0 时不计算指数，判定为 {@link #GRADE_UNKNOWN}。</p>
 *
 * @author BlueWhale
 */
@Data
public class ProcessCapability {

    /** 过程能力充分 */
    public static final String GRADE_EXCELLENT = "EXCELLENT";

    /** 过程能力尚可 */
    public static final String GRADE_ADEQUATE = "ADEQUATE";

    /** 过程能力勉强 */
    public static final String GRADE_MARGINAL = "MARGINAL";

    /** 过程能力不足 */
    public static final String GRADE_INADEQUATE = "INADEQUATE";

    /** 无法判定（样本不足或标准差为零） */
    public static final String GRADE_UNKNOWN = "UNKNOWN";

    /** 统计量小数位 */
    private static final int STAT_SCALE = 6;

    /** 指数小数位 */
    private static final int INDEX_SCALE = 4;

    /** Cpk 充分阈值 */
    private static final BigDecimal THRESHOLD_EXCELLENT = new BigDecimal("1.67");

    /** Cpk 尚可阈值 */
    private static final BigDecimal THRESHOLD_ADEQUATE = new BigDecimal("1.33");

    /** Cpk 勉强阈值 */
    private static final BigDecimal THRESHOLD_MARGINAL = BigDecimal.ONE;

    /** 样本数量 */
    private int sampleCount;

    /** 均值 */
    private BigDecimal mean;

    /** 样本标准差 */
    private BigDecimal stdDev;

    /** 最小值 */
    private BigDecimal minValue;

    /** 最大值 */
    private BigDecimal maxValue;

    /** 过程能力指数 Cp（仅双边规格） */
    private BigDecimal cp;

    /** 上限能力指数 Cpu */
    private BigDecimal cpu;

    /** 下限能力指数 Cpl */
    private BigDecimal cpl;

    /** 过程能力指数 Cpk */
    private BigDecimal cpk;

    /** 判定等级：EXCELLENT / ADEQUATE / MARGINAL / INADEQUATE / UNKNOWN */
    private String grade = GRADE_UNKNOWN;

    /**
     * 按实测值与规格限计算过程能力。
     *
     * @param values 实测值列表（非空）
     * @param usl 规格上限，可空表示无上限
     * @param lsl 规格下限，可空表示无下限
     * @return 过程能力结果
     */
    public static ProcessCapability of(List<BigDecimal> values, BigDecimal usl, BigDecimal lsl) {
        ProcessCapability capability = new ProcessCapability();
        if (values == null || values.isEmpty()) {
            return capability;
        }
        capability.sampleCount = values.size();
        capability.minValue = values.stream().min(BigDecimal::compareTo).orElse(null);
        capability.maxValue = values.stream().max(BigDecimal::compareTo).orElse(null);
        BigDecimal sum = values.stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        capability.mean = sum.divide(BigDecimal.valueOf(values.size()), STAT_SCALE, RoundingMode.HALF_UP);
        if (values.size() < 2) {
            return capability;
        }
        BigDecimal sumSquares = values.stream()
                .map(value -> value.subtract(capability.mean))
                .map(delta -> delta.multiply(delta))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        double variance = sumSquares.doubleValue() / (values.size() - 1);
        capability.stdDev = BigDecimal.valueOf(Math.sqrt(variance)).setScale(STAT_SCALE, RoundingMode.HALF_UP);
        if (capability.stdDev.signum() == 0) {
            return capability;
        }
        BigDecimal threeSigma = capability.stdDev.multiply(BigDecimal.valueOf(3));
        if (usl != null && lsl != null && usl.compareTo(lsl) > 0) {
            capability.cp = usl.subtract(lsl)
                    .divide(capability.stdDev.multiply(BigDecimal.valueOf(6)), INDEX_SCALE, RoundingMode.HALF_UP);
        }
        if (usl != null) {
            capability.cpu = usl.subtract(capability.mean).divide(threeSigma, INDEX_SCALE, RoundingMode.HALF_UP);
        }
        if (lsl != null) {
            capability.cpl = capability.mean.subtract(lsl).divide(threeSigma, INDEX_SCALE, RoundingMode.HALF_UP);
        }
        capability.cpk = min(capability.cpu, capability.cpl);
        capability.grade = gradeOf(capability.cpk);
        return capability;
    }

    /**
     * 取两个可空指数中的较小值。
     *
     * @param left 指数一
     * @param right 指数二
     * @return 较小值，两者皆空返回 null
     */
    private static BigDecimal min(BigDecimal left, BigDecimal right) {
        if (left == null) {
            return right;
        }
        if (right == null) {
            return left;
        }
        return left.compareTo(right) <= 0 ? left : right;
    }

    /**
     * 按 Cpk 阈值判定过程能力等级。
     *
     * @param cpk 过程能力指数，可空
     * @return 等级
     */
    private static String gradeOf(BigDecimal cpk) {
        if (cpk == null) {
            return GRADE_UNKNOWN;
        }
        if (cpk.compareTo(THRESHOLD_EXCELLENT) >= 0) {
            return GRADE_EXCELLENT;
        }
        if (cpk.compareTo(THRESHOLD_ADEQUATE) >= 0) {
            return GRADE_ADEQUATE;
        }
        if (cpk.compareTo(THRESHOLD_MARGINAL) >= 0) {
            return GRADE_MARGINAL;
        }
        return GRADE_INADEQUATE;
    }
}
