package com.bluewhale.erp.hr.application.view;

import com.bluewhale.erp.hr.domain.model.SalaryAdjustment;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 绩效联动调薪建议视图。
 *
 * @author BlueWhale
 */
@Data
public class SalaryAdjustmentView {

    /** 主键 */
    private Long id;

    /** 员工编号 */
    private String employeeNo;

    /** 员工姓名 */
    private String employeeName;

    /** 绩效周期主键 */
    private Long cycleId;

    /** 绩效周期编号 */
    private String cycleNo;

    /** 调薪年度 */
    private int adjustYear;

    /** 绩效等级 */
    private String grade;

    /** 调薪前月基本工资 */
    private BigDecimal currentBaseSalary;

    /** 调薪比例 */
    private BigDecimal adjustRatio;

    /** 调薪金额 */
    private BigDecimal adjustAmount;

    /** 调薪后月基本工资 */
    private BigDecimal newBaseSalary;

    /** 状态 */
    private String status;

    /** 生效日期 */
    private LocalDate effectiveDate;

    /** 备注 */
    private String remark;

    /**
     * 由领域对象构建视图。
     *
     * @param adjustment 调薪建议
     * @return 视图
     */
    public static SalaryAdjustmentView of(SalaryAdjustment adjustment) {
        SalaryAdjustmentView view = new SalaryAdjustmentView();
        view.setId(adjustment.getId());
        view.setEmployeeNo(adjustment.getEmployeeNo());
        view.setEmployeeName(adjustment.getEmployeeName());
        view.setCycleId(adjustment.getCycleId());
        view.setCycleNo(adjustment.getCycleNo());
        view.setAdjustYear(adjustment.getAdjustYear());
        view.setGrade(adjustment.getGrade());
        view.setCurrentBaseSalary(adjustment.getCurrentBaseSalary());
        view.setAdjustRatio(adjustment.getAdjustRatio());
        view.setAdjustAmount(adjustment.getAdjustAmount());
        view.setNewBaseSalary(adjustment.getNewBaseSalary());
        view.setStatus(adjustment.getStatus());
        view.setEffectiveDate(adjustment.getEffectiveDate());
        view.setRemark(adjustment.getRemark());
        return view;
    }
}
