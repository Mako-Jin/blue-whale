package com.bluewhale.erp.finance.application.view;

import lombok.Data;

import java.math.BigDecimal;
import java.util.List;

/**
 * 现金流预测视图。
 *
 * <p>计划流入/流出来自期内资金计划；应收/应付到期金额来自未结台账按到期日落入期间的部分；
 * 合计流入 = 计划流入 + 应收到期，合计流出 = 计划流出 + 应付到期，净额 = 合计流入 − 合计流出。</p>
 *
 * @author BlueWhale
 */
@Data
public class CashFlowView {

    /** 期间 yyyyMM */
    private String periodCode;

    /** 计划流入 */
    private BigDecimal planInflow;

    /** 计划流出 */
    private BigDecimal planOutflow;

    /** 计划净额 */
    private BigDecimal planNet;

    /** 未结应收到期金额 */
    private BigDecimal receivableDue;

    /** 未结应付到期金额 */
    private BigDecimal payableDue;

    /** 合计流入（计划流入 + 应收到期） */
    private BigDecimal totalInflow;

    /** 合计流出（计划流出 + 应付到期） */
    private BigDecimal totalOutflow;

    /** 现金净流量（合计流入 − 合计流出） */
    private BigDecimal netCashFlow;

    /** 资金计划明细 */
    private List<FundPlanView> plans;

    /** 应收到期明细 */
    private List<CashFlowItemView> receivables;

    /** 应付到期明细 */
    private List<CashFlowItemView> payables;
}
