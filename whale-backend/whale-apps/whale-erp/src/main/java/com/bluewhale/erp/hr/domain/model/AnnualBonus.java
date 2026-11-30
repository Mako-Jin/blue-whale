package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * 年终奖聚合（全年一次性奖金）。
 *
 * <p>不变量：员工编号/姓名、奖金年度与奖金金额必填，年度在 2000–2100 之间，金额大于 0；
 * 同一员工同一纳税年度只允许一笔（由仓储唯一键与应用层校验保证）；按单独计税计算个税，
 * 实发 = 奖金 − 个税；状态 DRAFT → PAID，或 DRAFT → CANCELLED。</p>
 *
 * @author BlueWhale
 */
@Data
public class AnnualBonus {

    /** 金额精度 */
    private static final int MONEY_SCALE = 2;

    /** 计税月份数 */
    private static final int MONTHS = 12;

    /** 奖金年度下限 */
    private static final int MIN_YEAR = 2000;

    /** 奖金年度上限 */
    private static final int MAX_YEAR = 2100;

    /** 主键 */
    private Long id;

    /** 年终奖单号 */
    private String bonusNo;

    /** 员工编号 */
    private String employeeNo;

    /** 员工姓名快照 */
    private String employeeName;

    /** 奖金所属年度 */
    private int bonusYear;

    /** 奖金金额 */
    private BigDecimal amount;

    /** 单独计税个税 */
    private BigDecimal tax;

    /** 实发金额 */
    private BigDecimal netAmount;

    /** 状态：DRAFT / PAID / CANCELLED */
    private String status;

    /** 备注 */
    private String remark;

    /**
     * 新建年终奖并完成单独计税。
     *
     * @param employeeNo   员工编号
     * @param employeeName 员工姓名
     * @param bonusYear    奖金所属年度
     * @param amount       奖金金额
     * @param remark       备注
     * @return 年终奖
     */
    public static AnnualBonus create(String employeeNo, String employeeName, int bonusYear,
                                     BigDecimal amount, String remark) {
        AnnualBonus bonus = new AnnualBonus();
        bonus.setEmployeeNo(employeeNo);
        bonus.setEmployeeName(employeeName);
        bonus.setBonusYear(bonusYear);
        bonus.setAmount(amount);
        bonus.setStatus(HrStatus.BONUS_DRAFT);
        bonus.setRemark(remark);
        bonus.validate();
        bonus.setTax(bonusTax(bonus.getAmount()));
        bonus.setNetAmount(bonus.getAmount().subtract(bonus.getTax())
                .setScale(MONEY_SCALE, RoundingMode.HALF_UP));
        return bonus;
    }

    /**
     * 校验年终奖数据。
     */
    public void validate() {
        employeeNo = requireText(employeeNo, "员工编号");
        employeeName = requireText(employeeName, "员工姓名");
        if (bonusYear < MIN_YEAR || bonusYear > MAX_YEAR) {
            throw ErpErrorCode.exception(ErpErrorCode.BONUS_INVALID, "奖金年度应在 2000–2100 之间");
        }
        if (amount == null || amount.signum() <= 0) {
            throw ErpErrorCode.exception(ErpErrorCode.BONUS_INVALID, "奖金金额必须大于 0");
        }
        amount = amount.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
    }

    /**
     * 发放年终奖（仅已计税可发放）。
     */
    public void pay() {
        if (!HrStatus.BONUS_DRAFT.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_STATE_CONFLICT, "只有已计税年终奖可以发放");
        }
        status = HrStatus.BONUS_PAID;
    }

    /**
     * 取消年终奖（已发放禁止取消）。
     */
    public void cancel() {
        if (!HrStatus.BONUS_DRAFT.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_STATE_CONFLICT, "已发放年终奖不能取消");
        }
        status = HrStatus.BONUS_CANCELLED;
    }

    /**
     * 全年一次性奖金单独计税：奖金 ÷ 12 确定月度税率与速算扣除数，
     * 税额 = 奖金 × 税率 − 速算扣除数，负值归零。
     *
     * @param amount 奖金金额
     * @return 税额
     */
    public static BigDecimal bonusTax(BigDecimal amount) {
        BigDecimal value = amount == null ? BigDecimal.ZERO : amount;
        if (value.signum() <= 0) {
            return BigDecimal.ZERO;
        }
        BigDecimal monthly = value.divide(BigDecimal.valueOf(MONTHS), MONEY_SCALE, RoundingMode.HALF_UP);
        BigDecimal rate;
        BigDecimal deduction;
        if (monthly.compareTo(new BigDecimal("3000")) <= 0) {
            rate = new BigDecimal("0.03");
            deduction = BigDecimal.ZERO;
        } else if (monthly.compareTo(new BigDecimal("12000")) <= 0) {
            rate = new BigDecimal("0.10");
            deduction = new BigDecimal("210");
        } else if (monthly.compareTo(new BigDecimal("25000")) <= 0) {
            rate = new BigDecimal("0.20");
            deduction = new BigDecimal("1410");
        } else if (monthly.compareTo(new BigDecimal("35000")) <= 0) {
            rate = new BigDecimal("0.25");
            deduction = new BigDecimal("2660");
        } else if (monthly.compareTo(new BigDecimal("55000")) <= 0) {
            rate = new BigDecimal("0.30");
            deduction = new BigDecimal("4410");
        } else if (monthly.compareTo(new BigDecimal("80000")) <= 0) {
            rate = new BigDecimal("0.35");
            deduction = new BigDecimal("7160");
        } else {
            rate = new BigDecimal("0.45");
            deduction = new BigDecimal("15160");
        }
        BigDecimal tax = value.multiply(rate).subtract(deduction);
        return tax.signum() < 0 ? BigDecimal.ZERO : tax.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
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
            throw ErpErrorCode.exception(ErpErrorCode.BONUS_INVALID, field + "不能为空");
        }
        return value.trim();
    }
}
