package com.bluewhale.erp.hr.domain.model;

import lombok.Data;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * 工资条薪资项明细（薪资项快照）。
 *
 * <p>明细随工资条生成并冻结名称与金额，后续薪资项调整不影响历史工资条。</p>
 *
 * @author BlueWhale
 */
@Data
public class PayslipItem {

    /** 金额精度 */
    private static final int MONEY_SCALE = 2;

    /** 薪资项编码 */
    private String itemCode;

    /** 薪资项名称 */
    private String itemName;

    /** 类型：EARNING / DEDUCTION */
    private String itemType;

    /** 金额 */
    private BigDecimal amount;

    /**
     * 由薪资项生成明细快照。
     *
     * @param item 薪资项
     * @return 明细
     */
    public static PayslipItem of(PayrollItem item) {
        PayslipItem line = new PayslipItem();
        line.setItemCode(item.getItemCode());
        line.setItemName(item.getItemName());
        line.setItemType(item.getItemType());
        line.setAmount(item.getAmount().setScale(MONEY_SCALE, RoundingMode.HALF_UP));
        return line;
    }

    /**
     * 是否收入项。
     *
     * @return 收入项为真
     */
    public boolean earning() {
        return HrStatus.ITEM_EARNING.equals(itemType);
    }
}
