package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Set;

/**
 * 专项附加扣除聚合。
 *
 * <p>不变量：员工编号与扣除类型必填且类型在法定范围内；月扣除金额非负；
 * 状态只能是启用或停用；同一员工同一扣除类型仅保留一条配置（由仓储唯一键与应用层校验保证）。
 * 只有启用配置参与个税累计预扣计算。</p>
 *
 * @author BlueWhale
 */
@Data
public class SpecialDeduction {

    /** 月扣除金额精度 */
    private static final int AMOUNT_SCALE = 2;

    /** 法定扣除类型 */
    private static final Set<String> TYPES = Set.of(
            "CHILDREN_EDUCATION", "CONTINUING_EDUCATION", "HOUSING_LOAN",
            "HOUSING_RENT", "ELDERLY_CARE", "INFANT_CARE");

    /** 主键 */
    private Long id;

    /** 员工编号 */
    private String employeeNo;

    /** 扣除类型 */
    private String deductionType;

    /** 每月扣除金额 */
    private BigDecimal monthlyAmount;

    /** 状态：ENABLED / DISABLED */
    private String status;

    /** 备注 */
    private String remark;

    /**
     * 新建扣除配置，初始为启用。
     *
     * @param employeeNo    员工编号
     * @param deductionType 扣除类型
     * @param monthlyAmount 每月扣除金额
     * @param remark        备注
     * @return 扣除配置
     */
    public static SpecialDeduction create(String employeeNo, String deductionType, BigDecimal monthlyAmount,
                                         String remark) {
        SpecialDeduction deduction = new SpecialDeduction();
        deduction.setEmployeeNo(employeeNo);
        deduction.setDeductionType(deductionType);
        deduction.setMonthlyAmount(monthlyAmount);
        deduction.setStatus(HrStatus.DEDUCTION_ENABLED);
        deduction.setRemark(remark);
        deduction.validate();
        return deduction;
    }

    /**
     * 校验扣除配置。
     */
    public void validate() {
        employeeNo = requireText(employeeNo, "员工编号");
        deductionType = requireText(deductionType, "扣除类型");
        if (!TYPES.contains(deductionType)) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_PAYROLL_DEDUCTION_INVALID,
                    "扣除类型只能是 " + String.join(" / ", TYPES.stream().sorted().toList()));
        }
        if (monthlyAmount == null || monthlyAmount.signum() < 0) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_PAYROLL_DEDUCTION_INVALID, "月扣除金额不能为负");
        }
        monthlyAmount = monthlyAmount.setScale(AMOUNT_SCALE, RoundingMode.HALF_UP);
        if (!HrStatus.DEDUCTION_ENABLED.equals(status) && !HrStatus.DEDUCTION_DISABLED.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_PAYROLL_DEDUCTION_INVALID,
                    "扣除状态只能是 ENABLED 或 DISABLED");
        }
    }

    /**
     * 切换启停状态。
     *
     * @param targetStatus 目标状态
     */
    public void changeStatus(String targetStatus) {
        if (!HrStatus.DEDUCTION_ENABLED.equals(targetStatus)
                && !HrStatus.DEDUCTION_DISABLED.equals(targetStatus)) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_PAYROLL_DEDUCTION_INVALID,
                    "扣除状态只能是 ENABLED 或 DISABLED");
        }
        status = targetStatus;
    }

    /**
     * 判断扣除配置是否启用。
     *
     * @return 启用时为真
     */
    public boolean enabled() {
        return HrStatus.DEDUCTION_ENABLED.equals(status);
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
            throw ErpErrorCode.exception(ErpErrorCode.HR_PAYROLL_DEDUCTION_INVALID, field + "不能为空");
        }
        return value.trim();
    }
}
