package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * {@link AttendancePunch} 单元测试。
 *
 * @author BlueWhale
 */
class AttendancePunchTest {

    @Test
    @DisplayName("创建打卡时按打卡时间推导打卡日期")
    void shouldDerivePunchDate() {
        AttendancePunch punch = AttendancePunch.create("E001", "张三",
                LocalDateTime.of(2026, 12, 1, 9, 30), HrStatus.PUNCH_IN,
                HrStatus.PUNCH_SOURCE_MANUAL, "手动登记");

        assertEquals(LocalDate.of(2026, 12, 1), punch.getPunchDate());
        assertEquals(HrStatus.PUNCH_IN, punch.getPunchType());
        assertEquals("手动登记", punch.getRemark());
    }

    @Test
    @DisplayName("非法打卡类型拒绝")
    void shouldRejectIllegalPunchType() {
        BizException exception = assertThrows(BizException.class,
                () -> AttendancePunch.create("E001", "张三",
                        LocalDateTime.of(2026, 12, 1, 9, 30), "MIDDLE",
                        HrStatus.PUNCH_SOURCE_MANUAL, null));

        assertEquals(ErpErrorCode.HR_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("打卡时间非空")
    void shouldRejectNullPunchTime() {
        assertEquals(ErpErrorCode.HR_INVALID, assertThrows(BizException.class,
                () -> AttendancePunch.create("E001", "张三", null, HrStatus.PUNCH_OUT,
                        HrStatus.PUNCH_SOURCE_MANUAL, null)).getCode());
    }

    @Test
    @DisplayName("员工编号非空")
    void shouldRejectBlankEmployee() {
        assertEquals(ErpErrorCode.HR_INVALID, assertThrows(BizException.class,
                () -> AttendancePunch.create(" ", "张三",
                        LocalDateTime.of(2026, 12, 1, 18, 0), HrStatus.PUNCH_OUT,
                        HrStatus.PUNCH_SOURCE_MANUAL, null)).getCode());
    }
}
