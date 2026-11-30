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
 * 预算编制记录（期间 + 科目 + 部门）。
 *
 * <p>不变量：期间为 yyyyMM、科目编码与名称非空、预算金额非负且最多两位小数；
 * 部门为空表示全公司预算。</p>
 *
 * @author BlueWhale
 */
@Data
public class Budget {

    /** 期间格式 */
    private static final DateTimeFormatter PERIOD_FORMATTER = DateTimeFormatter.ofPattern("yyyyMM");

    /** 主键 */
    private Long id;

    /** 期间 yyyyMM */
    private String periodCode;

    /** 科目编码 */
    private String accountCode;

    /** 科目名称快照 */
    private String accountName;

    /** 部门（空表示全公司） */
    private String department;

    /** 预算金额 */
    private BigDecimal budgetAmount;

    /** 备注 */
    private String remark;

    /**
     * 新建预算记录。
     *
     * @param periodCode   期间 yyyyMM
     * @param accountCode  科目编码
     * @param accountName  科目名称
     * @param department   部门（可空）
     * @param budgetAmount 预算金额
     * @param remark       备注
     * @return 预算记录
     */
    public static Budget create(String periodCode, String accountCode, String accountName,
                                String department, BigDecimal budgetAmount, String remark) {
        Budget budget = new Budget();
        budget.setPeriodCode(normalizePeriod(periodCode));
        budget.setAccountCode(requireCode(accountCode));
        budget.setAccountName(requireName(accountName));
        budget.setDepartment(normalizeDepartment(department));
        budget.setBudgetAmount(normalizeAmount(budgetAmount));
        budget.setRemark(remark);
        return budget;
    }

    /**
     * 修改预算金额、科目名称与备注（期间、科目、部门为唯一键，不可改）。
     *
     * @param accountName  科目名称
     * @param budgetAmount 预算金额
     * @param remark       备注
     */
    public void update(String accountName, BigDecimal budgetAmount, String remark) {
        setAccountName(requireName(accountName));
        setBudgetAmount(normalizeAmount(budgetAmount));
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
            throw ErpErrorCode.exception(ErpErrorCode.BUDGET_INVALID, "期间不能为空");
        }
        try {
            YearMonth.parse(periodCode.trim(), PERIOD_FORMATTER);
        } catch (DateTimeParseException exception) {
            throw ErpErrorCode.exception(ErpErrorCode.BUDGET_INVALID, "期间格式应为 yyyyMM");
        }
        return periodCode.trim();
    }

    /**
     * 规范化部门：空值统一为空串。
     *
     * @param department 部门
     * @return 部门
     */
    public static String normalizeDepartment(String department) {
        return department == null ? "" : department.trim();
    }

    /**
     * 校验科目编码非空。
     *
     * @param accountCode 科目编码
     * @return 科目编码
     */
    private static String requireCode(String accountCode) {
        if (accountCode == null || accountCode.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.BUDGET_INVALID, "科目编码不能为空");
        }
        return accountCode.trim();
    }

    /**
     * 校验科目名称非空。
     *
     * @param accountName 科目名称
     * @return 科目名称
     */
    private static String requireName(String accountName) {
        if (accountName == null || accountName.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.BUDGET_INVALID, "科目名称不能为空");
        }
        return accountName.trim();
    }

    /**
     * 规范化金额：非负、两位小数。
     *
     * @param amount 金额
     * @return 金额
     */
    private static BigDecimal normalizeAmount(BigDecimal amount) {
        return Amounts.nonNegative(amount, "预算金额").setScale(Amounts.SCALE, RoundingMode.HALF_UP);
    }
}
