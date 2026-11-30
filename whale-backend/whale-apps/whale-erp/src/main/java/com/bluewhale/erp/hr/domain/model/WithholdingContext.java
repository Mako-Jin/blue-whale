package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * 个人所得税累计预扣上下文。
 *
 * <p>按《个人所得税扣缴申报管理办法》累计预扣法：
 * 累计应纳税所得额 = 本年累计收入 − 累计减除费用（起征点 × 计薪月数） − 累计专项扣除 − 累计专项附加扣除；
 * 本月税额 = 累计应纳税所得额 × 预扣率 − 速算扣除数 − 累计已预扣税额，且不低于 0。</p>
 *
 * <p>本对象承载本年度本月之前的累计值、当前计薪月份与本月专项附加扣除，
 * 由应用层从历史工资条汇总后构造，领域内不反向依赖仓储。</p>
 *
 * @author BlueWhale
 */
@Data
public class WithholdingContext {

    /** 金额精度 */
    private static final int MONEY_SCALE = 2;

    /** 预扣率表：累计应纳税所得额上限、预扣率、速算扣除数 */
    private static final BigDecimal[][] BRACKETS = {
            {new BigDecimal("36000"), new BigDecimal("0.03"), BigDecimal.ZERO},
            {new BigDecimal("144000"), new BigDecimal("0.10"), new BigDecimal("2520")},
            {new BigDecimal("300000"), new BigDecimal("0.20"), new BigDecimal("16920")},
            {new BigDecimal("420000"), new BigDecimal("0.25"), new BigDecimal("31920")},
            {new BigDecimal("660000"), new BigDecimal("0.30"), new BigDecimal("52920")},
            {new BigDecimal("960000"), new BigDecimal("0.35"), new BigDecimal("85920")},
            {null, new BigDecimal("0.45"), new BigDecimal("181920")}
    };

    /** 本月之前的累计收入 */
    private final BigDecimal cumulativeIncomeBefore;

    /** 本月之前的累计专项扣除（社保 + 公积金 + 专项附加扣除） */
    private final BigDecimal cumulativeDeductionBefore;

    /** 本月之前的累计已预扣税额 */
    private final BigDecimal cumulativeTaxBefore;

    /** 当前计薪月份（1–12） */
    private final int monthIndex;

    /** 本月专项附加扣除 */
    private final BigDecimal specialDeduction;

    /**
     * 私有构造器：统一由工厂方法校验后创建。
     *
     * @param cumulativeIncomeBefore    本月之前累计收入
     * @param cumulativeDeductionBefore 本月之前累计专项扣除
     * @param cumulativeTaxBefore       本月之前累计已预扣税额
     * @param monthIndex                当前计薪月份
     * @param specialDeduction          本月专项附加扣除
     */
    private WithholdingContext(BigDecimal cumulativeIncomeBefore, BigDecimal cumulativeDeductionBefore,
                               BigDecimal cumulativeTaxBefore, int monthIndex, BigDecimal specialDeduction) {
        this.cumulativeIncomeBefore = cumulativeIncomeBefore;
        this.cumulativeDeductionBefore = cumulativeDeductionBefore;
        this.cumulativeTaxBefore = cumulativeTaxBefore;
        this.monthIndex = monthIndex;
        this.specialDeduction = specialDeduction;
    }

    /**
     * 首月或无可参考历史时的上下文：仅当月计薪，累计值均为 0。
     *
     * @return 上下文
     */
    public static WithholdingContext firstMonth() {
        return new WithholdingContext(BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, 1, BigDecimal.ZERO);
    }

    /**
     * 构造累计预扣上下文。
     *
     * @param cumulativeIncomeBefore    本月之前累计收入
     * @param cumulativeDeductionBefore 本月之前累计专项扣除
     * @param cumulativeTaxBefore       本月之前累计已预扣税额
     * @param monthIndex                当前计薪月份（1–12）
     * @param specialDeduction          本月专项附加扣除
     * @return 上下文
     */
    public static WithholdingContext of(BigDecimal cumulativeIncomeBefore, BigDecimal cumulativeDeductionBefore,
                                        BigDecimal cumulativeTaxBefore, int monthIndex,
                                        BigDecimal specialDeduction) {
        if (monthIndex < 1 || monthIndex > 12) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_PAYROLL_DEDUCTION_INVALID,
                    "计薪月份应在 1–12 之间");
        }
        return new WithholdingContext(nz(cumulativeIncomeBefore), nz(cumulativeDeductionBefore),
                nz(cumulativeTaxBefore), monthIndex, nz(specialDeduction));
    }

    /**
     * 计算本年累计收入（含本月应发）。
     *
     * @param grossPay 本月应发工资
     * @return 累计收入
     */
    public BigDecimal cumulativeIncome(BigDecimal grossPay) {
        return cumulativeIncomeBefore.add(nz(grossPay));
    }

    /**
     * 计算本年累计应纳税所得额（含本月，负值归零）。
     *
     * @param grossPay     本月应发工资
     * @param social       本月社保个人部分
     * @param fund         本月公积金个人部分
     * @param taxThreshold 每月减除费用（起征点）
     * @return 累计应纳税所得额
     */
    public BigDecimal cumulativeTaxable(BigDecimal grossPay, BigDecimal social, BigDecimal fund,
                                        BigDecimal taxThreshold) {
        BigDecimal deduction = cumulativeDeductionBefore.add(nz(social)).add(nz(fund)).add(specialDeduction);
        BigDecimal threshold = nz(taxThreshold).multiply(BigDecimal.valueOf(monthIndex));
        BigDecimal taxable = cumulativeIncome(grossPay).subtract(deduction).subtract(threshold);
        return taxable.signum() < 0 ? BigDecimal.ZERO : taxable;
    }

    /**
     * 计算本年累计应纳税额。
     *
     * @param grossPay     本月应发工资
     * @param social       本月社保个人部分
     * @param fund         本月公积金个人部分
     * @param taxThreshold 每月减除费用（起征点）
     * @return 累计应纳税额
     */
    public BigDecimal cumulativeTax(BigDecimal grossPay, BigDecimal social, BigDecimal fund,
                                    BigDecimal taxThreshold) {
        return annualTax(cumulativeTaxable(grossPay, social, fund, taxThreshold));
    }

    /**
     * 计算本月应预扣税额（累计税额减已预扣税额，负值归零）。
     *
     * @param grossPay     本月应发工资
     * @param social       本月社保个人部分
     * @param fund         本月公积金个人部分
     * @param taxThreshold 每月减除费用（起征点）
     * @return 本月税额
     */
    public BigDecimal monthTax(BigDecimal grossPay, BigDecimal social, BigDecimal fund,
                               BigDecimal taxThreshold) {
        BigDecimal tax = cumulativeTax(grossPay, social, fund, taxThreshold).subtract(cumulativeTaxBefore);
        return tax.signum() < 0 ? BigDecimal.ZERO : tax;
    }

    /**
     * 累计预扣率表计算（年度综合所得税率表）。
     *
     * @param taxable 累计应纳税所得额
     * @return 累计应纳税额
     */
    public static BigDecimal annualTax(BigDecimal taxable) {
        BigDecimal amount = nz(taxable);
        if (amount.signum() <= 0) {
            return BigDecimal.ZERO;
        }
        for (BigDecimal[] bracket : BRACKETS) {
            if (bracket[0] == null || amount.compareTo(bracket[0]) <= 0) {
                return amount.multiply(bracket[1]).subtract(bracket[2])
                        .setScale(MONEY_SCALE, RoundingMode.HALF_UP);
            }
        }
        return BigDecimal.ZERO;
    }

    /**
     * 空值转零。
     *
     * @param value 数值
     * @return 非空数值
     */
    private static BigDecimal nz(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }
}
