package com.bluewhale.bi.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.bi.application.command.ChartSaveCommand;
import com.bluewhale.bi.application.service.BiChartService;
import com.bluewhale.bi.application.view.ChartDataView;
import com.bluewhale.bi.application.view.ChartView;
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
 * BI 图表管理接口。
 *
 * <p>{@code preview-data} 会真实打业务库，统一挂 {@code sys:bi:chart:manage}，
 * 不允许只凭「能看图表列表」就取数。</p>
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/bi/v{version}/chart", version = "1")
@RequiredArgsConstructor
public class BiChartController {

    private final BiChartService chartService;

    /**
     * 分页查询图表。
     *
     * @param current 页码
     * @param size 每页条数
     * @param keyword 关键字（编码或名称）
     * @param datasetId 数据集过滤
     * @return 分页结果
     */
    @GetMapping("/page")
    @RequirePermission("sys:bi:chart:list")
    public Result<PageResult<ChartView>> page(@RequestParam(defaultValue = "1") int current,
                                              @RequestParam(defaultValue = "20") int size,
                                              @RequestParam(required = false) String keyword,
                                              @RequestParam(required = false) Long datasetId) {
        return Result.ok(chartService.page(current, size, keyword, datasetId));
    }

    /**
     * 图表详情。
     *
     * @param id 主键
     * @return 图表视图
     */
    @GetMapping("/{id}")
    @RequirePermission("sys:bi:chart:list")
    public Result<ChartView> detail(@PathVariable Long id) {
        return Result.ok(chartService.detail(id));
    }

    /**
     * 新建图表。
     *
     * @param command 保存命令
     * @return 新建的图表
     */
    @PostMapping
    @RequirePermission("sys:bi:chart:manage")
    @AuditLog(operation = "新增 BI 图表", type = OperateType.CREATE, targetType = "bi_chart")
    public Result<ChartView> create(@Valid @RequestBody ChartSaveCommand command) {
        return Result.ok(chartService.create(command));
    }

    /**
     * 编辑图表。
     *
     * @param id 主键
     * @param command 保存命令
     * @return 更新后的图表
     */
    @PutMapping("/{id}")
    @RequirePermission("sys:bi:chart:manage")
    @AuditLog(operation = "编辑 BI 图表", type = OperateType.UPDATE,
            targetType = "bi_chart", targetId = "#id")
    public Result<ChartView> update(@PathVariable Long id,
                                    @Valid @RequestBody ChartSaveCommand command) {
        return Result.ok(chartService.update(id, command));
    }

    /**
     * 删除图表。
     *
     * @param id 主键
     * @return 成功响应
     */
    @DeleteMapping("/{id}")
    @RequirePermission("sys:bi:chart:manage")
    @AuditLog(operation = "删除 BI 图表", type = OperateType.DELETE,
            targetType = "bi_chart", targetId = "#id")
    public Result<Void> delete(@PathVariable Long id) {
        chartService.delete(id);
        return Result.ok();
    }

    /**
     * 按图表配置取数（强制租户条件）。
     *
     * @param id 图表主键
     * @return 图表数据
     */
    @PostMapping("/{id}/preview-data")
    @RequirePermission("sys:bi:chart:manage")
    public Result<ChartDataView> previewData(@PathVariable Long id) {
        return Result.ok(chartService.previewData(id));
    }
}
