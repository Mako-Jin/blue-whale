package com.bluewhale.erp.qc.domain.model;

import com.bluewhale.erp.common.Amounts;
import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;

/**
 * 设备档案聚合。
 *
 * <p>不变量：设备编码租户内唯一；名称必填；状态只能为运行/闲置/故障/退役；
 * 登记资产卡片后，原值大于 0、残值率在 0 到 1 之间、使用月数大于 0，
 * 累计折旧不超过可折旧总额，同一期间只允许计提一次。</p>
 *
 * @author BlueWhale
 */
@Data
public class Equipment {

    /** 折旧期间格式 */
    private static final DateTimeFormatter PERIOD_FORMATTER = DateTimeFormatter.ofPattern("yyyyMM");

    /** 折旧期间正则 */
    private static final String PERIOD_PATTERN = "\\d{6}";

    /** 资产编号最大长度 */
    private static final int ASSET_NO_MAX_LENGTH = 64;

    /** 主键 */
    private Long id;

    /** 设备编码 */
    private String equipmentNo;

    /** 设备名称 */
    private String name;

    /** 设备类型 */
    private String equipmentType;

    /** 安装位置 */
    private String location;

    /** 状态：RUNNING / IDLE / DOWN / RETIRED */
    private String status;

    /** 购置日期 */
    private LocalDate purchaseDate;

    /** 资产编号 */
    private String assetNo;

    /** 资产原值 */
    private BigDecimal originalCost;

    /** 残值率（0–1） */
    private BigDecimal salvageRate;

    /** 预计使用月数 */
    private Integer usefulLifeMonths;

    /** 累计折旧 */
    private BigDecimal accumulatedDepreciation;

    /** 账面净值 */
    private BigDecimal netBookValue;

    /** 最后折旧期间 yyyyMM */
    private String lastDepreciationPeriod;

    /** 备注 */
    private String remark;

    /**
     * 校验建档数据。
     */
    public void validateForCreate() {
        if (equipmentNo == null || equipmentNo.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "设备编码不能为空");
        }
        if (name == null || name.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "设备名称不能为空");
        }
        status = validStatus(status);
    }

    /**
     * 登记资产卡片（直线法折旧）。
     *
     * <p>参数未变化时保留已计提折旧；参数变化时重置折旧进度，但已计提折旧的资产不允许修改
     * 原值、残值率或使用月数，避免折旧进度被静默清零。</p>
     *
     * @param assetNo          资产编号
     * @param originalCost     资产原值
     * @param salvageRate      残值率（0–1），空值按零处理
     * @param usefulLifeMonths 预计使用月数
     */
    public void configureAsset(String assetNo, BigDecimal originalCost, BigDecimal salvageRate,
                               Integer usefulLifeMonths) {
        BigDecimal rate = validateAssetInput(assetNo, originalCost, salvageRate, usefulLifeMonths);
        BigDecimal cost = originalCost.setScale(Amounts.SCALE, RoundingMode.HALF_UP);
        if (sameAssetCard(cost, usefulLifeMonths, rate)) {
            this.assetNo = normalizeAssetNo(assetNo);
            return;
        }
        if (hasAssetCard() && accumulatedDepreciation != null && accumulatedDepreciation.signum() > 0) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_STATE_CONFLICT,
                    "已计提折旧的资产卡片参数不允许修改");
        }
        this.assetNo = normalizeAssetNo(assetNo);
        this.originalCost = cost;
        this.salvageRate = rate;
        this.usefulLifeMonths = usefulLifeMonths;
        this.accumulatedDepreciation = BigDecimal.ZERO.setScale(Amounts.SCALE, RoundingMode.HALF_UP);
        this.netBookValue = cost;
        this.lastDepreciationPeriod = null;
    }

    /**
     * 校验资产卡片入参。
     *
     * @param assetNo          资产编号
     * @param originalCost     资产原值
     * @param salvageRate      残值率（0–1），空值按零处理
     * @param usefulLifeMonths 预计使用月数
     * @return 规范化后的残值率
     */
    private BigDecimal validateAssetInput(String assetNo, BigDecimal originalCost,
                                          BigDecimal salvageRate, Integer usefulLifeMonths) {
        if (assetNo != null && assetNo.trim().length() > ASSET_NO_MAX_LENGTH) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "资产编号长度不能超过 64");
        }
        if (originalCost == null || originalCost.signum() <= 0) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "资产原值须大于 0");
        }
        if (originalCost.stripTrailingZeros().scale() > Amounts.SCALE) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "资产原值最多保留 2 位小数");
        }
        BigDecimal rate = salvageRate == null ? BigDecimal.ZERO : salvageRate;
        if (rate.signum() < 0 || rate.compareTo(BigDecimal.ONE) >= 0) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "残值率须在 0 到 1 之间");
        }
        if (usefulLifeMonths == null || usefulLifeMonths <= 0) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "预计使用月数须大于 0");
        }
        if (purchaseDate == null) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "资产卡片需要先填写购置日期");
        }
        return rate;
    }

    /**
     * 判断资产卡片参数是否与现有卡片一致。
     *
     * @param cost             规范化后的原值
     * @param usefulLifeMonths 预计使用月数
     * @param rate             规范化后的残值率
     * @return true 表示参数未变化
     */
    private boolean sameAssetCard(BigDecimal cost, Integer usefulLifeMonths, BigDecimal rate) {
        return hasAssetCard()
                && this.originalCost.compareTo(cost) == 0
                && usefulLifeMonths.equals(this.usefulLifeMonths)
                && this.salvageRate.compareTo(rate) == 0;
    }

    /**
     * 规范化资产编号。
     *
     * @param assetNo 资产编号
     * @return 去空格后的编号，空白返回 null
     */
    private String normalizeAssetNo(String assetNo) {
        return assetNo == null || assetNo.isBlank() ? null : assetNo.trim();
    }

    /**
     * 按期间计提折旧（直线法）。
     *
     * <p>最后折旧期间一次提足尾差；同一期间或更早期间重复计提会被拒绝。</p>
     *
     * @param periodCode 折旧期间 yyyyMM
     * @return 本期折旧额
     */
    public BigDecimal depreciate(String periodCode) {
        if (!hasAssetCard()) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "设备未登记资产卡片，不能计提折旧");
        }
        if (QcStatus.EQUIPMENT_RETIRED.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_STATE_CONFLICT, "设备已退役，不能计提折旧");
        }
        if (periodCode == null || !periodCode.matches(PERIOD_PATTERN)) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "折旧期间须为 yyyyMM");
        }
        if (purchaseDate == null) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "资产卡片缺少购置日期，不能计提折旧");
        }
        YearMonth period;
        try {
            period = YearMonth.parse(periodCode, PERIOD_FORMATTER);
        } catch (DateTimeParseException exception) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "折旧期间须为 yyyyMM");
        }
        YearMonth acquisition = YearMonth.from(purchaseDate);
        if (period.isBefore(acquisition)) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "折旧期间不能早于购置月份");
        }
        if (lastDepreciationPeriod != null && periodCode.compareTo(lastDepreciationPeriod) <= 0) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_STATE_CONFLICT, "该期间已计提折旧，请勿重复计提");
        }
        BigDecimal remaining = depreciableAmount().subtract(accumulatedDepreciation);
        if (remaining.signum() <= 0) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_STATE_CONFLICT, "资产已提足折旧");
        }
        YearMonth lastPeriod = acquisition.plusMonths(usefulLifeMonths - 1L);
        BigDecimal amount = period.isBefore(lastPeriod)
                ? monthlyDepreciation().min(remaining) : remaining;
        amount = amount.setScale(Amounts.SCALE, RoundingMode.HALF_UP);
        accumulatedDepreciation = accumulatedDepreciation.add(amount)
                .setScale(Amounts.SCALE, RoundingMode.HALF_UP);
        netBookValue = originalCost.subtract(accumulatedDepreciation)
                .setScale(Amounts.SCALE, RoundingMode.HALF_UP);
        lastDepreciationPeriod = periodCode;
        return amount;
    }

    /**
     * 是否已登记资产卡片。
     *
     * @return true 表示已登记
     */
    public boolean hasAssetCard() {
        return originalCost != null && usefulLifeMonths != null;
    }

    /**
     * 校验并规范化状态。
     *
     * @param value 状态
     * @return 合法状态
     */
    private String validStatus(String value) {
        String target = value == null || value.isBlank() ? QcStatus.EQUIPMENT_RUNNING : value;
        if (!QcStatus.EQUIPMENT_RUNNING.equals(target)
                && !QcStatus.EQUIPMENT_IDLE.equals(target)
                && !QcStatus.EQUIPMENT_DOWN.equals(target)
                && !QcStatus.EQUIPMENT_RETIRED.equals(target)) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID,
                    "设备状态只能为 RUNNING、IDLE、DOWN 或 RETIRED");
        }
        return target;
    }

    /**
     * 直线法月折旧额。
     *
     * @return 月折旧额
     */
    private BigDecimal monthlyDepreciation() {
        return depreciableAmount().divide(BigDecimal.valueOf(usefulLifeMonths),
                Amounts.SCALE, RoundingMode.HALF_UP);
    }

    /**
     * 可折旧总额（原值 ×（1 − 残值率））。
     *
     * @return 可折旧总额
     */
    private BigDecimal depreciableAmount() {
        return originalCost.multiply(BigDecimal.ONE.subtract(salvageRate));
    }
}
