package com.bluewhale.erp.hr.application.service.impl;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.hr.application.command.ScheduleSaveCommand;
import com.bluewhale.erp.hr.application.service.ScheduleAppService;
import com.bluewhale.erp.hr.application.view.ScheduleView;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.Schedule;
import com.bluewhale.erp.hr.domain.model.Shift;
import com.bluewhale.erp.hr.domain.repository.EmployeeRepository;
import com.bluewhale.erp.hr.domain.repository.ScheduleRepository;
import com.bluewhale.erp.hr.domain.repository.ShiftRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * 考勤排班应用服务实现。
 *
 * <p>排班以员工编号与班次编码逻辑引用：保存时校验员工存在、班次存在且启用；
 * 同一员工同一日期只保留一条排班，重复保存执行覆盖。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class ScheduleAppServiceImpl implements ScheduleAppService {

    private final ScheduleRepository scheduleRepository;

    private final ShiftRepository shiftRepository;

    private final EmployeeRepository employeeRepository;

    @Override
    public PageResult<ScheduleView> page(HrQuery query) {
        List<ScheduleView> records = scheduleRepository.page(query).stream()
                .map(ScheduleView::of).toList();
        return PageResult.of(records, scheduleRepository.count(query), query.getCurrent(), query.getSize());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public ScheduleView save(ScheduleSaveCommand command) {
        String employeeNo = command.getEmployeeNo().trim();
        String shiftCode = command.getShiftCode().trim();
        employeeRepository.findByEmployeeNo(employeeNo)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.EMPLOYEE_NOT_FOUND,
                        "员工 " + employeeNo + " 不存在"));
        Shift shift = shiftRepository.findByCode(shiftCode)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.SHIFT_NOT_FOUND,
                        "班次 " + shiftCode + " 不存在"));
        if (!shift.enabled()) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_ATTENDANCE_INVALID,
                    "班次 " + shiftCode + " 已停用，不能排班");
        }
        Schedule schedule = scheduleRepository.find(employeeNo, command.getWorkDate())
                .orElseGet(() -> Schedule.create(employeeNo, command.getWorkDate(), shiftCode,
                        command.getRemark()));
        schedule.setShiftCode(shiftCode);
        schedule.setRemark(command.getRemark());
        schedule.validate();
        if (schedule.getId() == null) {
            scheduleRepository.insert(schedule);
        } else {
            scheduleRepository.update(schedule);
        }
        return ScheduleView.of(schedule);
    }
}
