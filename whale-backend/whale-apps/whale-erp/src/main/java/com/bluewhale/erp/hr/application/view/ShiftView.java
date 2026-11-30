package com.bluewhale.erp.hr.application.view;

import com.bluewhale.erp.hr.domain.model.Shift;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalTime;

/**
 * 班次视图。
 *
 * @author BlueWhale
 */
@Data
public class ShiftView {

    /** 主键 */
    private Long id;

    /** 班次编码 */
    private String shiftCode;

    /** 班次名称 */
    private String name;

    /** 上班时间 */
    private LocalTime startTime;

    /** 下班时间 */
    private LocalTime endTime;

    /** 标准工时 */
    private BigDecimal workHours;

    /** 状态 */
    private String status;

    /** 备注 */
    private String remark;

    /**
     * 由领域对象构建视图。
     *
     * @param shift 班次
     * @return 视图
     */
    public static ShiftView of(Shift shift) {
        ShiftView view = new ShiftView();
        view.setId(shift.getId());
        view.setShiftCode(shift.getShiftCode());
        view.setName(shift.getName());
        view.setStartTime(shift.getStartTime());
        view.setEndTime(shift.getEndTime());
        view.setWorkHours(shift.getWorkHours());
        view.setStatus(shift.getStatus());
        view.setRemark(shift.getRemark());
        return view;
    }
}
