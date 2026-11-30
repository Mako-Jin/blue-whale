package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

import java.time.LocalDate;

/**
 * 考勤排班聚合。
 *
 * <p>不变量：员工编号、排班日期与班次编码非空；同一员工同一日期只保留一条排班。
 * 班次是否启用由应用层在保存时校验。</p>
 *
 * @author BlueWhale
 */
@Data
public class Schedule {

    /** 主键 */
    private Long id;

    /** 员工编号 */
    private String employeeNo;

    /** 排班日期 */
    private LocalDate workDate;

    /** 班次编码 */
    private String shiftCode;

    /** 备注 */
    private String remark;

    /**
     * 新建排班。
     *
     * @param employeeNo 员工编号
     * @param workDate   排班日期
     * @param shiftCode  班次编码
     * @param remark     备注
     * @return 排班
     */
    public static Schedule create(String employeeNo, LocalDate workDate, String shiftCode, String remark) {
        Schedule schedule = new Schedule();
        schedule.setEmployeeNo(employeeNo);
        schedule.setWorkDate(workDate);
        schedule.setShiftCode(shiftCode);
        schedule.setRemark(remark);
        schedule.validate();
        return schedule;
    }

    /**
     * 校验排班数据。
     */
    public void validate() {
        employeeNo = requireText(employeeNo, "排班员工");
        shiftCode = requireText(shiftCode, "排班班次");
        if (workDate == null) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_ATTENDANCE_INVALID, "排班日期不能为空");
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
            throw ErpErrorCode.exception(ErpErrorCode.HR_ATTENDANCE_INVALID, field + "不能为空");
        }
        return value.trim();
    }
}
