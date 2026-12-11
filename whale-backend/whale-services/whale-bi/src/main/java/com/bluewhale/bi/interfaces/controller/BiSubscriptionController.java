package com.bluewhale.bi.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.bi.application.command.SubscriptionSaveCommand;
import com.bluewhale.bi.application.service.BiSubscriptionService;
import com.bluewhale.bi.application.view.SubscriptionView;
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
 * BI 订阅接口。
 *
 * <p>订阅由 {@code bi.schedule.dispatch} 统一分发（与抽取、预聚合同一个调度任务），
 * 推送经 whale-message 内网发送；{@code POST /{id}/send} 供配置完成后手动验证。</p>
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/bi/v{version}/subscription", version = "1")
@RequiredArgsConstructor
public class BiSubscriptionController {

    private final BiSubscriptionService subscriptionService;

    /**
     * 分页查询订阅。
     *
     * @param current 页码
     * @param size 每页条数
     * @param status 状态过滤（可空）
     * @return 分页结果
     */
    @GetMapping
    @RequirePermission("sys:bi:subscription:list")
    public Result<PageResult<SubscriptionView>> page(@RequestParam(defaultValue = "1") int current,
                                                     @RequestParam(defaultValue = "20") int size,
                                                     @RequestParam(required = false) Integer status) {
        return Result.ok(subscriptionService.page(current, size, status));
    }

    /**
     * 订阅详情。
     *
     * @param id 主键
     * @return 视图
     */
    @GetMapping("/{id}")
    @RequirePermission("sys:bi:subscription:list")
    public Result<SubscriptionView> detail(@PathVariable Long id) {
        return Result.ok(subscriptionService.detail(id));
    }

    /**
     * 新建订阅。
     *
     * @param command 保存命令
     * @return 新建结果
     */
    @PostMapping
    @RequirePermission("sys:bi:subscription:manage")
    @AuditLog(operation = "新建BI订阅", type = OperateType.CREATE, targetType = "bi_subscription")
    public Result<SubscriptionView> create(@Valid @RequestBody SubscriptionSaveCommand command) {
        return Result.ok(subscriptionService.create(command));
    }

    /**
     * 编辑订阅。
     *
     * @param id 主键
     * @param command 保存命令
     * @return 更新后的视图
     */
    @PutMapping("/{id}")
    @RequirePermission("sys:bi:subscription:manage")
    @AuditLog(operation = "编辑BI订阅", type = OperateType.UPDATE, targetType = "bi_subscription",
            targetId = "#id")
    public Result<SubscriptionView> update(@PathVariable Long id,
                                           @Valid @RequestBody SubscriptionSaveCommand command) {
        return Result.ok(subscriptionService.update(id, command));
    }

    /**
     * 删除订阅。
     *
     * @param id 主键
     * @return 成功响应
     */
    @DeleteMapping("/{id}")
    @RequirePermission("sys:bi:subscription:manage")
    @AuditLog(operation = "删除BI订阅", type = OperateType.DELETE, targetType = "bi_subscription",
            targetId = "#id")
    public Result<Void> delete(@PathVariable Long id) {
        subscriptionService.delete(id);
        return Result.ok();
    }

    /**
     * 立即推送一次（配置验证）。
     *
     * @param id 主键
     * @return 推送后的视图（含最近结果）
     */
    @PostMapping("/{id}/send")
    @RequirePermission("sys:bi:subscription:manage")
    @AuditLog(operation = "手动推送BI订阅", type = OperateType.OTHER, targetType = "bi_subscription",
            targetId = "#id")
    public Result<SubscriptionView> send(@PathVariable Long id) {
        return Result.ok(subscriptionService.sendNow(id));
    }
}
