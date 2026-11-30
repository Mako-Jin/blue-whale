package com.bluewhale.erp.finance.application.view;

import com.bluewhale.erp.finance.domain.model.CostCollection;
import lombok.Data;

import java.math.BigDecimal;

/**
 * 成本归集视图。
 *
 * @author BlueWhale
 */
@Data
public class CostCollectionView {

    /** 主键 */
    private Long id;

    /** 期间 yyyyMM */
    private String periodCode;

    /** 成本中心 */
    private String costCenter;

    /** 成本类型 */
    private String costType;

    /** 归集金额 */
    private BigDecimal amount;

    /** 备注 */
    private String remark;

    /**
     * 由领域对象构建视图。
     *
     * @param collection 归集记录
     * @return 视图
     */
    public static CostCollectionView of(CostCollection collection) {
        CostCollectionView view = new CostCollectionView();
        view.setId(collection.getId());
        view.setPeriodCode(collection.getPeriodCode());
        view.setCostCenter(collection.getCostCenter());
        view.setCostType(collection.getCostType());
        view.setAmount(collection.getAmount());
        view.setRemark(collection.getRemark());
        return view;
    }
}
