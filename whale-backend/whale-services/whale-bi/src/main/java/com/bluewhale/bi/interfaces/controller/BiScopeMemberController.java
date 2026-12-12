package com.bluewhale.bi.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.bi.application.command.ScopeMemberSaveCommand;
import com.bluewhale.bi.application.service.BiScopeMemberService;
import com.bluewhale.bi.application.view.ScopeMemberView;
import com.bluewhale.common.audit.annotation.AuditLog;
import com.bluewhale.common.audit.enums.OperateType;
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
 * BI 数据集 CUSTOM 行级范围映射接口。
 *
 * <p>权限复用数据集权限（{@code sys:bi:dataset:list} / {@code sys:bi:dataset:manage}）：
 * 映射本质是数据集配置的一部分，能改数据集 SQL 的人本来就能改它的可见范围；
 * 单独拆权限点只会让「有 manage 却不能配范围」变成运维问题。</p>
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/bi/v{version}/scope-member", version = "1")
@RequiredArgsConstructor
public class BiScopeMemberController {

    private final BiScopeMemberService scopeMemberService;

    /**
     * 查询数据集下的范围映射。
     *
     * @param datasetId 数据集主键
     * @return 映射列表
     */
    @GetMapping
    @RequirePermission("sys:bi:dataset:list")
    public Result<List<ScopeMemberView>> list(@RequestParam Long datasetId) {
        return Result.ok(scopeMemberService.list(datasetId));
    }

    /**
     * 新增映射。
     *
     * @param command 保存命令
     * @return 新建的映射
     */
    @PostMapping
    @RequirePermission("sys:bi:dataset:manage")
    @AuditLog(operation = "新增 BI 范围映射", type = OperateType.CREATE, targetType = "bi_scope_member")
    public Result<ScopeMemberView> create(@Valid @RequestBody ScopeMemberSaveCommand command) {
        return Result.ok(scopeMemberService.create(command));
    }

    /**
     * 编辑映射。
     *
     * @param id 映射主键
     * @param command 保存命令
     * @return 更新后的映射
     */
    @PutMapping("/{id}")
    @RequirePermission("sys:bi:dataset:manage")
    @AuditLog(operation = "编辑 BI 范围映射", type = OperateType.UPDATE,
            targetType = "bi_scope_member", targetId = "#id")
    public Result<ScopeMemberView> update(@PathVariable Long id,
                                          @Valid @RequestBody ScopeMemberSaveCommand command) {
        return Result.ok(scopeMemberService.update(id, command));
    }

    /**
     * 删除映射。
     *
     * @param id 映射主键
     * @return 成功响应
     */
    @DeleteMapping("/{id}")
    @RequirePermission("sys:bi:dataset:manage")
    @AuditLog(operation = "删除 BI 范围映射", type = OperateType.DELETE,
            targetType = "bi_scope_member", targetId = "#id")
    public Result<Void> delete(@PathVariable Long id) {
        scopeMemberService.delete(id);
        return Result.ok();
    }
}
