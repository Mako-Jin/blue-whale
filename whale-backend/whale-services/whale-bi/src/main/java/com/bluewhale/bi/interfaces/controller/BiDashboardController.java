package com.bluewhale.bi.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.bi.application.command.DashboardCopyCommand;
import com.bluewhale.bi.application.command.DashboardLayoutCommand;
import com.bluewhale.bi.application.command.DashboardPublishCommand;
import com.bluewhale.bi.application.command.DashboardRollbackCommand;
import com.bluewhale.bi.application.command.DashboardSaveCommand;
import com.bluewhale.bi.application.command.DashboardUpdateCommand;
import com.bluewhale.bi.application.service.BiDashboardService;
import com.bluewhale.bi.application.view.DashboardDataView;
import com.bluewhale.bi.application.view.DashboardVersionView;
import com.bluewhale.bi.application.view.DashboardView;
import com.bluewhale.bi.application.view.PublishedDashboardView;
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
 * BI 大屏管理接口。
 *
 * <p>写接口统一挂 {@code sys:bi:dashboard:manage}，发布与回滚挂
 * {@code sys:bi:dashboard:publish}；已发布快照的查看与渲染只读版本表，
 * 需要 {@code sys:bi:dashboard:list}。</p>
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/bi/v{version}/dashboard", version = "1")
@RequiredArgsConstructor
public class BiDashboardController {

    private final BiDashboardService dashboardService;

    /**
     * 分页查询大屏。
     *
     * @param current 页码
     * @param size 每页条数
     * @param keyword 关键字（编码或名称）
     * @param status 状态过滤
     * @param folderId 目录过滤（可空）
     * @return 分页结果
     */
    @GetMapping("/page")
    @RequirePermission("sys:bi:dashboard:list")
    public Result<PageResult<DashboardView>> page(@RequestParam(defaultValue = "1") int current,
                                                  @RequestParam(defaultValue = "20") int size,
                                                  @RequestParam(required = false) String keyword,
                                                  @RequestParam(required = false) Integer status,
                                                  @RequestParam(required = false) Long folderId) {
        return Result.ok(dashboardService.page(current, size, keyword, status, folderId));
    }

    /**
     * 查看已发布快照（默认最新版本）。
     *
     * @param code 大屏编码
     * @param versionNo 版本号（可空）
     * @return 已发布大屏视图
     */
    @GetMapping("/published/{code}")
    @RequirePermission("sys:bi:dashboard:list")
    public Result<PublishedDashboardView> published(@PathVariable String code,
                                                    @RequestParam(required = false) Integer versionNo) {
        return Result.ok(dashboardService.published(code, versionNo));
    }

    /**
     * 渲染已发布快照的组件数据。
     *
     * @param code 大屏编码
     * @param versionNo 版本号（可空）
     * @return 组件数据
     */
    @PostMapping("/published/{code}/data")
    @RequirePermission("sys:bi:dashboard:list")
    public Result<DashboardDataView> publishedData(@PathVariable String code,
                                                   @RequestParam(required = false) Integer versionNo) {
        return Result.ok(dashboardService.publishedData(code, versionNo));
    }

    /**
     * 大屏详情。
     *
     * @param id 主键
     * @return 大屏视图
     */
    @GetMapping("/{id}")
    @RequirePermission("sys:bi:dashboard:list")
    public Result<DashboardView> detail(@PathVariable Long id) {
        return Result.ok(dashboardService.detail(id));
    }

    /**
     * 新建大屏。
     *
     * @param command 新建命令
     * @return 新建的大屏
     */
    @PostMapping
    @RequirePermission("sys:bi:dashboard:manage")
    @AuditLog(operation = "新增大屏", type = OperateType.CREATE, targetType = "bi_dashboard")
    public Result<DashboardView> create(@Valid @RequestBody DashboardSaveCommand command) {
        return Result.ok(dashboardService.create(command));
    }

    /**
     * 更新大屏元信息。
     *
     * @param id 主键
     * @param command 更新命令
     * @return 更新后的大屏
     */
    @PutMapping("/{id}")
    @RequirePermission("sys:bi:dashboard:manage")
    @AuditLog(operation = "编辑大屏", type = OperateType.UPDATE,
            targetType = "bi_dashboard", targetId = "#id")
    public Result<DashboardView> update(@PathVariable Long id,
                                        @Valid @RequestBody DashboardUpdateCommand command) {
        return Result.ok(dashboardService.update(id, command));
    }

    /**
     * 保存布局（编辑器唯一写入口，乐观锁）。
     *
     * @param id 主键
     * @param command 布局命令
     * @return 更新后的大屏
     */
    @PutMapping("/{id}/save-layout")
    @RequirePermission("sys:bi:dashboard:manage")
    @AuditLog(operation = "保存大屏布局", type = OperateType.UPDATE,
            targetType = "bi_dashboard", targetId = "#id")
    public Result<DashboardView> saveLayout(@PathVariable Long id,
                                            @Valid @RequestBody DashboardLayoutCommand command) {
        return Result.ok(dashboardService.saveLayout(id, command));
    }

    /**
     * 删除大屏。
     *
     * @param id 主键
     * @return 成功响应
     */
    @DeleteMapping("/{id}")
    @RequirePermission("sys:bi:dashboard:manage")
    @AuditLog(operation = "删除大屏", type = OperateType.DELETE,
            targetType = "bi_dashboard", targetId = "#id")
    public Result<Void> delete(@PathVariable Long id) {
        dashboardService.delete(id);
        return Result.ok();
    }

    /**
     * 发布大屏。
     *
     * @param id 主键
     * @param command 发布命令
     * @return 新版本
     */
    @PostMapping("/{id}/publish")
    @RequirePermission("sys:bi:dashboard:publish")
    @AuditLog(operation = "发布大屏", type = OperateType.UPDATE,
            targetType = "bi_dashboard", targetId = "#id")
    public Result<DashboardVersionView> publish(@PathVariable Long id,
                                                @Valid @RequestBody(required = false)
                                                DashboardPublishCommand command) {
        return Result.ok(dashboardService.publish(id, command));
    }

    /**
     * 发布版本列表。
     *
     * @param id 主键
     * @return 版本列表
     */
    @GetMapping("/{id}/versions")
    @RequirePermission("sys:bi:dashboard:list")
    public Result<List<DashboardVersionView>> versions(@PathVariable Long id) {
        return Result.ok(dashboardService.versions(id));
    }

    /**
     * 回滚到指定版本（复制旧快照新建版本）。
     *
     * @param id 主键
     * @param command 回滚命令
     * @return 新版本
     */
    @PostMapping("/{id}/rollback")
    @RequirePermission("sys:bi:dashboard:publish")
    @AuditLog(operation = "回滚大屏", type = OperateType.UPDATE,
            targetType = "bi_dashboard", targetId = "#id")
    public Result<DashboardVersionView> rollback(@PathVariable Long id,
                                                 @Valid @RequestBody DashboardRollbackCommand command) {
        return Result.ok(dashboardService.rollback(id, command));
    }

    /**
     * 复制大屏（只复制草稿布局）。
     *
     * @param id 源大屏主键
     * @param command 复制命令
     * @return 新大屏
     */
    @PostMapping("/{id}/copy")
    @RequirePermission("sys:bi:dashboard:manage")
    @AuditLog(operation = "复制大屏", type = OperateType.CREATE,
            targetType = "bi_dashboard", targetId = "#id")
    public Result<DashboardView> copy(@PathVariable Long id,
                                      @Valid @RequestBody DashboardCopyCommand command) {
        return Result.ok(dashboardService.copy(id, command));
    }
}
