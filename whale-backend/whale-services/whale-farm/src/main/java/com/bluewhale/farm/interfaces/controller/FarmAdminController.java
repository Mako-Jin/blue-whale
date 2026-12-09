package com.bluewhale.farm.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.common.audit.annotation.AuditLog;
import com.bluewhale.common.audit.enums.OperateType;
import com.bluewhale.common.core.result.Result;
import com.bluewhale.farm.application.command.CropEnabledCommand;
import com.bluewhale.farm.application.command.CropSaveCommand;
import com.bluewhale.farm.application.service.FarmAppService;
import com.bluewhale.farm.application.view.CropView;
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
 * 管理端作物目录接口：新增、编辑、上下架与逻辑删除。
 *
 * <p>作物目录是平台级共享资源，管理员新增后玩家端动态读取，无需发版。</p>
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/farm/v{version}/admin/crops", version = "1")
@RequiredArgsConstructor
public class FarmAdminController {

    private final FarmAppService farmAppService;

    /**
     * 全部作物（含停用）。
     *
     * @return 作物列表
     */
    @GetMapping
    @RequirePermission("sys:farm:crop:view")
    public Result<List<CropView>> list() {
        return Result.ok(farmAppService.adminCrops());
    }

    /**
     * 新增作物。
     *
     * @param command 作物命令
     * @return 新建的作物
     */
    @PostMapping
    @RequirePermission("sys:farm:crop:manage")
    @AuditLog(operation = "新增农庄作物", type = OperateType.CREATE, targetType = "fm_crop")
    public Result<CropView> create(@Valid @RequestBody CropSaveCommand command) {
        return Result.ok(farmAppService.createCrop(command));
    }

    /**
     * 编辑作物。
     *
     * @param id 作物主键
     * @param command 作物命令
     * @return 更新后的作物
     */
    @PutMapping("/{id}")
    @RequirePermission("sys:farm:crop:manage")
    @AuditLog(operation = "编辑农庄作物", type = OperateType.UPDATE, targetType = "fm_crop", targetId = "#id")
    public Result<CropView> update(@PathVariable Long id, @Valid @RequestBody CropSaveCommand command) {
        return Result.ok(farmAppService.updateCrop(id, command));
    }

    /**
     * 上下架作物。
     *
     * @param id 作物主键
     * @param command 启用状态命令
     * @return 更新后的作物
     */
    @PostMapping("/{id}/enabled")
    @RequirePermission("sys:farm:crop:manage")
    @AuditLog(operation = "农庄作物上下架", type = OperateType.UPDATE, targetType = "fm_crop", targetId = "#id")
    public Result<CropView> changeEnabled(@PathVariable Long id,
                                          @Valid @RequestBody CropEnabledCommand command) {
        return Result.ok(farmAppService.changeEnabled(id, command.getEnabled()));
    }

    /**
     * 逻辑删除作物。
     *
     * @param id 作物主键
     * @return 成功响应
     */
    @DeleteMapping("/{id}")
    @RequirePermission("sys:farm:crop:manage")
    @AuditLog(operation = "删除农庄作物", type = OperateType.DELETE, targetType = "fm_crop", targetId = "#id")
    public Result<Void> delete(@PathVariable Long id) {
        farmAppService.deleteCrop(id);
        return Result.ok();
    }
}
