package com.bluewhale.erp.hr.application.view;

import com.bluewhale.erp.hr.domain.model.AttendancePunch;
import lombok.Data;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * 考勤打卡明细视图。
 *
 * @author BlueWhale
 */
@Data
public class AttendancePunchView {

    /** 主键 */
    private Long id;

    /** 员工编号 */
    private String employeeNo;

    /** 员工姓名 */
    private String employeeName;

    /** 打卡日期 */
    private LocalDate punchDate;

    /** 打卡时间 */
    private LocalDateTime punchTime;

    /** 打卡类型：IN / OUT */
    private String punchType;

    /** 来源：MANUAL / IMPORT */
    private String source;

    /** 备注 */
    private String remark;

    /**
     * 由领域对象构建视图。
     *
     * @param punch 打卡明细
     * @return 视图
     */
    public static AttendancePunchView of(AttendancePunch punch) {
        AttendancePunchView view = new AttendancePunchView();
        view.setId(punch.getId());
        view.setEmployeeNo(punch.getEmployeeNo());
        view.setEmployeeName(punch.getEmployeeName());
        view.setPunchDate(punch.getPunchDate());
        view.setPunchTime(punch.getPunchTime());
        view.setPunchType(punch.getPunchType());
        view.setSource(punch.getSource());
        view.setRemark(punch.getRemark());
        return view;
    }
}
