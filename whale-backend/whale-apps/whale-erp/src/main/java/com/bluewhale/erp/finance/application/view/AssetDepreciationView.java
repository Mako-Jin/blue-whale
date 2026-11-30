package com.bluewhale.erp.finance.application.view;

import com.bluewhale.erp.finance.domain.model.AssetDepreciation;
import lombok.Data;

import java.math.BigDecimal;

/**
 * 固定资产折旧记录视图。
 *
 * @author BlueWhale
 */
@Data
public class AssetDepreciationView {

    /** 主键 */
    private Long id;

    /** 资产主键 */
    private Long assetId;

    /** 资产编号 */
    private String assetNo;

    /** 计提期间 */
    private String periodCode;

    /** 本期折旧额 */
    private BigDecimal amount;

    /** 计提后累计折旧 */
    private BigDecimal accumulatedAfter;

    /** 折旧凭证 ID */
    private Long voucherId;

    /** 备注 */
    private String remark;

    /**
     * 由领域对象构建视图。
     *
     * @param depreciation 折旧记录
     * @return 视图
     */
    public static AssetDepreciationView of(AssetDepreciation depreciation) {
        AssetDepreciationView view = new AssetDepreciationView();
        view.setId(depreciation.getId());
        view.setAssetId(depreciation.getAssetId());
        view.setAssetNo(depreciation.getAssetNo());
        view.setPeriodCode(depreciation.getPeriodCode());
        view.setAmount(depreciation.getAmount());
        view.setAccumulatedAfter(depreciation.getAccumulatedAfter());
        view.setVoucherId(depreciation.getVoucherId());
        view.setRemark(depreciation.getRemark());
        return view;
    }
}
