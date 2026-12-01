package com.bluewhale.erp.hr.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.common.audit.annotation.AuditLog;
import com.bluewhale.common.audit.enums.OperateType;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.core.result.Result;
import com.bluewhale.erp.hr.application.command.AppraisalSaveCommand;
import com.bluewhale.erp.hr.application.command.KpiCreateCommand;
import com.bluewhale.erp.hr.application.command.PerformanceCycleCreateCommand;
import com.bluewhale.erp.hr.application.command.RaterWeightCommand;
import com.bluewhale.erp.hr.application.service.PerformanceAppService;
import com.bluewhale.erp.hr.application.view.PerformanceCycleView;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.interfaces.support.ErpUserContext;
import com.bluewhale.erp.interfaces.support.PageParams;
import jakarta.servlet.http.HttpServletRequest;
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
 * 绩效管理接口：周期、指标、考核与关闭。
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/erp/v{version}/hr/performance", version = "1")
@RequiredArgsConstructor
public class HrPerformanceController {

    private final PerformanceAppService performanceAppService;

    /**
     * 绩效周期分页。
     *
     * @param query 查询条件
     * @param current 后端风格页码
     * @param pageNum 前端风格页码
     * @param size 后端风格条数
     * @param pageSize 前端风格条数
     * @return 周期分页
     */
    @GetMapping("/page")
    @RequirePermission("sys:erp:hr:performance:list")
    public Result<PageResult<PerformanceCycleView>> page(
            @ModelAttribute HrQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(performanceAppService.page(query));
    }

    /**
     * 周期详情（含指标与考核结果）。
     *
     * @param id 周期主键
     * @return 周期视图
     */
    @GetMapping("/{id}")
    @RequirePermission("sys:erp:hr:performance:list")
    public Result<PerformanceCycleView> detail(@PathVariable Long id) {
        return Result.ok(performanceAppService.detail(id));
    }

    /**
     * 新建绩效周期。
     *
     * @param command 创建命令
     * @return 周期视图
     */
    @PostMapping
    @RequirePermission("sys:erp:hr:performance:create")
    @AuditLog(operation = "新建绩效周期", targetType = "erp_hr_performance_cycle", type = OperateType.CREATE)
    public Result<PerformanceCycleView> create(@Valid @RequestBody PerformanceCycleCreateCommand command) {
        return Result.ok(performanceAppService.create(command));
    }

    /**
     * 新增绩效指标。
     *
     * @param id 周期主键
     * @param command 指标命令
     * @return 周期视图
     */
    @PostMapping("/{id}/kpi")
    @RequirePermission("sys:erp:hr:performance:appraise")
    @AuditLog(operation = "新增绩效指标", targetType = "erp_hr_kpi", type = OperateType.CREATE)
    public Result<PerformanceCycleView> addKpi(@PathVariable Long id,
                                               @Valid @RequestBody KpiCreateCommand command) {
        return Result.ok(performanceAppService.addKpi(id, command));
    }

    /**
     * 录入考核结果。
     *
     * @param id 周期主键
     * @param command 考核命令
     * @return 周期视图
     */
    @PostMapping("/{id}/appraise")
    @RequirePermission("sys:erp:hr:performance:appraise")
    @AuditLog(operation = "录入绩效考核", targetType = "erp_hr_appraisal", type = OperateType.UPDATE)
    public Result<PerformanceCycleView> appraise(@PathVariable Long id,
                                                 @Valid @RequestBody AppraisalSaveCommand command) {
        return Result.ok(performanceAppService.appraise(id, command));
    }

    /**
     * 配置 360 评估人权重。
     *
     * @param id 周期主键
     * @param command 权重命令
     * @return 周期视图
     */
    @PostMapping("/{id}/rater-weights")
    @RequirePermission("sys:erp:hr:performance:appraise")
    @AuditLog(operation = "配置绩效评估人权重", targetType = "erp_hr_performance_cycle",
            type = OperateType.UPDATE)
    public Result<PerformanceCycleView> configureWeights(@PathVariable Long id,
                                                         @Valid @RequestBody RaterWeightCommand command) {
        return Result.ok(performanceAppService.configureWeights(id, command));
    }

    /**
     * 汇总员工绩效总分与等级（360 评估）。
     *
     * @param id 周期主键
     * @param request HTTP 请求（取汇总人）
     * @return 周期视图（含绩效结果）
     */
    @PostMapping("/{id}/compute")
    @RequirePermission("sys:erp:hr:performance:compute")
    @AuditLog(operation = "汇总绩效考核结果", targetType = "erp_hr_perf_result", type = OperateType.CREATE)
    public Result<PerformanceCycleView> computeResults(@PathVariable Long id, HttpServletRequest request) {
        return Result.ok(performanceAppService.computeResults(id, ErpUserContext.userId(request)));
    }

    /**
     * 关闭绩效周期。
     *
     * @param id 周期主键
     * @return 周期视图
     */
    @PostMapping("/{id}/close")
    @RequirePermission("sys:erp:hr:performance:close")
    @AuditLog(operation = "关闭绩效周期", targetType = "erp_hr_performance_cycle", type = OperateType.UPDATE)
    public Result<PerformanceCycleView> close(@PathVariable Long id) {
        return Result.ok(performanceAppService.close(id));
    }
}
