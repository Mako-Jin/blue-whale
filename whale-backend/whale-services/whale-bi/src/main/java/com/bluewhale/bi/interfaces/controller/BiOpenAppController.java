package com.bluewhale.bi.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.bi.application.command.OpenAppSaveCommand;
import com.bluewhale.bi.application.command.OpenAppUpdateCommand;
import com.bluewhale.bi.application.service.BiOpenAppService;
import com.bluewhale.bi.application.view.OpenAppSecretView;
import com.bluewhale.bi.application.view.OpenAppView;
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
 * BI 开放 API 应用管理接口。
 *
 * <p>全部接口挂 {@code sys:bi:openapp:manage}；AppSecret 只写不读，
 * 明文仅在创建与轮换响应中出现一次。</p>
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/bi/v{version}/open-app", version = "1")
@RequiredArgsConstructor
public class BiOpenAppController {

    private final BiOpenAppService openAppService;

    /**
     * 分页查询开放应用。
     *
     * @param current 页码
     * @param size 每页条数
     * @param keyword 关键字（AppKey/应用名称）
     * @param status 状态过滤
     * @return 分页结果
     */
    @GetMapping("/page")
    @RequirePermission("sys:bi:openapp:manage")
    public Result<PageResult<OpenAppView>> page(@RequestParam(defaultValue = "1") int current,
                                                @RequestParam(defaultValue = "20") int size,
                                                @RequestParam(required = false) String keyword,
                                                @RequestParam(required = false) Integer status) {
        return Result.ok(openAppService.page(current, size, keyword, status));
    }

    /**
     * 应用详情。
     *
     * @param id 主键
     * @return 应用视图
     */
    @GetMapping("/{id}")
    @RequirePermission("sys:bi:openapp:manage")
    public Result<OpenAppView> detail(@PathVariable Long id) {
        return Result.ok(openAppService.detail(id));
    }

    /**
     * 新建应用（返回一次性 AppSecret）。
     *
     * @param command 新建命令
     * @return 应用与密钥
     */
    @PostMapping
    @RequirePermission("sys:bi:openapp:manage")
    @AuditLog(operation = "新建开放应用", type = OperateType.CREATE, targetType = "bi_open_app")
    public Result<OpenAppSecretView> create(@Valid @RequestBody OpenAppSaveCommand command) {
        return Result.ok(openAppService.create(command));
    }

    /**
     * 编辑应用。
     *
     * @param id 主键
     * @param command 编辑命令
     * @return 更新后的应用
     */
    @PutMapping("/{id}")
    @RequirePermission("sys:bi:openapp:manage")
    @AuditLog(operation = "编辑开放应用", type = OperateType.UPDATE,
            targetType = "bi_open_app", targetId = "#id")
    public Result<OpenAppView> update(@PathVariable Long id,
                                      @Valid @RequestBody OpenAppUpdateCommand command) {
        return Result.ok(openAppService.update(id, command));
    }

    /**
     * 删除应用。
     *
     * @param id 主键
     * @return 成功响应
     */
    @DeleteMapping("/{id}")
    @RequirePermission("sys:bi:openapp:manage")
    @AuditLog(operation = "删除开放应用", type = OperateType.DELETE,
            targetType = "bi_open_app", targetId = "#id")
    public Result<Void> delete(@PathVariable Long id) {
        openAppService.delete(id);
        return Result.ok();
    }

    /**
     * 轮换 AppSecret（旧密钥立即失效）。
     *
     * @param id 主键
     * @return 新密钥
     */
    @PostMapping("/{id}/rotate-secret")
    @RequirePermission("sys:bi:openapp:manage")
    @AuditLog(operation = "轮换开放应用密钥", type = OperateType.OTHER,
            targetType = "bi_open_app", targetId = "#id")
    public Result<OpenAppSecretView> rotateSecret(@PathVariable Long id) {
        return Result.ok(openAppService.rotateSecret(id));
    }
}
