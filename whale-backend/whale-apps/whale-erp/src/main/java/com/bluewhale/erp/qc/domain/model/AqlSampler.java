package com.bluewhale.erp.qc.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.common.Quantities;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

/**
 * AQL 抽样方案计算器。
 *
 * <p>口径说明：样本量参照 GB/T 2828.1 一般检验水平 II 的批量区间取值（简化版，非完整 ISO 表）；
 * 接收数按 {@code Ac = floor(样本量 × AQL / 100)} 简化计算，拒收数 {@code Re = Ac + 1}。
 * 样本量不超过送检批量。允许的 AQL 水平为 0.65 / 1.0 / 1.5 / 2.5 / 4.0。</p>
 *
 * @author BlueWhale
 */
public final class AqlSampler {

    /** 允许的 AQL 水平 */
    private static final List<BigDecimal> ALLOWED_LEVELS = List.of(
            new BigDecimal("0.65"),
            new BigDecimal("1.0"),
            new BigDecimal("1.5"),
            new BigDecimal("2.5"),
            new BigDecimal("4.0"));

    /** 批量区间上界（与 {@link #SAMPLE_SIZES} 对齐） */
    private static final long[] LOT_UPPER_BOUNDS = {
            8L, 15L, 25L, 50L, 90L, 150L, 280L, 500L,
            1200L, 3200L, 10000L, 35000L, 150000L, 500000L, Long.MAX_VALUE};

    /** 批量区间对应样本量 */
    private static final int[] SAMPLE_SIZES = {
            2, 3, 5, 8, 13, 20, 32, 50,
            80, 125, 200, 315, 500, 800, 1250};

    /** AQL 水平(%) */
    private final BigDecimal aqlLevel;

    /** 抽样数量 */
    private final int sampleSize;

    /** 接收数 Ac */
    private final int acceptNumber;

    /** 拒收数 Re */
    private final int rejectNumber;

    /**
     * 构造抽样方案。
     *
     * @param aqlLevel     AQL 水平(%)
     * @param sampleSize   抽样数量
     * @param acceptNumber 接收数
     * @param rejectNumber 拒收数
     */
    private AqlSampler(BigDecimal aqlLevel, int sampleSize, int acceptNumber, int rejectNumber) {
        this.aqlLevel = aqlLevel;
        this.sampleSize = sampleSize;
        this.acceptNumber = acceptNumber;
        this.rejectNumber = rejectNumber;
    }

    /**
     * 按 AQL 水平与送检批量计算抽样方案。
     *
     * @param aqlLevel AQL 水平(%)
     * @param lotSize  送检批量
     * @return 抽样方案
     */
    public static AqlSampler of(BigDecimal aqlLevel, BigDecimal lotSize) {
        if (aqlLevel == null) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "AQL 水平不能为空");
        }
        boolean allowed = ALLOWED_LEVELS.stream().anyMatch(level -> level.compareTo(aqlLevel) == 0);
        if (!allowed) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID,
                    "AQL 水平只能为 0.65、1.0、1.5、2.5 或 4.0");
        }
        Quantities.requirePositive(lotSize, "送检数量");
        long lot = lotSize.longValue();
        int sample = SAMPLE_SIZES[SAMPLE_SIZES.length - 1];
        for (int i = 0; i < LOT_UPPER_BOUNDS.length; i++) {
            if (lot <= LOT_UPPER_BOUNDS[i]) {
                sample = SAMPLE_SIZES[i];
                break;
            }
        }
        if (lot < sample) {
            sample = (int) lot;
        }
        int accept = new BigDecimal(sample).multiply(aqlLevel)
                .divide(new BigDecimal("100"), 0, RoundingMode.FLOOR).intValue();
        return new AqlSampler(aqlLevel, sample, accept, accept + 1);
    }

    /**
     * 获取 AQL 水平。
     *
     * @return AQL 水平(%)
     */
    public BigDecimal getAqlLevel() {
        return aqlLevel;
    }

    /**
     * 获取抽样数量。
     *
     * @return 抽样数量
     */
    public int getSampleSize() {
        return sampleSize;
    }

    /**
     * 获取接收数。
     *
     * @return 接收数 Ac
     */
    public int getAcceptNumber() {
        return acceptNumber;
    }

    /**
     * 获取拒收数。
     *
     * @return 拒收数 Re
     */
    public int getRejectNumber() {
        return rejectNumber;
    }
}
