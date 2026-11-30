package com.bluewhale.erp.hr.application.view;

import com.bluewhale.erp.hr.domain.model.PayrollItem;
import lombok.Data;

import java.math.BigDecimal;

/**
 * 自定义薪资项视图。
 *
 * @author BlueWhale
 */
@Data
public class PayrollItemView {

    /** 主键 */
    private Long id;

    /** 薪资项编码 */
    private String itemCode;

    /** 薪资项名称 */
    private String itemName;

    /** 类型 */
    private String itemType;

    /** 默认金额 */
    private BigDecimal amount;

    /** 状态 */
    private String status;

    /** 备注 */
    private String remark;

    /**
     * 由领域对象构建视图。
     *
     * @param item 薪资项
     * @return 视图
     */
    public static PayrollItemView of(PayrollItem item) {
        PayrollItemView view = new PayrollItemView();
        view.setId(item.getId());
        view.setItemCode(item.getItemCode());
        view.setItemName(item.getItemName());
        view.setItemType(item.getItemType());
        view.setAmount(item.getAmount());
        view.setStatus(item.getStatus());
        view.setRemark(item.getRemark());
        return view;
    }
}
