package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * {@link Schedule} 单元测试。
 *
 * @author BlueWhale
 */
class ScheduleTest {

    @Test
    @DisplayName("建档：员工、日期与班次完整")
    void shouldCreateSchedule() {
        Schedule schedule = Schedule.create("E001", LocalDate.of(2026, 12, 1), "DAY", "早班");

        assertEquals("E001", schedule.getEmployeeNo());
        assertEquals(LocalDate.of(2026, 12, 1), schedule.getWorkDate());
        assertEquals("DAY", schedule.getShiftCode());
        assertEquals("早班", schedule.getRemark());
    }

    @Test
    @DisplayName("建档：员工、日期或班次为空拒绝")
    void shouldRejectInvalidSchedule() {
        assertEquals(ErpErrorCode.HR_ATTENDANCE_INVALID, assertThrows(BizException.class,
                () -> Schedule.create(" ", LocalDate.of(2026, 12, 1), "DAY", null)).getCode());
        assertEquals(ErpErrorCode.HR_ATTENDANCE_INVALID, assertThrows(BizException.class,
                () -> Schedule.create("E001", null, "DAY", null)).getCode());
        assertEquals(ErpErrorCode.HR_ATTENDANCE_INVALID, assertThrows(BizException.class,
                () -> Schedule.create("E001", LocalDate.of(2026, 12, 1), null, null)).getCode());
    }
}
