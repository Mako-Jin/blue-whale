package com.bluewhale.erp.hr.application.view;

import com.bluewhale.erp.hr.domain.model.PayslipItem;
import lombok.Data;

import java.math.BigDecimal;

/**
 * 工资条薪资项明细视图。
 *
 * @author BlueWhale
 */
@Data
public class PayslipItemView {

    /** 薪资项编码 */
    private String itemCode;

    /** 薪资项名称 */
    private String itemName;

    /** 类型 */
    private String itemType;

    /** 金额 */
    private BigDecimal amount;

    /**
     * 由领域对象构建视图。
     *
     * @param item 薪资项明细
     * @return 视图
     */
    public static PayslipItemView of(PayslipItem item) {
        PayslipItemView view = new PayslipItemView();
        view.setItemCode(item.getItemCode());
        view.setItemName(item.getItemName());
        view.setItemType(item.getItemType());
        view.setAmount(item.getAmount());
        return view;
    }
}
