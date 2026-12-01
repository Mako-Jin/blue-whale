package com.bluewhale.erp.qc.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.common.audit.annotation.AuditLog;
import com.bluewhale.common.audit.enums.OperateType;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.core.result.Result;
import com.bluewhale.erp.interfaces.support.PageParams;
import com.bluewhale.erp.qc.application.command.EquipmentCheckSaveCommand;
import com.bluewhale.erp.qc.application.command.EquipmentDepreciateCommand;
import com.bluewhale.erp.qc.application.command.EquipmentSaveCommand;
import com.bluewhale.erp.qc.application.command.MaintenanceCompleteCommand;
import com.bluewhale.erp.qc.application.command.MaintenanceOrderAssignCommand;
import com.bluewhale.erp.qc.application.command.MaintenanceOrderCreateCommand;
import com.bluewhale.erp.qc.application.command.MaintenancePlanSaveCommand;
import com.bluewhale.erp.qc.application.command.OeeCollectCommand;
import com.bluewhale.erp.qc.application.command.OeeRecordCommand;
import com.bluewhale.erp.qc.application.command.SparePartSaveCommand;
import com.bluewhale.erp.qc.application.service.EquipmentAppService;
import com.bluewhale.erp.qc.application.view.EquipmentCheckView;
import com.bluewhale.erp.qc.application.view.EquipmentView;
import com.bluewhale.erp.qc.application.view.MaintenanceOrderView;
import com.bluewhale.erp.qc.application.view.MaintenancePlanView;
import com.bluewhale.erp.qc.application.view.OeeCollectBatchView;
import com.bluewhale.erp.qc.application.view.OeeLineSummaryView;
import com.bluewhale.erp.qc.application.view.OeeRecordView;
import com.bluewhale.erp.qc.application.view.OeeShiftSummaryView;
import com.bluewhale.erp.qc.application.view.OeeTrendView;
import com.bluewhale.erp.qc.application.view.SparePartView;
import com.bluewhale.erp.qc.domain.model.QcQuery;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

/**
 * 设备与保养接口：设备档案、保养计划/工单与 OEE 记录。
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/erp/v{version}/qc", version = "1")
@RequiredArgsConstructor
public class QcEquipmentController {

    private final EquipmentAppService equipmentAppService;

    /**
     * 设备分页。
     *
     * @param query 查询条件
     * @param current 后端风格页码
     * @param pageNum 前端风格页码
     * @param size 后端风格条数
     * @param pageSize 前端风格条数
     * @return 设备分页
     */
    @GetMapping("/equipment/page")
    @RequirePermission("sys:erp:qc:equipment:list")
    public Result<PageResult<EquipmentView>> pageEquipment(
            @ModelAttribute QcQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(equipmentAppService.pageEquipment(query));
    }

    /**
     * 新增设备档案。
     *
     * @param command 保存命令
     * @return 设备
     */
    @PostMapping("/equipment")
    @RequirePermission("sys:erp:qc:equipment:add")
    @AuditLog(operation = "新增设备档案", targetType = "erp_qc_equipment", type = OperateType.CREATE)
    public Result<EquipmentView> createEquipment(@Valid @RequestBody EquipmentSaveCommand command) {
        return Result.ok(equipmentAppService.createEquipment(command));
    }

    /**
     * 编辑设备档案。
     *
     * @param equipmentNo 设备编码
     * @param command 保存命令
     * @return 设备
     */
    @PutMapping("/equipment/{equipmentNo}")
    @RequirePermission("sys:erp:qc:equipment:update")
    @AuditLog(operation = "编辑设备档案", targetType = "erp_qc_equipment", type = OperateType.UPDATE)
    public Result<EquipmentView> updateEquipment(@PathVariable String equipmentNo,
                                                 @Valid @RequestBody EquipmentSaveCommand command) {
        return Result.ok(equipmentAppService.updateEquipment(equipmentNo, command));
    }

    /**
     * 设备资产计提折旧（直线法，同一期间只允许一次）。
     *
     * @param equipmentNo 设备编码
     * @param command 折旧命令
     * @return 设备
     */
    @PostMapping("/equipment/{equipmentNo}/depreciate")
    @RequirePermission("sys:erp:qc:equipment:update")
    @AuditLog(operation = "设备资产计提折旧", targetType = "erp_qc_equipment", type = OperateType.UPDATE)
    public Result<EquipmentView> depreciateEquipment(@PathVariable String equipmentNo,
                                                     @Valid @RequestBody EquipmentDepreciateCommand command) {
        return Result.ok(equipmentAppService.depreciateEquipment(equipmentNo, command.getPeriodCode()));
    }

    /**
     * 设备备件分页。
     *
     * @param query 查询条件
     * @param current 后端风格页码
     * @param pageNum 前端风格页码
     * @param size 后端风格条数
     * @param pageSize 前端风格条数
     * @return 备件分页
     */
    @GetMapping("/spare-part/page")
    @RequirePermission("sys:erp:qc:equipment:list")
    public Result<PageResult<SparePartView>> pageSpareParts(
            @ModelAttribute QcQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(equipmentAppService.pageSpareParts(query));
    }

    /**
     * 新增设备备件。
     *
     * @param command 保存命令
     * @return 备件
     */
    @PostMapping("/spare-part")
    @RequirePermission("sys:erp:qc:equipment:add")
    @AuditLog(operation = "新增设备备件", targetType = "erp_qc_spare_part", type = OperateType.CREATE)
    public Result<SparePartView> createSparePart(@Valid @RequestBody SparePartSaveCommand command) {
        return Result.ok(equipmentAppService.createSparePart(command));
    }

    /**
     * 编辑设备备件。
     *
     * @param spareNo 备件编号
     * @param command 保存命令
     * @return 备件
     */
    @PutMapping("/spare-part/{spareNo}")
    @RequirePermission("sys:erp:qc:equipment:update")
    @AuditLog(operation = "编辑设备备件", targetType = "erp_qc_spare_part", type = OperateType.UPDATE)
    public Result<SparePartView> updateSparePart(@PathVariable String spareNo,
                                                 @Valid @RequestBody SparePartSaveCommand command) {
        return Result.ok(equipmentAppService.updateSparePart(spareNo, command));
    }

    /**
     * 设备点检分页。
     *
     * @param query 查询条件
     * @param current 后端风格页码
     * @param pageNum 前端风格页码
     * @param size 后端风格条数
     * @param pageSize 前端风格条数
     * @return 点检记录分页
     */
    @GetMapping("/equipment/check/page")
    @RequirePermission("sys:erp:qc:equipment:list")
    public Result<PageResult<EquipmentCheckView>> pageChecks(
            @ModelAttribute QcQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(equipmentAppService.pageChecks(query));
    }

    /**
     * 保存设备点检记录（同设备同日期覆盖同一记录）。
     *
     * @param command 保存命令
     * @return 点检记录
     */
    @PostMapping("/equipment/check")
    @RequirePermission("sys:erp:qc:equipment:add")
    @AuditLog(operation = "保存设备点检记录", targetType = "erp_qc_equipment_check", type = OperateType.CREATE)
    public Result<EquipmentCheckView> saveCheck(@Valid @RequestBody EquipmentCheckSaveCommand command) {
        return Result.ok(equipmentAppService.saveCheck(command));
    }

    /**
     * 保养计划分页。
     *
     * @param query 查询条件
     * @param current 后端风格页码
     * @param pageNum 前端风格页码
     * @param size 后端风格条数
     * @param pageSize 前端风格条数
     * @return 保养计划分页
     */
    @GetMapping("/maintenance/plan/page")
    @RequirePermission("sys:erp:qc:maintenance:list")
    public Result<PageResult<MaintenancePlanView>> pagePlans(
            @ModelAttribute QcQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(equipmentAppService.pagePlans(query));
    }

    /**
     * 新增保养计划。
     *
     * @param command 保存命令
     * @return 保养计划
     */
    @PostMapping("/maintenance/plan")
    @RequirePermission("sys:erp:qc:maintenance:save")
    @AuditLog(operation = "新增保养计划", targetType = "erp_qc_maintenance_plan", type = OperateType.CREATE)
    public Result<MaintenancePlanView> createPlan(@Valid @RequestBody MaintenancePlanSaveCommand command) {
        return Result.ok(equipmentAppService.createPlan(command));
    }

    /**
     * 编辑保养计划。
     *
     * @param id 主键
     * @param command 保存命令
     * @return 保养计划
     */
    @PutMapping("/maintenance/plan/{id}")
    @RequirePermission("sys:erp:qc:maintenance:save")
    @AuditLog(operation = "编辑保养计划", targetType = "erp_qc_maintenance_plan", type = OperateType.UPDATE)
    public Result<MaintenancePlanView> updatePlan(@PathVariable Long id,
                                                  @Valid @RequestBody MaintenancePlanSaveCommand command) {
        return Result.ok(equipmentAppService.updatePlan(id, command));
    }

    /**
     * 保养工单分页。
     *
     * @param query 查询条件
     * @param current 后端风格页码
     * @param pageNum 前端风格页码
     * @param size 后端风格条数
     * @param pageSize 前端风格条数
     * @return 保养工单分页
     */
    @GetMapping("/maintenance/order/page")
    @RequirePermission("sys:erp:qc:maintenance:list")
    public Result<PageResult<MaintenanceOrderView>> pageOrders(
            @ModelAttribute QcQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(equipmentAppService.pageOrders(query));
    }

    /**
     * 新增保养工单。
     *
     * @param command 创建命令
     * @return 保养工单
     */
    @PostMapping("/maintenance/order")
    @RequirePermission("sys:erp:qc:maintenance:save")
    @AuditLog(operation = "新增保养工单", targetType = "erp_qc_maintenance_order", type = OperateType.CREATE)
    public Result<MaintenanceOrderView> createOrder(@Valid @RequestBody MaintenanceOrderCreateCommand command) {
        return Result.ok(equipmentAppService.createOrder(command));
    }

    /**
     * 完成保养工单。
     *
     * @param id 主键
     * @param command 完成命令
     * @return 保养工单
     */
    @PostMapping("/maintenance/order/{id}/complete")
    @RequirePermission("sys:erp:qc:maintenance:complete")
    @AuditLog(operation = "完成保养工单", targetType = "erp_qc_maintenance_order", type = OperateType.UPDATE)
    public Result<MaintenanceOrderView> completeOrder(@PathVariable Long id,
                                                      @Valid @RequestBody MaintenanceCompleteCommand command) {
        return Result.ok(equipmentAppService.completeOrder(id, command));
    }

    /**
     * 保养工单派工。
     *
     * @param id 主键
     * @param command 派工命令
     * @return 保养工单
     */
    @PostMapping("/maintenance/order/{id}/assign")
    @RequirePermission("sys:erp:qc:maintenance:save")
    @AuditLog(operation = "保养工单派工", targetType = "erp_qc_maintenance_order", type = OperateType.UPDATE)
    public Result<MaintenanceOrderView> assignOrder(@PathVariable Long id,
                                                    @Valid @RequestBody MaintenanceOrderAssignCommand command) {
        return Result.ok(equipmentAppService.assignOrder(id, command));
    }

    /**
     * OEE 记录分页。
     *
     * @param query 查询条件
     * @param current 后端风格页码
     * @param pageNum 前端风格页码
     * @param size 后端风格条数
     * @param pageSize 前端风格条数
     * @return OEE 分页
     */
    @GetMapping("/oee/page")
    @RequirePermission("sys:erp:qc:oee:list")
    public Result<PageResult<OeeRecordView>> pageOee(
            @ModelAttribute QcQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(equipmentAppService.pageOee(query));
    }

    /**
     * 记录/回传 OEE 数据（同设备同日期幂等覆盖）。
     *
     * @param command OEE 命令
     * @return OEE 记录
     */
    @PostMapping("/oee/record")
    @RequirePermission("sys:erp:qc:oee:record")
    @AuditLog(operation = "回传设备 OEE 数据", targetType = "erp_qc_oee_record", type = OperateType.CREATE)
    public Result<OeeRecordView> recordOee(@Valid @RequestBody OeeRecordCommand command) {
        return Result.ok(equipmentAppService.recordOee(command));
    }

    /**
     * 批量采集 OEE 数据（MES / SCADA 推送，按批次号幂等）。
     *
     * @param command 采集命令
     * @return 采集批次
     */
    @PostMapping("/oee/collect")
    @RequirePermission("sys:erp:qc:oee:record")
    @AuditLog(operation = "OEE 批量采集", targetType = "erp_qc_oee_collect_batch", type = OperateType.CREATE)
    public Result<OeeCollectBatchView> collectOee(@Valid @RequestBody OeeCollectCommand command) {
        return Result.ok(equipmentAppService.collectOee(command));
    }

    /**
     * 分页查询 OEE 采集批次。
     *
     * @param query 查询条件
     * @param current 后端风格页码
     * @param pageNum 前端风格页码
     * @param size 后端风格条数
     * @param pageSize 前端风格条数
     * @return 采集批次分页
     */
    @GetMapping("/oee/collect/page")
    @RequirePermission("sys:erp:qc:oee:list")
    public Result<PageResult<OeeCollectBatchView>> pageOeeCollect(
            @ModelAttribute QcQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(equipmentAppService.pageOeeCollectBatches(query));
    }

    /**
     * OEE 月度趋势（按月平均各分项率与产量合计）。
     *
     * @param equipmentNo 设备编码（可空，空表示全部设备）
     * @param months 统计月份数（默认 6，上限 24）
     * @return 月度趋势
     */
    @GetMapping("/oee/trend")
    @RequirePermission("sys:erp:qc:oee:list")
    public Result<List<OeeTrendView>> oeeTrend(
            @RequestParam(value = "equipmentNo", required = false) String equipmentNo,
            @RequestParam(value = "months", required = false) Integer months) {
        return Result.ok(equipmentAppService.oeeTrend(equipmentNo, months));
    }

    /**
     * OEE 班次汇总（按班次加权计算分项率与产量合计）。
     *
     * @param equipmentNo 设备编码（可空，空表示全部设备）
     * @param fromDate 统计日期起（可空，默认近 30 天）
     * @param toDate 统计日期止（可空，默认今天）
     * @return 班次汇总
     */
    @GetMapping("/oee/shift-summary")
    @RequirePermission("sys:erp:qc:oee:list")
    public Result<List<OeeShiftSummaryView>> oeeShiftSummary(
            @RequestParam(value = "equipmentNo", required = false) String equipmentNo,
            @RequestParam(value = "fromDate", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(value = "toDate", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate) {
        return Result.ok(equipmentAppService.oeeShiftSummary(equipmentNo, fromDate, toDate));
    }

    /**
     * OEE 产线汇总（按产线加权计算分项率与产量合计）。
     *
     * @param equipmentNo 设备编码（可空，空表示全部设备）
     * @param fromDate 统计日期起（可空，默认近 30 天）
     * @param toDate 统计日期止（可空，默认今天）
     * @return 产线汇总
     */
    @GetMapping("/oee/line-summary")
    @RequirePermission("sys:erp:qc:oee:list")
    public Result<List<OeeLineSummaryView>> oeeLineSummary(
            @RequestParam(value = "equipmentNo", required = false) String equipmentNo,
            @RequestParam(value = "fromDate", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(value = "toDate", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate) {
        return Result.ok(equipmentAppService.oeeLineSummary(equipmentNo, fromDate, toDate));
    }
}
