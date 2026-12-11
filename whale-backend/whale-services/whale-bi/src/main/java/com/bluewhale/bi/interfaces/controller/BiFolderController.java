package com.bluewhale.bi.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.bi.application.command.FolderSaveCommand;
import com.bluewhale.bi.application.service.BiFolderService;
import com.bluewhale.bi.application.view.FolderView;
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
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * BI 目录树接口。
 *
 * <p>目录用于组织大屏，权限沿用大屏维护权限；删除时做子目录与大屏引用保护。</p>
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/bi/v{version}/folder", version = "1")
@RequiredArgsConstructor
public class BiFolderController {

    private final BiFolderService folderService;

    /**
     * 查询全部目录（平铺，前端组装树）。
     *
     * @return 目录列表
     */
    @GetMapping
    @RequirePermission("sys:bi:dashboard:list")
    public Result<List<FolderView>> list() {
        return Result.ok(folderService.list());
    }

    /**
     * 新建目录。
     *
     * @param command 保存命令
     * @return 新建的目录
     */
    @PostMapping
    @RequirePermission("sys:bi:dashboard:manage")
    @AuditLog(operation = "新建BI目录", type = OperateType.CREATE, targetType = "bi_folder")
    public Result<FolderView> create(@Valid @RequestBody FolderSaveCommand command) {
        return Result.ok(folderService.create(command));
    }

    /**
     * 编辑目录。
     *
     * @param id 主键
     * @param command 保存命令
     * @return 更新后的目录
     */
    @PutMapping("/{id}")
    @RequirePermission("sys:bi:dashboard:manage")
    @AuditLog(operation = "编辑BI目录", type = OperateType.UPDATE, targetType = "bi_folder", targetId = "#id")
    public Result<FolderView> update(@PathVariable Long id,
                                     @Valid @RequestBody FolderSaveCommand command) {
        return Result.ok(folderService.update(id, command));
    }

    /**
     * 删除目录。
     *
     * @param id 主键
     * @return 成功响应
     */
    @DeleteMapping("/{id}")
    @RequirePermission("sys:bi:dashboard:manage")
    @AuditLog(operation = "删除BI目录", type = OperateType.DELETE, targetType = "bi_folder", targetId = "#id")
    public Result<Void> delete(@PathVariable Long id) {
        folderService.delete(id);
        return Result.ok();
    }
}
