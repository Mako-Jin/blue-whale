package com.bluewhale.erp.finance.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.common.audit.annotation.AuditLog;
import com.bluewhale.common.audit.enums.OperateType;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.core.result.Result;
import com.bluewhale.erp.finance.application.command.AssetDepreciationCommand;
import com.bluewhale.erp.finance.application.command.AssetDisposalCommand;
import com.bluewhale.erp.finance.application.command.FixedAssetCreateCommand;
import com.bluewhale.erp.finance.application.command.FixedAssetUpdateCommand;
import com.bluewhale.erp.finance.application.service.AssetAppService;
import com.bluewhale.erp.finance.application.view.AssetDepreciationView;
import com.bluewhale.erp.finance.application.view.DepreciationRunView;
import com.bluewhale.erp.finance.application.view.FixedAssetView;
import com.bluewhale.erp.finance.domain.model.FixedAssetQuery;
import com.bluewhale.erp.interfaces.support.ErpUserContext;
import com.bluewhale.erp.interfaces.support.PageParams;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * 固定资产接口：卡片、折旧计提与处置。
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/erp/v{version}/finance/asset", version = "1")
@RequiredArgsConstructor
public class AssetController {

    private final AssetAppService assetAppService;

    /**
     * 资产分页。
     *
     * @param query    查询条件
     * @param current  后端风格页码
     * @param pageNum  前端风格页码
     * @param size     后端风格条数
     * @param pageSize 前端风格条数
     * @return 资产分页
     */
    @GetMapping("/page")
    @RequirePermission("sys:erp:asset:list")
    public Result<PageResult<FixedAssetView>> page(
            @ModelAttribute FixedAssetQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(assetAppService.page(query));
    }

    /**
     * 资产详情。
     *
     * @param id 资产主键
     * @return 资产视图
     */
    @GetMapping("/{id}")
    @RequirePermission("sys:erp:asset:list")
    public Result<FixedAssetView> detail(@PathVariable Long id) {
        return Result.ok(assetAppService.detail(id));
    }

    /**
     * 建卡。
     *
     * @param command 建卡命令
     * @param request 当前请求（取操作人）
     * @return 资产视图
     */
    @PostMapping
    @RequirePermission("sys:erp:asset:add")
    @AuditLog(operation = "新增固定资产", type = OperateType.CREATE, targetType = "erp_fin_asset")
    public Result<FixedAssetView> create(@Valid @RequestBody FixedAssetCreateCommand command,
                                         HttpServletRequest request) {
        return Result.ok(assetAppService.create(command, ErpUserContext.userId(request)));
    }

    /**
     * 修改资产基础信息。
     *
     * @param id      资产主键
     * @param command 修改命令
     * @return 资产视图
     */
    @PutMapping("/{id}")
    @RequirePermission("sys:erp:asset:edit")
    @AuditLog(operation = "修改固定资产", type = OperateType.UPDATE, targetType = "erp_fin_asset", targetId = "#id")
    public Result<FixedAssetView> update(@PathVariable Long id,
                                         @RequestBody FixedAssetUpdateCommand command) {
        return Result.ok(assetAppService.update(id, command));
    }

    /**
     * 按期间计提折旧。
     *
     * @param command 计提命令
     * @param request 当前请求（取操作人）
     * @return 计提结果
     */
    @PostMapping("/depreciate")
    @RequirePermission("sys:erp:asset:depreciate")
    @AuditLog(operation = "固定资产折旧计提", type = OperateType.UPDATE, targetType = "erp_fin_asset_depreciation")
    public Result<DepreciationRunView> depreciate(@Valid @RequestBody AssetDepreciationCommand command,
                                                  HttpServletRequest request) {
        return Result.ok(assetAppService.depreciate(command, ErpUserContext.userId(request)));
    }

    /**
     * 处置资产。
     *
     * @param id      资产主键
     * @param command 处置命令
     * @param request 当前请求（取操作人）
     * @return 资产视图
     */
    @PostMapping("/{id}/dispose")
    @RequirePermission("sys:erp:asset:dispose")
    @AuditLog(operation = "固定资产处置", type = OperateType.UPDATE, targetType = "erp_fin_asset", targetId = "#id")
    public Result<FixedAssetView> dispose(@PathVariable Long id,
                                          @Valid @RequestBody AssetDisposalCommand command,
                                          HttpServletRequest request) {
        return Result.ok(assetAppService.dispose(id, command, ErpUserContext.userId(request)));
    }

    /**
     * 资产折旧记录。
     *
     * @param id 资产主键
     * @return 折旧记录
     */
    @GetMapping("/{id}/depreciations")
    @RequirePermission("sys:erp:asset:list")
    public Result<List<AssetDepreciationView>> depreciations(@PathVariable Long id) {
        return Result.ok(assetAppService.depreciations(id));
    }
}
