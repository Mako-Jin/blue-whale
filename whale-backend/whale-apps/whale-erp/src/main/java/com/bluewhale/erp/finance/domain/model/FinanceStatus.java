package com.bluewhale.erp.finance.domain.model;

/**
 * 财务模块状态与类型常量。
 *
 * @author BlueWhale
 */
public final class FinanceStatus {

    /** 凭证草稿 */
    public static final String VOUCHER_DRAFT = "DRAFT";

    /** 凭证已记账 */
    public static final String VOUCHER_POSTED = "POSTED";

    /** 凭证已红冲 */
    public static final String VOUCHER_REVERSED = "REVERSED";

    /** 手工凭证 */
    public static final String TYPE_MANUAL = "MANUAL";

    /** 红冲凭证 */
    public static final String TYPE_REVERSAL = "REVERSAL";

    /** 台账未结 */
    public static final String LEDGER_OPEN = "OPEN";

    /** 台账部分核销 */
    public static final String LEDGER_PARTIALLY_SETTLED = "PARTIALLY_SETTLED";

    /** 台账已结清 */
    public static final String LEDGER_SETTLED = "SETTLED";

    /** 台账已核销坏账 */
    public static final String LEDGER_WRITTEN_OFF = "WRITTEN_OFF";

    /** 银行结算 */
    public static final String SETTLE_BANK = "BANK";

    /** 固定资产使用中 */
    public static final String ASSET_IN_USE = "IN_USE";

    /** 固定资产已处置 */
    public static final String ASSET_DISPOSED = "DISPOSED";

    /** 来源类型：固定资产购入 */
    public static final String SOURCE_ASSET_ACQUISITION = "ASSET_ACQUISITION";

    /** 来源类型：固定资产折旧 */
    public static final String SOURCE_ASSET_DEPRECIATION = "ASSET_DEPRECIATION";

    /** 来源类型：固定资产处置 */
    public static final String SOURCE_ASSET_DISPOSAL = "ASSET_DISPOSAL";

    /** 成本类型：材料 */
    public static final String COST_MATERIAL = "MATERIAL";

    /** 成本类型：人工 */
    public static final String COST_LABOR = "LABOR";

    /** 成本类型：制造费用 */
    public static final String COST_OVERHEAD = "OVERHEAD";

    /** 银行账户启用 */
    public static final String BANK_ACCOUNT_ENABLED = "ENABLED";

    /** 银行账户停用 */
    public static final String BANK_ACCOUNT_DISABLED = "DISABLED";

    /** 资金方向：流入 */
    public static final String FUND_DIRECTION_IN = "IN";

    /** 资金方向：流出 */
    public static final String FUND_DIRECTION_OUT = "OUT";

    /** 资金类别：经营活动 */
    public static final String FUND_CATEGORY_OPERATING = "OPERATING";

    /** 资金类别：投资活动 */
    public static final String FUND_CATEGORY_INVESTING = "INVESTING";

    /** 资金类别：筹资活动 */
    public static final String FUND_CATEGORY_FINANCING = "FINANCING";

    /** 票据类型：应收票据 */
    public static final String NOTE_TYPE_RECEIVABLE = "RECEIVABLE";

    /** 票据类型：应付票据 */
    public static final String NOTE_TYPE_PAYABLE = "PAYABLE";

    /** 票据状态：持有 */
    public static final String NOTE_HOLDING = "HOLDING";

    /** 票据状态：已背书 */
    public static final String NOTE_ENDORSED = "ENDORSED";

    /** 票据状态：已贴现 */
    public static final String NOTE_DISCOUNTED = "DISCOUNTED";

    /** 票据状态：已兑付 */
    public static final String NOTE_SETTLED = "SETTLED";

    /**
     * 私有构造器：常量类，禁止实例化。
     */
    private FinanceStatus() {
    }
}
