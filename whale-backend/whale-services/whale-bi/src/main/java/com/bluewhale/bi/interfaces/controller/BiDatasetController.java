package com.bluewhale.bi.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.bi.application.command.DatasetSaveCommand;
import com.bluewhale.bi.application.command.DatasetValidateCommand;
import com.bluewhale.bi.application.service.BiDatasetService;
import com.bluewhale.bi.application.view.DatasetValidateView;
import com.bluewhale.bi.application.view.DatasetView;
import com.bluewhale.bi.application.view.PreviewView;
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
 * BI 数据集管理接口。
 *
 * <p>写接口（含 SQL 校验、字段发现、预览）统一挂 {@code sys:bi:dataset:manage}：
 * 预览会真实打业务库，不能只凭「能看列表」就放行。</p>
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/bi/v{version}/dataset", version = "1")
@RequiredArgsConstructor
public class BiDatasetController {

    private final BiDatasetService datasetService;

    /**
     * 分页查询数据集。
     *
     * @param current 页码
     * @param size 每页条数
     * @param keyword 关键字（编码或名称）
     * @param datasourceId 数据源过滤
     * @return 分页结果
     */
    @GetMapping("/page")
    @RequirePermission("sys:bi:dataset:list")
    public Result<PageResult<DatasetView>> page(@RequestParam(defaultValue = "1") int current,
                                                @RequestParam(defaultValue = "20") int size,
                                                @RequestParam(required = false) String keyword,
                                                @RequestParam(required = false) Long datasourceId) {
        return Result.ok(datasetService.page(current, size, keyword, datasourceId));
    }

    /**
     * 数据集详情（含字段明细）。
     *
     * @param id 主键
     * @return 数据集视图
     */
    @GetMapping("/{id}")
    @RequirePermission("sys:bi:dataset:list")
    public Result<DatasetView> detail(@PathVariable Long id) {
        return Result.ok(datasetService.detail(id));
    }

    /**
     * 新建数据集。
     *
     * @param command 保存命令
     * @return 新建的数据集
     */
    @PostMapping
    @RequirePermission("sys:bi:dataset:manage")
    @AuditLog(operation = "新增 BI 数据集", type = OperateType.CREATE, targetType = "bi_dataset")
    public Result<DatasetView> create(@Valid @RequestBody DatasetSaveCommand command) {
        return Result.ok(datasetService.create(command));
    }

    /**
     * 编辑数据集。
     *
     * @param id 主键
     * @param command 保存命令
     * @return 更新后的数据集
     */
    @PutMapping("/{id}")
    @RequirePermission("sys:bi:dataset:manage")
    @AuditLog(operation = "编辑 BI 数据集", type = OperateType.UPDATE,
            targetType = "bi_dataset", targetId = "#id")
    public Result<DatasetView> update(@PathVariable Long id,
                                      @Valid @RequestBody DatasetSaveCommand command) {
        return Result.ok(datasetService.update(id, command));
    }

    /**
     * 删除数据集。
     *
     * @param id 主键
     * @return 成功响应
     */
    @DeleteMapping("/{id}")
    @RequirePermission("sys:bi:dataset:manage")
    @AuditLog(operation = "删除 BI 数据集", type = OperateType.DELETE,
            targetType = "bi_dataset", targetId = "#id")
    public Result<Void> delete(@PathVariable Long id) {
        datasetService.delete(id);
        return Result.ok();
    }

    /**
     * 校验 SQL 并返回字段发现结果（不落库）。
     *
     * @param command 校验命令
     * @return 校验结果
     */
    @PostMapping("/validate")
    @RequirePermission("sys:bi:dataset:manage")
    public Result<DatasetValidateView> validate(@Valid @RequestBody DatasetValidateCommand command) {
        return Result.ok(datasetService.validate(command));
    }

    /**
     * 重新发现字段并覆盖保存。
     *
     * @param id 数据集主键
     * @return 字段发现结果
     */
    @PostMapping("/{id}/fields")
    @RequirePermission("sys:bi:dataset:manage")
    public Result<DatasetValidateView> refreshFields(@PathVariable Long id) {
        return Result.ok(datasetService.refreshFields(id));
    }

    /**
     * 预览数据集前 50 行（强制租户条件）。
     *
     * @param id 数据集主键
     * @return 预览结果
     */
    @PostMapping("/{id}/preview")
    @RequirePermission("sys:bi:dataset:manage")
    public Result<PreviewView> preview(@PathVariable Long id) {
        return Result.ok(datasetService.preview(id));
    }
}
