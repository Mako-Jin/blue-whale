package com.bluewhale.bi.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.bi.application.command.ShareSaveCommand;
import com.bluewhale.bi.application.command.ShareUpdateCommand;
import com.bluewhale.bi.application.service.BiShareService;
import com.bluewhale.bi.application.view.ShareLinkView;
import com.bluewhale.bi.application.view.ShareTicketView;
import com.bluewhale.bi.application.view.ShareView;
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
 * BI 分享 / 嵌入配置接口。
 *
 * <p>全部接口挂 {@code sys:bi:dashboard:share}；票据与匿名链接属于敏感动作，
 * 通过 {@code @AuditLog} 留痕。</p>
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/bi/v{version}/share", version = "1")
@RequiredArgsConstructor
public class BiShareController {

    private final BiShareService shareService;

    /**
     * 分页查询分享配置。
     *
     * @param current 页码
     * @param size 每页条数
     * @param keyword 关键字（分享编码/说明）
     * @param status 状态过滤
     * @return 分页结果
     */
    @GetMapping("/page")
    @RequirePermission("sys:bi:dashboard:share")
    public Result<PageResult<ShareView>> page(@RequestParam(defaultValue = "1") int current,
                                              @RequestParam(defaultValue = "20") int size,
                                              @RequestParam(required = false) String keyword,
                                              @RequestParam(required = false) Integer status) {
        return Result.ok(shareService.page(current, size, keyword, status));
    }

    /**
     * 分享配置详情。
     *
     * @param id 主键
     * @return 分享配置
     */
    @GetMapping("/{id}")
    @RequirePermission("sys:bi:dashboard:share")
    public Result<ShareView> detail(@PathVariable Long id) {
        return Result.ok(shareService.detail(id));
    }

    /**
     * 新建分享配置。
     *
     * @param command 新建命令
     * @return 新建的分享配置
     */
    @PostMapping
    @RequirePermission("sys:bi:dashboard:share")
    @AuditLog(operation = "新建分享配置", type = OperateType.CREATE, targetType = "bi_share")
    public Result<ShareView> create(@Valid @RequestBody ShareSaveCommand command) {
        return Result.ok(shareService.create(command));
    }

    /**
     * 编辑分享配置。
     *
     * @param id 主键
     * @param command 编辑命令
     * @return 更新后的分享配置
     */
    @PutMapping("/{id}")
    @RequirePermission("sys:bi:dashboard:share")
    @AuditLog(operation = "编辑分享配置", type = OperateType.UPDATE,
            targetType = "bi_share", targetId = "#id")
    public Result<ShareView> update(@PathVariable Long id,
                                    @Valid @RequestBody ShareUpdateCommand command) {
        return Result.ok(shareService.update(id, command));
    }

    /**
     * 撤销分享。
     *
     * @param id 主键
     * @return 成功响应
     */
    @DeleteMapping("/{id}")
    @RequirePermission("sys:bi:dashboard:share")
    @AuditLog(operation = "撤销分享", type = OperateType.DELETE,
            targetType = "bi_share", targetId = "#id")
    public Result<Void> revoke(@PathVariable Long id) {
        shareService.revoke(id);
        return Result.ok();
    }

    /**
     * 签发一次性嵌入票据。
     *
     * @param code 分享编码
     * @return 票据与嵌入地址
     */
    @PostMapping("/{code}/ticket")
    @RequirePermission("sys:bi:dashboard:share")
    @AuditLog(operation = "签发嵌入票据", type = OperateType.OTHER, targetType = "bi_share")
    public Result<ShareTicketView> ticket(@PathVariable String code) {
        return Result.ok(shareService.issueTicket(code));
    }

    /**
     * 生成匿名嵌入链接（ts + nonce + sign）。
     *
     * @param code 分享编码
     * @return 匿名嵌入地址
     */
    @GetMapping("/{code}/anonymous-link")
    @RequirePermission("sys:bi:dashboard:share")
    @AuditLog(operation = "生成匿名嵌入链接", type = OperateType.OTHER, targetType = "bi_share")
    public Result<ShareLinkView> anonymousLink(@PathVariable String code) {
        return Result.ok(shareService.anonymousLink(code));
    }
}
