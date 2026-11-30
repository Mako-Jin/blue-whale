package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * {@link Shift} 单元测试。
 *
 * @author BlueWhale
 */
class ShiftTest {

    @Test
    @DisplayName("建档：初始为启用且字段完整")
    void shouldCreateShift() {
        Shift shift = shift();

        assertEquals("DAY", shift.getShiftCode());
        assertEquals("白班", shift.getName());
        assertEquals(HrStatus.SHIFT_ENABLED, shift.getStatus());
        assertTrue(shift.enabled());
        assertEquals(0, shift.getWorkHours().compareTo(new BigDecimal("8")));
    }

    @Test
    @DisplayName("建档：编码/名称为空、时间缺失或工时非正拒绝")
    void shouldRejectInvalidShift() {
        assertEquals(ErpErrorCode.HR_ATTENDANCE_INVALID, assertThrows(BizException.class,
                () -> Shift.create(" ", "白班", LocalTime.of(8, 0), LocalTime.of(17, 0),
                        new BigDecimal("8"), null)).getCode());
        assertEquals(ErpErrorCode.HR_ATTENDANCE_INVALID, assertThrows(BizException.class,
                () -> Shift.create("DAY", null, LocalTime.of(8, 0), LocalTime.of(17, 0),
                        new BigDecimal("8"), null)).getCode());
        assertEquals(ErpErrorCode.HR_ATTENDANCE_INVALID, assertThrows(BizException.class,
                () -> Shift.create("DAY", "白班", null, LocalTime.of(17, 0),
                        new BigDecimal("8"), null)).getCode());
        assertEquals(ErpErrorCode.HR_ATTENDANCE_INVALID, assertThrows(BizException.class,
                () -> Shift.create("DAY", "白班", LocalTime.of(8, 0), LocalTime.of(17, 0),
                        BigDecimal.ZERO, null)).getCode());
    }

    @Test
    @DisplayName("建档：开始时间不早于结束时间拒绝")
    void shouldRejectInvalidTimeRange() {
        assertEquals(ErpErrorCode.HR_ATTENDANCE_INVALID, assertThrows(BizException.class,
                () -> Shift.create("NIGHT", "夜班", LocalTime.of(20, 0), LocalTime.of(8, 0),
                        new BigDecimal("12"), null)).getCode());
    }

    @Test
    @DisplayName("启停：合法状态切换，非法状态拒绝")
    void shouldChangeStatus() {
        Shift shift = shift();

        shift.changeStatus(HrStatus.SHIFT_DISABLED);
        assertEquals(HrStatus.SHIFT_DISABLED, shift.getStatus());
        assertTrue(!shift.enabled());

        assertEquals(ErpErrorCode.HR_ATTENDANCE_INVALID, assertThrows(BizException.class,
                () -> shift.changeStatus("PAUSED")).getCode());
    }

    /**
     * 构造白班。
     *
     * @return 班次
     */
    private Shift shift() {
        return Shift.create("DAY", "白班", LocalTime.of(8, 0), LocalTime.of(17, 0),
                new BigDecimal("8"), "标准白班");
    }
}
