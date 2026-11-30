package com.bluewhale.erp.finance.application.view;

import com.bluewhale.erp.finance.domain.model.FixedAsset;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 固定资产视图。
 *
 * @author BlueWhale
 */
@Data
public class FixedAssetView {

    /** 主键 */
    private Long id;

    /** 资产编号 */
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

    /** 残值率 */
    private BigDecimal salvageRate;

    /** 预计使用月数 */
    private Integer usefulLifeMonths;

    /** 累计折旧 */
    private BigDecimal accumulatedDepreciation;

    /** 账面净值 */
    private BigDecimal netBookValue;

    /** 月折旧额 */
    private BigDecimal monthlyDepreciation;

    /** 状态 */
    private String status;

    /** 资金来源科目 */
    private String fundingAccount;

    /** 处置日期 */
    private LocalDate disposedDate;

    /** 处置收入 */
    private BigDecimal disposalAmount;

    /** 备注 */
    private String remark;

    /**
     * 由领域对象构建视图。
     *
     * @param asset 资产
     * @return 视图
     */
    public static FixedAssetView of(FixedAsset asset) {
        FixedAssetView view = new FixedAssetView();
        view.setId(asset.getId());
        view.setAssetNo(asset.getAssetNo());
        view.setName(asset.getName());
        view.setCategory(asset.getCategory());
        view.setDepartment(asset.getDepartment());
        view.setLocation(asset.getLocation());
        view.setAcquisitionDate(asset.getAcquisitionDate());
        view.setOriginalCost(asset.getOriginalCost());
        view.setSalvageRate(asset.getSalvageRate());
        view.setUsefulLifeMonths(asset.getUsefulLifeMonths());
        view.setAccumulatedDepreciation(asset.getAccumulatedDepreciation());
        view.setNetBookValue(asset.getNetBookValue());
        view.setMonthlyDepreciation(asset.monthlyDepreciation());
        view.setStatus(asset.getStatus());
        view.setFundingAccount(asset.getFundingAccount());
        view.setDisposedDate(asset.getDisposedDate());
        view.setDisposalAmount(asset.getDisposalAmount());
        view.setRemark(asset.getRemark());
        return view;
    }
}
