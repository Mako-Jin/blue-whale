package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;

/**
 * 绩效联动调薪建议聚合。
 *
 * <p>不变量：员工编号/姓名、绩效周期、调薪年度与生效日期必填，年度在 2000–2100 之间，
 * 调薪前基本工资与调薪比例非空且基本工资非负；调薪金额 = 调薪前基本工资 × 调薪比例
 * （比例正为涨薪、负为降薪，金额保留 2 位），调薪后基本工资不得为负；
 * 同一员工同一调薪年度只允许一条（由仓储唯一键与应用层校验保证）；
 * 状态 DRAFT → EFFECTIVE（回写员工基本工资）或 DRAFT → CANCELLED。</p>
 *
 * @author BlueWhale
 */
@Data
public class SalaryAdjustment {

    /** 金额精度 */
    private static final int MONEY_SCALE = 2;

    /** 调薪年度下限 */
    private static final int MIN_YEAR = 2000;

    /** 调薪年度上限 */
    private static final int MAX_YEAR = 2100;

    /** 主键 */
    private Long id;

    /** 员工编号 */
    private String employeeNo;

    /** 员工姓名快照 */
    private String employeeName;

    /** 绩效周期主键 */
    private Long cycleId;

    /** 绩效周期编号快照 */
    private String cycleNo;

    /** 调薪年度 */
    private int adjustYear;

    /** 绩效等级快照 */
    private String grade;

    /** 调薪前月基本工资 */
    private BigDecimal currentBaseSalary;

    /** 调薪比例（正为涨薪，可为负） */
    private BigDecimal adjustRatio;

    /** 调薪金额 */
    private BigDecimal adjustAmount;

    /** 调薪后月基本工资 */
    private BigDecimal newBaseSalary;

    /** 状态：DRAFT / EFFECTIVE / CANCELLED */
    private String status;

    /** 生效日期 */
    private LocalDate effectiveDate;

    /** 备注 */
    private String remark;

    /**
     * 按绩效等级比例新建调薪建议并计算调薪金额与调薪后基本工资。
     *
     * @param employeeNo        员工编号
     * @param employeeName      员工姓名
     * @param cycleId           绩效周期主键
     * @param cycleNo           绩效周期编号
     * @param adjustYear        调薪年度
     * @param grade             绩效等级
     * @param currentBaseSalary 调薪前月基本工资
     * @param adjustRatio       调薪比例
     * @param effectiveDate     生效日期
     * @param remark            备注
     * @return 调薪建议
     */
    public static SalaryAdjustment create(String employeeNo, String employeeName,
                                          Long cycleId, String cycleNo, int adjustYear, String grade,
                                          BigDecimal currentBaseSalary, BigDecimal adjustRatio,
                                          LocalDate effectiveDate, String remark) {
        SalaryAdjustment adjustment = new SalaryAdjustment();
        adjustment.setEmployeeNo(employeeNo);
        adjustment.setEmployeeName(employeeName);
        adjustment.setCycleId(cycleId);
        adjustment.setCycleNo(cycleNo);
        adjustment.setAdjustYear(adjustYear);
        adjustment.setGrade(grade);
        adjustment.setCurrentBaseSalary(currentBaseSalary);
        adjustment.setAdjustRatio(adjustRatio);
        adjustment.setEffectiveDate(effectiveDate);
        adjustment.setRemark(remark);
        adjustment.setStatus(HrStatus.ADJUST_DRAFT);
        BigDecimal current = currentBaseSalary == null
                ? BigDecimal.ZERO : currentBaseSalary.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        BigDecimal amount = adjustRatio == null
                ? BigDecimal.ZERO
                : current.multiply(adjustRatio).setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        adjustment.setCurrentBaseSalary(current);
        adjustment.setAdjustAmount(amount);
        adjustment.setNewBaseSalary(current.add(amount).setScale(MONEY_SCALE, RoundingMode.HALF_UP));
        adjustment.validate();
        return adjustment;
    }

    /**
     * 校验调薪建议数据。
     */
    public void validate() {
        employeeNo = requireText(employeeNo, "员工编号");
        employeeName = requireText(employeeName, "员工姓名");
        if (cycleId == null) {
            throw ErpErrorCode.exception(ErpErrorCode.SALARY_ADJUST_INVALID, "绩效周期不能为空");
        }
        cycleNo = requireText(cycleNo, "绩效周期编号");
        if (adjustYear < MIN_YEAR || adjustYear > MAX_YEAR) {
            throw ErpErrorCode.exception(ErpErrorCode.SALARY_ADJUST_INVALID, "调薪年度应在 2000–2100 之间");
        }
        if (currentBaseSalary == null || currentBaseSalary.signum() < 0) {
            throw ErpErrorCode.exception(ErpErrorCode.SALARY_ADJUST_INVALID, "调薪前基本工资不能为负");
        }
        if (adjustRatio == null) {
            throw ErpErrorCode.exception(ErpErrorCode.SALARY_ADJUST_INVALID, "调薪比例不能为空");
        }
        if (effectiveDate == null) {
            throw ErpErrorCode.exception(ErpErrorCode.SALARY_ADJUST_INVALID, "生效日期不能为空");
        }
        if (newBaseSalary == null || newBaseSalary.signum() < 0) {
            throw ErpErrorCode.exception(ErpErrorCode.SALARY_ADJUST_INVALID, "调薪后基本工资不能为负");
        }
    }

    /**
     * 生效调薪建议（仅草稿可生效）。
     */
    public void effective() {
        if (!HrStatus.ADJUST_DRAFT.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_STATE_CONFLICT, "只有草稿状态的调薪建议可以生效");
        }
        status = HrStatus.ADJUST_EFFECTIVE;
    }

    /**
     * 取消调薪建议（已生效不可取消）。
     */
    public void cancel() {
        if (!HrStatus.ADJUST_DRAFT.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_STATE_CONFLICT, "只有草稿状态的调薪建议可以取消");
        }
        status = HrStatus.ADJUST_CANCELLED;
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
            throw ErpErrorCode.exception(ErpErrorCode.SALARY_ADJUST_INVALID, field + "不能为空");
        }
        return value.trim();
    }
}
