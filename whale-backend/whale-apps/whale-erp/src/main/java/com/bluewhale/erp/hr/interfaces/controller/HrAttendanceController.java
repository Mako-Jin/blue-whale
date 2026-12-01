package com.bluewhale.erp.hr.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.common.audit.annotation.AuditLog;
import com.bluewhale.common.audit.enums.OperateType;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.core.result.Result;
import com.bluewhale.erp.hr.application.command.AttendancePunchSaveCommand;
import com.bluewhale.erp.hr.application.command.AttendanceSaveCommand;
import com.bluewhale.erp.hr.application.command.ScheduleSaveCommand;
import com.bluewhale.erp.hr.application.command.ShiftCreateCommand;
import com.bluewhale.erp.hr.application.command.ShiftStatusCommand;
import com.bluewhale.erp.hr.application.service.AttendanceAppService;
import com.bluewhale.erp.hr.application.service.ScheduleAppService;
import com.bluewhale.erp.hr.application.service.ShiftAppService;
import com.bluewhale.erp.hr.application.view.AttendancePunchView;
import com.bluewhale.erp.hr.application.view.AttendanceView;
import com.bluewhale.erp.hr.application.view.ScheduleView;
import com.bluewhale.erp.hr.application.view.ShiftView;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.interfaces.support.PageParams;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * 考勤接口：考勤汇总、班次与排班。
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/erp/v{version}/hr/attendance", version = "1")
@RequiredArgsConstructor
public class HrAttendanceController {

    private final AttendanceAppService attendanceAppService;

    private final ShiftAppService shiftAppService;

    private final ScheduleAppService scheduleAppService;

    /**
     * 考勤汇总分页。
     *
     * @param query 查询条件
     * @param current 后端风格页码
     * @param pageNum 前端风格页码
     * @param size 后端风格条数
     * @param pageSize 前端风格条数
     * @return 考勤分页
     */
    @GetMapping("/page")
    @RequirePermission("sys:erp:hr:attendance:list")
    public Result<PageResult<AttendanceView>> page(
            @ModelAttribute HrQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(attendanceAppService.page(query));
    }

    /**
     * 保存考勤（按员工 + 期间 upsert）。
     *
     * @param command 保存命令
     * @return 考勤视图
     */
    @PostMapping
    @RequirePermission("sys:erp:hr:attendance:save")
    @AuditLog(operation = "登记考勤汇总", targetType = "erp_hr_attendance_summary", type = OperateType.UPDATE)
    public Result<AttendanceView> save(@Valid @RequestBody AttendanceSaveCommand command) {
        return Result.ok(attendanceAppService.save(command));
    }

    /**
     * 打卡明细分页。
     *
     * @param query 查询条件
     * @param current 后端风格页码
     * @param pageNum 前端风格页码
     * @param size 后端风格条数
     * @param pageSize 前端风格条数
     * @return 打卡明细分页
     */
    @GetMapping("/punch/page")
    @RequirePermission("sys:erp:hr:attendance:list")
    public Result<PageResult<AttendancePunchView>> punchPage(
            @ModelAttribute HrQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(attendanceAppService.punchPage(query));
    }

    /**
     * 登记打卡明细。
     *
     * @param command 登记命令
     * @return 打卡明细
     */
    @PostMapping("/punch")
    @RequirePermission("sys:erp:hr:attendance:save")
    @AuditLog(operation = "考勤打卡登记", targetType = "erp_hr_attendance_punch", type = OperateType.CREATE)
    public Result<AttendancePunchView> savePunch(@Valid @RequestBody AttendancePunchSaveCommand command) {
        return Result.ok(attendanceAppService.savePunch(command));
    }

    /**
     * 班次分页。
     *
     * @param query 查询条件
     * @param current 后端风格页码
     * @param pageNum 前端风格页码
     * @param size 后端风格条数
     * @param pageSize 前端风格条数
     * @return 班次分页
     */
    @GetMapping("/shift/page")
    @RequirePermission("sys:erp:hr:shift:list")
    public Result<PageResult<ShiftView>> pageShifts(
            @ModelAttribute HrQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(shiftAppService.page(query));
    }

    /**
     * 班次建档。
     *
     * @param command 建档命令
     * @return 班次视图
     */
    @PostMapping("/shift")
    @RequirePermission("sys:erp:hr:shift:edit")
    @AuditLog(operation = "考勤班次建档", targetType = "erp_hr_shift", type = OperateType.CREATE)
    public Result<ShiftView> createShift(@Valid @RequestBody ShiftCreateCommand command) {
        return Result.ok(shiftAppService.create(command));
    }

    /**
     * 切换班次启停状态。
     *
     * @param id      班次主键
     * @param command 状态命令
     * @return 班次视图
     */
    @PostMapping("/shift/{id}/status")
    @RequirePermission("sys:erp:hr:shift:edit")
    @AuditLog(operation = "考勤班次启停", targetType = "erp_hr_shift", type = OperateType.UPDATE)
    public Result<ShiftView> changeShiftStatus(@PathVariable("id") Long id,
                                               @Valid @RequestBody ShiftStatusCommand command) {
        return Result.ok(shiftAppService.changeStatus(id, command));
    }

    /**
     * 排班分页。
     *
     * @param query 查询条件
     * @param current 后端风格页码
     * @param pageNum 前端风格页码
     * @param size 后端风格条数
     * @param pageSize 前端风格条数
     * @return 排班分页
     */
    @GetMapping("/schedule/page")
    @RequirePermission("sys:erp:hr:shift:list")
    public Result<PageResult<ScheduleView>> pageSchedules(
            @ModelAttribute HrQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(scheduleAppService.page(query));
    }

    /**
     * 保存排班（按员工 + 日期 upsert）。
     *
     * @param command 保存命令
     * @return 排班视图
     */
    @PostMapping("/schedule")
    @RequirePermission("sys:erp:hr:shift:edit")
    @AuditLog(operation = "考勤排班登记", targetType = "erp_hr_schedule", type = OperateType.UPDATE)
    public Result<ScheduleView> saveSchedule(@Valid @RequestBody ScheduleSaveCommand command) {
        return Result.ok(scheduleAppService.save(command));
    }
}
