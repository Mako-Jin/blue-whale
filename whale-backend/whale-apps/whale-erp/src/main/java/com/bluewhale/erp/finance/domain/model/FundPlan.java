package com.bluewhale.erp.finance.domain.model;

import com.bluewhale.erp.common.Amounts;
import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;

/**
 * 资金计划（期间 + 银行账户 + 方向 + 类别）。
 *
 * <p>不变量：期间为 yyyyMM；银行账户必填；方向仅允许流入/流出；
 * 类别仅允许经营/投资/筹资；计划金额非负且最多两位小数。</p>
 *
 * @author BlueWhale
 */
@Data
public class FundPlan {

    /** 期间格式 */
    private static final DateTimeFormatter PERIOD_FORMATTER = DateTimeFormatter.ofPattern("yyyyMM");

    /** 主键 */
    private Long id;

    /** 期间 yyyyMM */
    private String periodCode;

    /** 银行账户 ID */
    private Long accountId;

    /** 银行账户编码快照 */
    private String accountNo;

    /** 银行账户名称快照 */
    private String accountName;

    /** 方向：IN / OUT */
    private String direction;

    /** 类别：OPERATING / INVESTING / FINANCING */
    private String category;

    /** 计划金额 */
    private BigDecimal planAmount;

    /** 备注 */
    private String remark;

    /**
     * 新建资金计划。
     *
     * @param periodCode  期间 yyyyMM
     * @param accountId   银行账户 ID
     * @param accountNo   银行账户编码快照
     * @param accountName 银行账户名称快照
     * @param direction   方向 IN / OUT
     * @param category    类别 OPERATING / INVESTING / FINANCING
     * @param planAmount  计划金额
     * @param remark      备注
     * @return 资金计划
     */
    public static FundPlan create(String periodCode, Long accountId, String accountNo, String accountName,
                                  String direction, String category, BigDecimal planAmount, String remark) {
        FundPlan plan = new FundPlan();
        plan.setPeriodCode(normalizePeriod(periodCode));
        plan.setAccountId(requireAccountId(accountId));
        plan.setAccountNo(requireText(accountNo, "银行账户编码"));
        plan.setAccountName(requireText(accountName, "银行账户名称"));
        plan.setDirection(normalizeDirection(direction));
        plan.setCategory(normalizeCategory(category));
        plan.setPlanAmount(normalizeAmount(planAmount));
        plan.setRemark(remark);
        return plan;
    }

    /**
     * 修改计划金额与账户快照（唯一键字段不可修改）。
     *
     * @param accountNo   银行账户编码快照
     * @param accountName 银行账户名称快照
     * @param planAmount  计划金额
     * @param remark      备注
     */
    public void update(String accountNo, String accountName, BigDecimal planAmount, String remark) {
        setAccountNo(requireText(accountNo, "银行账户编码"));
        setAccountName(requireText(accountName, "银行账户名称"));
        setPlanAmount(normalizeAmount(planAmount));
        setRemark(remark);
    }

    /**
     * 规范化并校验期间。
     *
     * @param periodCode 期间 yyyyMM
     * @return 期间
     */
    public static String normalizePeriod(String periodCode) {
        if (periodCode == null || periodCode.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.FUND_INVALID, "期间不能为空");
        }
        try {
            YearMonth.parse(periodCode.trim(), PERIOD_FORMATTER);
        } catch (DateTimeParseException exception) {
            throw ErpErrorCode.exception(ErpErrorCode.FUND_INVALID, "期间格式应为 yyyyMM");
        }
        return periodCode.trim();
    }

    /**
     * 将期间解析为年月。
     *
     * @param periodCode 期间 yyyyMM
     * @return 年月
     */
    public static YearMonth parseMonth(String periodCode) {
        return YearMonth.parse(normalizePeriod(periodCode), PERIOD_FORMATTER);
    }

    /**
     * 规范化并校验资金方向。
     *
     * @param direction 方向
     * @return 方向
     */
    public static String normalizeDirection(String direction) {
        if (!FinanceStatus.FUND_DIRECTION_IN.equals(direction)
                && !FinanceStatus.FUND_DIRECTION_OUT.equals(direction)) {
            throw ErpErrorCode.exception(ErpErrorCode.FUND_INVALID, "资金方向仅支持 IN / OUT");
        }
        return direction;
    }

    /**
     * 规范化并校验资金类别。
     *
     * @param category 类别
     * @return 类别
     */
    public static String normalizeCategory(String category) {
        if (!FinanceStatus.FUND_CATEGORY_OPERATING.equals(category)
                && !FinanceStatus.FUND_CATEGORY_INVESTING.equals(category)
                && !FinanceStatus.FUND_CATEGORY_FINANCING.equals(category)) {
            throw ErpErrorCode.exception(ErpErrorCode.FUND_INVALID,
                    "资金类别仅支持 OPERATING / INVESTING / FINANCING");
        }
        return category;
    }

    /**
     * 校验银行账户 ID 非空。
     *
     * @param accountId 银行账户 ID
     * @return 银行账户 ID
     */
    private static Long requireAccountId(Long accountId) {
        if (accountId == null) {
            throw ErpErrorCode.exception(ErpErrorCode.FUND_INVALID, "银行账户不能为空");
        }
        return accountId;
    }

    /**
     * 校验文本非空。
     *
     * @param value 文本
     * @param field 字段名
     * @return 去空格后的文本
     */
    private static String requireText(String value, String field) {
        if (value == null || value.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.FUND_INVALID, field + "不能为空");
        }
        return value.trim();
    }

    /**
     * 规范化金额：非负、两位小数。
     *
     * @param amount 金额
     * @return 金额
     */
    private static BigDecimal normalizeAmount(BigDecimal amount) {
        return Amounts.nonNegative(amount, "计划金额").setScale(Amounts.SCALE, RoundingMode.HALF_UP);
    }
}
