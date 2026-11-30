package com.bluewhale.erp.finance.domain.model;

import com.bluewhale.erp.common.Amounts;
import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;

/**
 * 固定资产卡片（直线法折旧）。
 *
 * <p>不变量：原值大于 0、使用月数大于 0、残值率在 0 到 1 之间；
 * 累计折旧不超过「原值 ×（1 − 残值率）」；已处置资产不再计提折旧。</p>
 *
 * @author BlueWhale
 */
@Data
public class FixedAsset {

    /** 期间编码格式 */
    private static final DateTimeFormatter PERIOD_FORMATTER = DateTimeFormatter.ofPattern("yyyyMM");

    /** 主键 */
    private Long id;

    /** 资产编号（租户内唯一） */
    private String assetNo;

    /** 资产名称 */
    private String name;

    /** 资产类别 */
    private String category;

    /** 使用部门 */
    private String department;

    /** 存放地点 */
    private String location;

    /** 购入日期 */
    private LocalDate acquisitionDate;

    /** 原值 */
    private BigDecimal originalCost;

    /** 残值率（0–1） */
    private BigDecimal salvageRate;

    /** 预计使用月数 */
    private Integer usefulLifeMonths;

    /** 累计折旧 */
    private BigDecimal accumulatedDepreciation;

    /** 账面净值 */
    private BigDecimal netBookValue;

    /** 状态：IN_USE / DISPOSED */
    private String status;

    /** 购入资金来源科目（默认银行存款） */
    private String fundingAccount;

    /** 处置日期 */
    private LocalDate disposedDate;

    /** 处置收入 */
    private BigDecimal disposalAmount;

    /** 备注 */
    private String remark;

    /**
     * 新建资产卡片。
     *
     * @param assetNo        资产编号
     * @param name           资产名称
     * @param category       资产类别
     * @param department     使用部门
     * @param location       存放地点
     * @param acquisitionDate 购入日期
     * @param originalCost   原值
     * @param salvageRate    残值率
     * @param usefulLifeMonths 使用月数
     * @param fundingAccount 资金来源科目
     * @param remark         备注
     * @return 资产
     */
    public static FixedAsset create(String assetNo, String name, String category, String department,
                                    String location, LocalDate acquisitionDate, BigDecimal originalCost,
                                    BigDecimal salvageRate, Integer usefulLifeMonths,
                                    String fundingAccount, String remark) {
        if (assetNo == null || assetNo.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.ASSET_INVALID, "资产编号不能为空");
        }
        if (name == null || name.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.ASSET_INVALID, "资产名称不能为空");
        }
        if (acquisitionDate == null) {
            throw ErpErrorCode.exception(ErpErrorCode.ASSET_INVALID, "购入日期不能为空");
        }
        if (originalCost == null || originalCost.signum() <= 0) {
            throw ErpErrorCode.exception(ErpErrorCode.ASSET_INVALID, "原值须大于 0");
        }
        BigDecimal rate = salvageRate == null ? BigDecimal.ZERO : salvageRate;
        if (rate.signum() < 0 || rate.compareTo(BigDecimal.ONE) >= 0) {
            throw ErpErrorCode.exception(ErpErrorCode.ASSET_INVALID, "残值率须在 0 到 1 之间");
        }
        if (usefulLifeMonths == null || usefulLifeMonths <= 0) {
            throw ErpErrorCode.exception(ErpErrorCode.ASSET_INVALID, "使用月数须大于 0");
        }
        FixedAsset asset = new FixedAsset();
        asset.setAssetNo(assetNo.trim());
        asset.setName(name.trim());
        asset.setCategory(category);
        asset.setDepartment(department);
        asset.setLocation(location);
        asset.setAcquisitionDate(acquisitionDate);
        asset.setOriginalCost(originalCost.setScale(Amounts.SCALE, RoundingMode.HALF_UP));
        asset.setSalvageRate(rate);
        asset.setUsefulLifeMonths(usefulLifeMonths);
        asset.setAccumulatedDepreciation(BigDecimal.ZERO.setScale(Amounts.SCALE, RoundingMode.HALF_UP));
        asset.setNetBookValue(originalCost.setScale(Amounts.SCALE, RoundingMode.HALF_UP));
        asset.setStatus(FinanceStatus.ASSET_IN_USE);
        asset.setFundingAccount(fundingAccount);
        asset.setRemark(remark);
        return asset;
    }

    /**
     * 更新可编辑的基础信息（不改原值、使用月数与折旧进度）。
     *
     * @param name       名称
     * @param category   类别
     * @param department 使用部门
     * @param location   存放地点
     * @param remark     备注
     */
    public void updateBasic(String name, String category, String department, String location, String remark) {
        requireInUse();
        if (name != null && !name.isBlank()) {
            setName(name.trim());
        }
        setCategory(category);
        setDepartment(department);
        setLocation(location);
        setRemark(remark);
    }

    /**
     * 直线法月折旧额。
     *
     * @return 月折旧额
     */
    public BigDecimal monthlyDepreciation() {
        BigDecimal depreciable = depreciableAmount();
        if (usefulLifeMonths == null || usefulLifeMonths <= 0) {
            return BigDecimal.ZERO;
        }
        return depreciable.divide(BigDecimal.valueOf(usefulLifeMonths), Amounts.SCALE, RoundingMode.HALF_UP);
    }

    /**
     * 指定期间应计提的折旧额：不足一月按剩余可折旧额封顶，已提足返回 0。
     *
     * @param periodCode 期间编码 yyyyMM
     * @return 本期折旧额
     */
    public BigDecimal depreciationAmount(String periodCode) {
        if (!inUse() || periodCode == null) {
            return BigDecimal.ZERO;
        }
        if (periodCode.compareTo(acquisitionDate.format(PERIOD_FORMATTER)) < 0) {
            return BigDecimal.ZERO;
        }
        BigDecimal remaining = depreciableAmount().subtract(accumulatedDepreciation);
        if (remaining.signum() <= 0) {
            return BigDecimal.ZERO;
        }
        if (periodCode.compareTo(lastDepreciationPeriod()) >= 0) {
            return remaining.setScale(Amounts.SCALE, RoundingMode.HALF_UP);
        }
        return monthlyDepreciation().min(remaining);
    }

    /**
     * 计提折旧。
     *
     * @param amount 本期折旧额
     */
    public void depreciate(BigDecimal amount) {
        requireInUse();
        if (amount == null || amount.signum() <= 0) {
            return;
        }
        BigDecimal next = accumulatedDepreciation.add(amount);
        BigDecimal cap = depreciableAmount();
        if (next.compareTo(cap) > 0) {
            next = cap;
        }
        setAccumulatedDepreciation(next.setScale(Amounts.SCALE, RoundingMode.HALF_UP));
        setNetBookValue(originalCost.subtract(next).setScale(Amounts.SCALE, RoundingMode.HALF_UP));
    }

    /**
     * 处置资产：状态置为已处置，账面净值清零，累计折旧补足到原值。
     *
     * @param disposedDate 处置日期
     * @param proceeds     处置收入
     */
    public void dispose(LocalDate disposedDate, BigDecimal proceeds) {
        requireInUse();
        setStatus(FinanceStatus.ASSET_DISPOSED);
        setDisposedDate(disposedDate);
        setDisposalAmount(proceeds);
        setAccumulatedDepreciation(originalCost);
        setNetBookValue(BigDecimal.ZERO.setScale(Amounts.SCALE, RoundingMode.HALF_UP));
    }

    /**
     * 处置前账面净值。
     *
     * @return 原值减去累计折旧
     */
    public BigDecimal netValueBeforeDisposal() {
        return originalCost.subtract(accumulatedDepreciation);
    }

    /**
     * 是否使用中。
     *
     * @return true 表示使用中
     */
    public boolean inUse() {
        return FinanceStatus.ASSET_IN_USE.equals(status);
    }

    /**
     * 可折旧总额（原值 ×（1 − 残值率））。
     *
     * @return 可折旧总额
     */
    private BigDecimal depreciableAmount() {
        return originalCost.multiply(BigDecimal.ONE.subtract(salvageRate));
    }

    /**
     * 最后一个折旧期间（购入月 + 使用月数 - 1），尾差在此月一次提足。
     *
     * @return 最后折旧期间 yyyyMM
     */
    private String lastDepreciationPeriod() {
        return YearMonth.from(acquisitionDate).plusMonths(usefulLifeMonths - 1L).format(PERIOD_FORMATTER);
    }

    /**
     * 要求资产处于使用中。
     */
    private void requireInUse() {
        if (!inUse()) {
            throw ErpErrorCode.exception(ErpErrorCode.ASSET_ALREADY_DISPOSED);
        }
    }
}
