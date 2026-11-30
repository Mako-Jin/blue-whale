package com.bluewhale.erp.finance.application.view;

import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 现金流预测明细行（未结应收/应付按到期日归集）。
 *
 * @author BlueWhale
 */
@Data
public class CashFlowItemView {

    /** 单据号 */
    private String docNo;

    /** 往来方名称 */
    private String partyName;

    /** 到期日 */
    private LocalDate dueDate;

    /** 未结金额 */
    private BigDecimal amount;

    /**
     * 构建明细行。
     *
     * @param docNo     单据号
     * @param partyName 往来方名称
     * @param dueDate   到期日
     * @param amount    未结金额
     * @return 明细行
     */
    public static CashFlowItemView of(String docNo, String partyName, LocalDate dueDate, BigDecimal amount) {
        CashFlowItemView view = new CashFlowItemView();
        view.setDocNo(docNo);
        view.setPartyName(partyName);
        view.setDueDate(dueDate);
        view.setAmount(amount);
        return view;
    }
}
