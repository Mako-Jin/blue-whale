package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * 薪资年度汇算清缴聚合。
 *
 * <p>汇总一个纳税年度内已确认工资条的收入、社保公积金个人部分、专项附加扣除与已预扣税额，
 * 按综合所得年度税率重算年度应纳税额：
 * 应纳税所得额 = 年度综合所得 − 年度基本减除费用 − 社保 − 公积金 − 专项附加扣除（不小于 0）；
 * 应补/应退 = 年度应纳税额 − 已预扣税额（正为应补、负为应退）。
 * 状态 DRAFT → CONFIRMED 或 DRAFT → CANCELLED。</p>
 *
 * @author BlueWhale
 */
@Data
public class AnnualSettlement {

    /** 金额精度 */
    private static final int MONEY_SCALE = 2;

    /** 纳税年度下限 */
    private static final int MIN_YEAR = 2000;

    /** 纳税年度上限 */
    private static final int MAX_YEAR = 2100;

    /** 综合所得年度税率级距上限（含本级上限） */
    private static final BigDecimal[] BRACKET_LIMITS = {
            new BigDecimal("36000"), new BigDecimal("144000"), new BigDecimal("300000"),
            new BigDecimal("420000"), new BigDecimal("660000"), new BigDecimal("960000")};

    /** 各档税率 */
    private static final BigDecimal[] BRACKET_RATES = {
            new BigDecimal("0.03"), new BigDecimal("0.10"), new BigDecimal("0.20"),
            new BigDecimal("0.25"), new BigDecimal("0.30"), new BigDecimal("0.35"),
            new BigDecimal("0.45")};

    /** 各档速算扣除数 */
    private static final BigDecimal[] BRACKET_DEDUCTIONS = {
            BigDecimal.ZERO, new BigDecimal("2520"), new BigDecimal("16920"),
            new BigDecimal("31920"), new BigDecimal("52920"), new BigDecimal("85920"),
            new BigDecimal("181920")};

    /** 主键 */
    private Long id;

    /** 员工编号 */
    private String employeeNo;

    /** 员工姓名快照 */
    private String employeeName;

    /** 纳税年度 */
    private int taxYear;

    /** 年度综合所得（应发合计） */
    private BigDecimal totalIncome;

    /** 年度社保个人部分合计 */
    private BigDecimal totalSocialInsurance;

    /** 年度公积金个人部分合计 */
    private BigDecimal totalHousingFund;

    /** 年度专项附加扣除合计 */
    private BigDecimal totalSpecialDeduction;

    /** 年度已预扣税额合计 */
    private BigDecimal totalTaxWithheld;

    /** 年度基本减除费用（起征点×12） */
    private BigDecimal annualThreshold;

    /** 年度应纳税所得额 */
    private BigDecimal annualTaxable;

    /** 年度应纳税额 */
    private BigDecimal annualTax;

    /** 应补（正）/应退（负）税额 */
    private BigDecimal settleAmount;

    /** 状态：DRAFT / CONFIRMED / CANCELLED */
    private String status;

    /** 备注 */
    private String remark;

    /**
     * 新建年度汇算记录并计算应纳税所得额、年度应纳税额与应补/应退税额。
     *
     * @param employeeNo            员工编号
     * @param employeeName          员工姓名
     * @param taxYear               纳税年度
     * @param totalIncome           年度综合所得
     * @param totalSocialInsurance  年度社保个人部分
     * @param totalHousingFund      年度公积金个人部分
     * @param totalSpecialDeduction 年度专项附加扣除
     * @param totalTaxWithheld      年度已预扣税额
     * @param annualThreshold       年度基本减除费用
     * @param remark                备注
     * @return 年度汇算记录
     */
    public static AnnualSettlement create(String employeeNo, String employeeName, int taxYear,
                                          BigDecimal totalIncome, BigDecimal totalSocialInsurance,
                                          BigDecimal totalHousingFund, BigDecimal totalSpecialDeduction,
                                          BigDecimal totalTaxWithheld, BigDecimal annualThreshold, String remark) {
        AnnualSettlement settlement = new AnnualSettlement();
        settlement.setEmployeeNo(employeeNo);
        settlement.setEmployeeName(employeeName);
        settlement.setTaxYear(taxYear);
        settlement.setTotalIncome(totalIncome);
        settlement.setTotalSocialInsurance(totalSocialInsurance);
        settlement.setTotalHousingFund(totalHousingFund);
        settlement.setTotalSpecialDeduction(totalSpecialDeduction);
        settlement.setTotalTaxWithheld(totalTaxWithheld);
        settlement.setAnnualThreshold(annualThreshold);
        settlement.setRemark(remark);
        settlement.setStatus(HrStatus.SETTLE_DRAFT);
        settlement.validateInputs();
        BigDecimal income = money(totalIncome);
        BigDecimal social = money(totalSocialInsurance);
        BigDecimal fund = money(totalHousingFund);
        BigDecimal special = money(totalSpecialDeduction);
        BigDecimal withheld = money(totalTaxWithheld);
        BigDecimal threshold = money(annualThreshold);
        settlement.setTotalIncome(income);
        settlement.setTotalSocialInsurance(social);
        settlement.setTotalHousingFund(fund);
        settlement.setTotalSpecialDeduction(special);
        settlement.setTotalTaxWithheld(withheld);
        settlement.setAnnualThreshold(threshold);
        BigDecimal taxable = income.subtract(threshold).subtract(social).subtract(fund).subtract(special);
        if (taxable.signum() < 0) {
            taxable = BigDecimal.ZERO;
        }
        taxable = taxable.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        BigDecimal annualTax = annualTax(taxable);
        settlement.setAnnualTaxable(taxable);
        settlement.setAnnualTax(annualTax);
        settlement.setSettleAmount(annualTax.subtract(withheld).setScale(MONEY_SCALE, RoundingMode.HALF_UP));
        return settlement;
    }

    /**
     * 按综合所得年度税率计算应纳税额。
     *
     * @param taxable 应纳税所得额
     * @return 年度应纳税额
     */
    public static BigDecimal annualTax(BigDecimal taxable) {
        if (taxable == null || taxable.signum() <= 0) {
            return BigDecimal.ZERO.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        }
        BigDecimal value = taxable.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        int index = 0;
        while (index < BRACKET_LIMITS.length && value.compareTo(BRACKET_LIMITS[index]) > 0) {
            index++;
        }
        BigDecimal tax = value.multiply(BRACKET_RATES[index]).subtract(BRACKET_DEDUCTIONS[index]);
        if (tax.signum() < 0) {
            return BigDecimal.ZERO.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        }
        return tax.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
    }

    /**
     * 确认年度汇算（仅草稿可确认）。
     */
    public void confirm() {
        if (!HrStatus.SETTLE_DRAFT.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_STATE_CONFLICT, "只有草稿状态的汇算记录可以确认");
        }
        status = HrStatus.SETTLE_CONFIRMED;
    }

    /**
     * 取消年度汇算（已确认不可取消）。
     */
    public void cancel() {
        if (!HrStatus.SETTLE_DRAFT.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_STATE_CONFLICT, "只有草稿状态的汇算记录可以取消");
        }
        status = HrStatus.SETTLE_CANCELLED;
    }

    /**
     * 校验输入数据。
     */
    private void validateInputs() {
        employeeNo = requireText(employeeNo, "员工编号");
        employeeName = requireText(employeeName, "员工姓名");
        if (taxYear < MIN_YEAR || taxYear > MAX_YEAR) {
            throw ErpErrorCode.exception(ErpErrorCode.ANNUAL_SETTLE_INVALID, "纳税年度应在 2000–2100 之间");
        }
        requireNonNegative(totalIncome, "年度综合所得");
        requireNonNegative(totalSocialInsurance, "年度社保");
        requireNonNegative(totalHousingFund, "年度公积金");
        requireNonNegative(totalSpecialDeduction, "年度专项附加扣除");
        requireNonNegative(totalTaxWithheld, "年度已预扣税额");
        requireNonNegative(annualThreshold, "年度基本减除费用");
    }

    /**
     * 校验金额非空且非负。
     *
     * @param value 金额
     * @param field 字段名
     */
    private static void requireNonNegative(BigDecimal value, String field) {
        if (value == null || value.signum() < 0) {
            throw ErpErrorCode.exception(ErpErrorCode.ANNUAL_SETTLE_INVALID, field + "不能为空或负数");
        }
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
            throw ErpErrorCode.exception(ErpErrorCode.ANNUAL_SETTLE_INVALID, field + "不能为空");
        }
        return value.trim();
    }

    /**
     * 金额按 2 位四舍五入。
     *
     * @param value 金额
     * @return 规范化金额
     */
    private static BigDecimal money(BigDecimal value) {
        return value.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
    }
}
