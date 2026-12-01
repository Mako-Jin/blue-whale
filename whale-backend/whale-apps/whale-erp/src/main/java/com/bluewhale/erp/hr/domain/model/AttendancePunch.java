package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * 考勤打卡明细。
 *
 * <p>不变量：员工编号非空；打卡时间非空且打卡日期与打卡时间一致；
 * 打卡类型仅允许 IN / OUT。</p>
 *
 * @author BlueWhale
 */
@Data
public class AttendancePunch {

    /** 主键 */
    private Long id;

    /** 员工编号 */
    private String employeeNo;

    /** 员工姓名快照 */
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
     * 构建打卡明细并校验。
     *
     * @param employeeNo   员工编号
     * @param employeeName 员工姓名
     * @param punchTime    打卡时间
     * @param punchType    打卡类型
     * @param source       来源
     * @param remark       备注
     * @return 打卡明细
     */
    public static AttendancePunch create(String employeeNo, String employeeName, LocalDateTime punchTime,
                                         String punchType, String source, String remark) {
        AttendancePunch punch = new AttendancePunch();
        punch.setEmployeeNo(employeeNo);
        punch.setEmployeeName(employeeName);
        punch.setPunchTime(punchTime);
        punch.setPunchDate(punchTime == null ? null : punchTime.toLocalDate());
        punch.setPunchType(punchType);
        punch.setSource(source);
        punch.setRemark(remark);
        punch.validate();
        return punch;
    }

    /**
     * 校验打卡数据。
     */
    public void validate() {
        if (employeeNo == null || employeeNo.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_INVALID, "打卡员工不能为空");
        }
        if (punchTime == null) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_INVALID, "打卡时间不能为空");
        }
        if (!HrStatus.PUNCH_IN.equals(punchType) && !HrStatus.PUNCH_OUT.equals(punchType)) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_INVALID, "打卡类型仅支持 IN/OUT");
        }
    }
}
