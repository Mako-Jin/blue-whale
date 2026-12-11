package com.bluewhale.bi.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.bi.application.command.ExtractTaskSaveCommand;
import com.bluewhale.bi.application.service.BiExtractService;
import com.bluewhale.bi.application.view.ExtractCheckView;
import com.bluewhale.bi.application.view.ExtractRunView;
import com.bluewhale.bi.application.view.ExtractTaskView;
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

import java.util.List;

/**
 * BI 抽取任务接口。
 *
 * <p>抽取任务把 {@code EXTRACT} 数据集按水位同步到自有宽表；运行与对账都会落库，
 * 失败保留原因，便于排查「宽表为什么没有新数据」。</p>
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/bi/v{version}/extract", version = "1")
@RequiredArgsConstructor
public class BiExtractController {

    private final BiExtractService extractService;

    /**
     * 分页查询抽取任务。
     *
     * @param current 页码
     * @param size 每页条数
     * @param datasetId 数据集过滤（可空）
     * @param status 状态过滤（可空）
     * @return 分页结果
     */
    @GetMapping
    @RequirePermission("sys:bi:extract:list")
    public Result<PageResult<ExtractTaskView>> page(@RequestParam(defaultValue = "1") int current,
                                                    @RequestParam(defaultValue = "20") int size,
                                                    @RequestParam(required = false) Long datasetId,
                                                    @RequestParam(required = false) Integer status) {
        return Result.ok(extractService.page(current, size, datasetId, status));
    }

    /**
     * 任务详情。
     *
     * @param id 主键
     * @return 任务视图
     */
    @GetMapping("/{id}")
    @RequirePermission("sys:bi:extract:list")
    public Result<ExtractTaskView> detail(@PathVariable Long id) {
        return Result.ok(extractService.detail(id));
    }

    /**
     * 新建抽取任务。
     *
     * @param command 保存命令
     * @return 新建的任务
     */
    @PostMapping
    @RequirePermission("sys:bi:extract:manage")
    @AuditLog(operation = "新建BI抽取任务", type = OperateType.CREATE, targetType = "bi_extract_task")
    public Result<ExtractTaskView> create(@Valid @RequestBody ExtractTaskSaveCommand command) {
        return Result.ok(extractService.create(command));
    }

    /**
     * 编辑抽取任务。
     *
     * @param id 主键
     * @param command 保存命令
     * @return 更新后的任务
     */
    @PutMapping("/{id}")
    @RequirePermission("sys:bi:extract:manage")
    @AuditLog(operation = "编辑BI抽取任务", type = OperateType.UPDATE, targetType = "bi_extract_task", targetId = "#id")
    public Result<ExtractTaskView> update(@PathVariable Long id,
                                         @Valid @RequestBody ExtractTaskSaveCommand command) {
        return Result.ok(extractService.update(id, command));
    }

    /**
     * 删除抽取任务（同时删除宽表）。
     *
     * @param id 主键
     * @return 成功响应
     */
    @DeleteMapping("/{id}")
    @RequirePermission("sys:bi:extract:manage")
    @AuditLog(operation = "删除BI抽取任务", type = OperateType.DELETE, targetType = "bi_extract_task", targetId = "#id")
    public Result<Void> delete(@PathVariable Long id) {
        extractService.delete(id);
        return Result.ok();
    }

    /**
     * 手动运行一次抽取。
     *
     * @param id 主键
     * @return 运行明细
     */
    @PostMapping("/{id}/run")
    @RequirePermission("sys:bi:extract:manage")
    @AuditLog(operation = "运行BI抽取任务", type = OperateType.OTHER, targetType = "bi_extract_task", targetId = "#id")
    public Result<ExtractRunView> run(@PathVariable Long id) {
        return Result.ok(extractService.run(id));
    }

    /**
     * 最近运行明细。
     *
     * @param id 主键
     * @param limit 条数上限
     * @return 运行明细
     */
    @GetMapping("/{id}/runs")
    @RequirePermission("sys:bi:extract:list")
    public Result<List<ExtractRunView>> runs(@PathVariable Long id,
                                             @RequestParam(defaultValue = "20") int limit) {
        return Result.ok(extractService.runs(id, limit));
    }

    /**
     * 执行一次对账。
     *
     * @param id 主键
     * @return 对账结果
     */
    @PostMapping("/{id}/check")
    @RequirePermission("sys:bi:extract:manage")
    @AuditLog(operation = "BI抽取对账", type = OperateType.OTHER, targetType = "bi_extract_task", targetId = "#id")
    public Result<ExtractCheckView> check(@PathVariable Long id) {
        return Result.ok(extractService.check(id));
    }

    /**
     * 最近对账记录。
     *
     * @param id 主键
     * @param limit 条数上限
     * @return 对账记录
     */
    @GetMapping("/{id}/checks")
    @RequirePermission("sys:bi:extract:list")
    public Result<List<ExtractCheckView>> checks(@PathVariable Long id,
                                                 @RequestParam(defaultValue = "20") int limit) {
        return Result.ok(extractService.checks(id, limit));
    }
}
