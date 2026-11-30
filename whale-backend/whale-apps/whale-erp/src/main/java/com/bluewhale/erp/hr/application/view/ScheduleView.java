package com.bluewhale.erp.hr.application.view;

import com.bluewhale.erp.hr.domain.model.Schedule;
import lombok.Data;

import java.time.LocalDate;

/**
 * 排班视图。
 *
 * @author BlueWhale
 */
@Data
public class ScheduleView {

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
     * 由领域对象构建视图。
     *
     * @param schedule 排班
     * @return 视图
     */
    public static ScheduleView of(Schedule schedule) {
        ScheduleView view = new ScheduleView();
        view.setId(schedule.getId());
        view.setEmployeeNo(schedule.getEmployeeNo());
        view.setWorkDate(schedule.getWorkDate());
        view.setShiftCode(schedule.getShiftCode());
        view.setRemark(schedule.getRemark());
        return view;
    }
}
