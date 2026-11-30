package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalTime;

/**
 * 考勤班次聚合。
 *
 * <p>不变量：班次编码与名称非空；上下班时间非空且开始早于结束；
 * 标准工时大于 0；状态只能是启用或停用。只有启用班次可被排班。</p>
 *
 * @author BlueWhale
 */
@Data
public class Shift {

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

    /** 标准工时（小时） */
    private BigDecimal workHours;

    /** 状态：ENABLED / DISABLED */
    private String status;

    /** 备注 */
    private String remark;

    /**
     * 新建班次，初始为启用。
     *
     * @param shiftCode 班次编码
     * @param name      班次名称
     * @param startTime 上班时间
     * @param endTime   下班时间
     * @param workHours 标准工时
     * @param remark    备注
     * @return 班次
     */
    public static Shift create(String shiftCode, String name, LocalTime startTime, LocalTime endTime,
                               BigDecimal workHours, String remark) {
        Shift shift = new Shift();
        shift.setShiftCode(shiftCode);
        shift.setName(name);
        shift.setStartTime(startTime);
        shift.setEndTime(endTime);
        shift.setWorkHours(workHours);
        shift.setStatus(HrStatus.SHIFT_ENABLED);
        shift.setRemark(remark);
        shift.validate();
        return shift;
    }

    /**
     * 校验班次数据。
     */
    public void validate() {
        shiftCode = requireText(shiftCode, "班次编码");
        name = requireText(name, "班次名称");
        if (startTime == null || endTime == null) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_ATTENDANCE_INVALID, "班次上下班时间不能为空");
        }
        if (!startTime.isBefore(endTime)) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_ATTENDANCE_INVALID, "班次上班时间必须早于下班时间");
        }
        if (workHours == null || workHours.signum() <= 0) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_ATTENDANCE_INVALID, "班次工时必须大于 0");
        }
        if (!HrStatus.SHIFT_ENABLED.equals(status) && !HrStatus.SHIFT_DISABLED.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_ATTENDANCE_INVALID, "班次状态只能是 ENABLED 或 DISABLED");
        }
    }

    /**
     * 切换启停状态。
     *
     * @param targetStatus 目标状态
     */
    public void changeStatus(String targetStatus) {
        if (!HrStatus.SHIFT_ENABLED.equals(targetStatus) && !HrStatus.SHIFT_DISABLED.equals(targetStatus)) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_ATTENDANCE_INVALID, "班次状态只能是 ENABLED 或 DISABLED");
        }
        status = targetStatus;
    }

    /**
     * 判断班次是否启用。
     *
     * @return 启用时为真
     */
    public boolean enabled() {
        return HrStatus.SHIFT_ENABLED.equals(status);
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
