package com.bluewhale.bi.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.bi.application.command.DatasourceSaveCommand;
import com.bluewhale.bi.application.command.DatasourceTestCommand;
import com.bluewhale.bi.application.service.BiDatasourceService;
import com.bluewhale.bi.application.view.ConnectionTestView;
import com.bluewhale.bi.application.view.DatasourceView;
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
 * BI 数据源管理接口。
 *
 * <p>数据源是平台级配置，仅平台租户的 {@code sys:bi:datasource:manage} 可维护；
 * 查询类接口对持有 {@code sys:bi:datasource:list} 的租户管理员可见。</p>
 *
 * <p>密码只写不读：写入接口的审计明确关闭请求参数记录，响应只给 {@code hasPassword}。</p>
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/bi/v{version}/datasource", version = "1")
@RequiredArgsConstructor
public class BiDatasourceController {

    private final BiDatasourceService datasourceService;

    /**
     * 分页查询数据源。
     *
     * @param current 页码
     * @param size 每页条数
     * @param keyword 关键字（编码或名称）
     * @param status 状态过滤
     * @return 分页结果
     */
    @GetMapping("/page")
    @RequirePermission("sys:bi:datasource:list")
    public Result<PageResult<DatasourceView>> page(@RequestParam(defaultValue = "1") int current,
                                                   @RequestParam(defaultValue = "20") int size,
                                                   @RequestParam(required = false) String keyword,
                                                   @RequestParam(required = false) Integer status) {
        return Result.ok(datasourceService.page(current, size, keyword, status));
    }

    /**
     * 数据源详情。
     *
     * @param id 主键
     * @return 数据源视图
     */
    @GetMapping("/{id}")
    @RequirePermission("sys:bi:datasource:list")
    public Result<DatasourceView> detail(@PathVariable Long id) {
        return Result.ok(datasourceService.detail(id));
    }

    /**
     * 新建数据源。
     *
     * @param command 保存命令
     * @return 新建的数据源
     */
    @PostMapping
    @RequirePermission("sys:bi:datasource:manage")
    @AuditLog(operation = "新增 BI 数据源", type = OperateType.CREATE,
            targetType = "bi_datasource", recordParams = false)
    public Result<DatasourceView> create(@Valid @RequestBody DatasourceSaveCommand command) {
        return Result.ok(datasourceService.create(command));
    }

    /**
     * 编辑数据源。
     *
     * @param id 主键
     * @param command 保存命令（密码为空表示保留原密码）
     * @return 更新后的数据源
     */
    @PutMapping("/{id}")
    @RequirePermission("sys:bi:datasource:manage")
    @AuditLog(operation = "编辑 BI 数据源", type = OperateType.UPDATE,
            targetType = "bi_datasource", targetId = "#id", recordParams = false)
    public Result<DatasourceView> update(@PathVariable Long id,
                                         @Valid @RequestBody DatasourceSaveCommand command) {
        return Result.ok(datasourceService.update(id, command));
    }

    /**
     * 删除数据源（仍被数据集引用时拒绝）。
     *
     * @param id 主键
     * @return 成功响应
     */
    @DeleteMapping("/{id}")
    @RequirePermission("sys:bi:datasource:manage")
    @AuditLog(operation = "删除 BI 数据源", type = OperateType.DELETE,
            targetType = "bi_datasource", targetId = "#id")
    public Result<Void> delete(@PathVariable Long id) {
        datasourceService.delete(id);
        return Result.ok();
    }

    /**
     * 测试已保存数据源的连接。
     *
     * @param id 主键
     * @return 连接测试结果
     */
    @PostMapping("/{id}/test-connection")
    @RequirePermission("sys:bi:datasource:manage")
    @AuditLog(operation = "测试 BI 数据源连接", type = OperateType.OTHER,
            targetType = "bi_datasource", targetId = "#id")
    public Result<ConnectionTestView> testConnection(@PathVariable Long id) {
        return Result.ok(datasourceService.testConnection(id));
    }

    /**
     * 测试未保存的数据源配置。
     *
     * @param command 试连命令（密码必填）
     * @return 连接测试结果
     */
    @PostMapping("/test-connection")
    @RequirePermission("sys:bi:datasource:manage")
    @AuditLog(operation = "试连 BI 数据源", type = OperateType.OTHER,
            targetType = "bi_datasource", recordParams = false)
    public Result<ConnectionTestView> testConnection(@Valid @RequestBody DatasourceTestCommand command) {
        return Result.ok(datasourceService.testConnection(command));
    }
}
