package com.bluewhale.erp.hr.application.service.impl;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.hr.application.command.ScheduleSaveCommand;
import com.bluewhale.erp.hr.application.command.ShiftCreateCommand;
import com.bluewhale.erp.hr.application.view.ScheduleView;
import com.bluewhale.erp.hr.application.view.ShiftView;
import com.bluewhale.erp.hr.domain.model.Employee;
import com.bluewhale.erp.hr.domain.model.HrStatus;
import com.bluewhale.erp.hr.domain.model.Schedule;
import com.bluewhale.erp.hr.domain.model.Shift;
import com.bluewhale.erp.hr.domain.repository.EmployeeRepository;
import com.bluewhale.erp.hr.domain.repository.ScheduleRepository;
import com.bluewhale.erp.hr.domain.repository.ShiftRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link ShiftAppServiceImpl} 与 {@link ScheduleAppServiceImpl} 单元测试。
 *
 * @author BlueWhale
 */
class ShiftScheduleAppServiceImplTest {

    private final ShiftRepository shiftRepository = mock(ShiftRepository.class);

    private final ScheduleRepository scheduleRepository = mock(ScheduleRepository.class);

    private final EmployeeRepository employeeRepository = mock(EmployeeRepository.class);

    private final ShiftAppServiceImpl shiftService = new ShiftAppServiceImpl(shiftRepository);

    private final ScheduleAppServiceImpl scheduleService = new ScheduleAppServiceImpl(scheduleRepository,
            shiftRepository, employeeRepository);

    @Test
    @DisplayName("班次建档写入")
    void shouldCreateShift() {
        when(shiftRepository.findByCode("DAY")).thenReturn(Optional.empty());

        ShiftView view = shiftService.create(shiftCommand());

        assertEquals("DAY", view.getShiftCode());
        assertEquals(HrStatus.SHIFT_ENABLED, view.getStatus());
        verify(shiftRepository).insert(any(Shift.class));
    }

    @Test
    @DisplayName("班次编码重复拒绝建档")
    void shouldRejectDuplicateShiftCode() {
        when(shiftRepository.findByCode("DAY")).thenReturn(Optional.of(enabledShift()));

        BizException exception = assertThrows(BizException.class,
                () -> shiftService.create(shiftCommand()));

        assertEquals(ErpErrorCode.SHIFT_CODE_CONFLICT, exception.getCode());
        verify(shiftRepository, never()).insert(any(Shift.class));
    }

    @Test
    @DisplayName("首次排班写入")
    void shouldInsertSchedule() {
        when(employeeRepository.findByEmployeeNo("E001")).thenReturn(Optional.of(employee()));
        when(shiftRepository.findByCode("DAY")).thenReturn(Optional.of(enabledShift()));
        when(scheduleRepository.find("E001", LocalDate.of(2026, 12, 1))).thenReturn(Optional.empty());

        ScheduleView view = scheduleService.save(scheduleCommand());

        assertEquals("E001", view.getEmployeeNo());
        assertEquals("DAY", view.getShiftCode());
        verify(scheduleRepository).insert(any(Schedule.class));
    }

    @Test
    @DisplayName("同员工同日期再次保存执行覆盖更新")
    void shouldUpdateExistingSchedule() {
        Schedule existing = new Schedule();
        existing.setId(7L);
        existing.setEmployeeNo("E001");
        existing.setWorkDate(LocalDate.of(2026, 12, 1));
        existing.setShiftCode("NIGHT");
        when(employeeRepository.findByEmployeeNo("E001")).thenReturn(Optional.of(employee()));
        when(shiftRepository.findByCode("DAY")).thenReturn(Optional.of(enabledShift()));
        when(scheduleRepository.find("E001", LocalDate.of(2026, 12, 1))).thenReturn(Optional.of(existing));

        ScheduleView view = scheduleService.save(scheduleCommand());

        assertEquals(7L, view.getId());
        assertEquals("DAY", view.getShiftCode());
        verify(scheduleRepository).update(any(Schedule.class));
        verify(scheduleRepository, never()).insert(any(Schedule.class));
    }

    @Test
    @DisplayName("停用班次拒绝排班")
    void shouldRejectDisabledShift() {
        Shift disabled = enabledShift();
        disabled.changeStatus(HrStatus.SHIFT_DISABLED);
        when(employeeRepository.findByEmployeeNo("E001")).thenReturn(Optional.of(employee()));
        when(shiftRepository.findByCode("DAY")).thenReturn(Optional.of(disabled));

        BizException exception = assertThrows(BizException.class,
                () -> scheduleService.save(scheduleCommand()));

        assertEquals(ErpErrorCode.HR_ATTENDANCE_INVALID, exception.getCode());
        verify(scheduleRepository, never()).insert(any(Schedule.class));
    }

    @Test
    @DisplayName("员工不存在拒绝排班")
    void shouldRejectMissingEmployee() {
        when(employeeRepository.findByEmployeeNo("E001")).thenReturn(Optional.empty());

        BizException exception = assertThrows(BizException.class,
                () -> scheduleService.save(scheduleCommand()));

        assertEquals(ErpErrorCode.EMPLOYEE_NOT_FOUND, exception.getCode());
    }

    /**
     * 构造班次建档命令。
     *
     * @return 命令
     */
    private ShiftCreateCommand shiftCommand() {
        ShiftCreateCommand command = new ShiftCreateCommand();
        command.setShiftCode("DAY");
        command.setName("白班");
        command.setStartTime(LocalTime.of(8, 0));
        command.setEndTime(LocalTime.of(17, 0));
        command.setWorkHours(new BigDecimal("8"));
        command.setRemark("标准白班");
        return command;
    }

    /**
     * 构造排班保存命令。
     *
     * @return 命令
     */
    private ScheduleSaveCommand scheduleCommand() {
        ScheduleSaveCommand command = new ScheduleSaveCommand();
        command.setEmployeeNo("E001");
        command.setWorkDate(LocalDate.of(2026, 12, 1));
        command.setShiftCode("DAY");
        command.setRemark("早班");
        return command;
    }

    /**
     * 构造启用班次。
     *
     * @return 班次
     */
    private Shift enabledShift() {
        return Shift.create("DAY", "白班", LocalTime.of(8, 0), LocalTime.of(17, 0),
                new BigDecimal("8"), null);
    }

    /**
     * 构造员工。
     *
     * @return 员工
     */
    private Employee employee() {
        Employee employee = new Employee();
        employee.setId(1L);
        employee.setEmployeeNo("E001");
        employee.setName("张三");
        employee.setStatus(HrStatus.EMPLOYEE_ACTIVE);
        return employee;
    }
}
