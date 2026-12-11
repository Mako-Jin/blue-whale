package com.bluewhale.bi.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.bi.application.command.PreAggregateSaveCommand;
import com.bluewhale.bi.application.service.BiPreAggregateService;
import com.bluewhale.bi.application.view.PreAggregateView;
import com.bluewhale.common.audit.annotation.AuditLog;
import com.bluewhale.common.audit.enums.OperateType;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.core.result.Result;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * BI 预聚合接口。
 *
 * <p>预聚合在数据集之上按「维度 + 度量」预计算汇总表，图表查询命中后改读汇总表；
 * 刷新支持手动与定时（由 {@code bi.schedule.dispatch} 统一分发）。</p>
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/bi/v{version}/pre-aggregate", version = "1")
@RequiredArgsConstructor
public class BiPreAggregateController {

    private final BiPreAggregateService preAggregateService;

    /**
     * 分页查询预聚合。
     *
     * @param current 页码
     * @param size 每页条数
     * @param datasetId 数据集过滤（可空）
     * @param status 状态过滤（可空）
     * @return 分页结果
     */
    @GetMapping
    @RequirePermission("sys:bi:preagg:list")
    public Result<PageResult<PreAggregateView>> page(@RequestParam(defaultValue = "1") int current,
                                                     @RequestParam(defaultValue = "20") int size,
                                                     @RequestParam(required = false) Long datasetId,
                                                     @RequestParam(required = false) Integer status) {
        return Result.ok(preAggregateService.page(current, size, datasetId, status));
    }

    /**
     * 详情。
     *
     * @param id 主键
     * @return 视图
     */
    @GetMapping("/{id}")
    @RequirePermission("sys:bi:preagg:list")
    public Result<PreAggregateView> detail(@PathVariable Long id) {
        return Result.ok(preAggregateService.detail(id));
    }

    /**
     * 新建预聚合。
     *
     * @param command 保存命令
     * @return 新建结果
     */
    @PostMapping
    @RequirePermission("sys:bi:preagg:manage")
    @AuditLog(operation = "新建BI预聚合", type = OperateType.CREATE, targetType = "bi_pre_aggregate")
    public Result<PreAggregateView> create(@Valid @RequestBody PreAggregateSaveCommand command) {
        return Result.ok(preAggregateService.create(command));
    }

    /**
     * 编辑预聚合。
     *
     * @param id 主键
     * @param command 保存命令
     * @return 更新后的视图
     */
    @PutMapping("/{id}")
    @RequirePermission("sys:bi:preagg:manage")
    @AuditLog(operation = "编辑BI预聚合", type = OperateType.UPDATE, targetType = "bi_pre_aggregate",
            targetId = "#id")
    public Result<PreAggregateView> update(@PathVariable Long id,
                                           @Valid @RequestBody PreAggregateSaveCommand command) {
        return Result.ok(preAggregateService.update(id, command));
    }

    /**
     * 删除预聚合（同时删除汇总表）。
     *
     * @param id 主键
     * @return 成功响应
     */
    @DeleteMapping("/{id}")
    @RequirePermission("sys:bi:preagg:manage")
    @AuditLog(operation = "删除BI预聚合", type = OperateType.DELETE, targetType = "bi_pre_aggregate",
            targetId = "#id")
    public Result<Void> delete(@PathVariable Long id) {
        preAggregateService.delete(id);
        return Result.ok();
    }

    /**
     * 手动刷新一次汇总表。
     *
     * @param id 主键
     * @return 刷新后的视图
     */
    @PostMapping("/{id}/refresh")
    @RequirePermission("sys:bi:preagg:manage")
    @AuditLog(operation = "刷新BI预聚合", type = OperateType.OTHER, targetType = "bi_pre_aggregate",
            targetId = "#id")
    public Result<PreAggregateView> refresh(@PathVariable Long id) {
        return Result.ok(preAggregateService.refresh(id));
    }
}
