package com.bluewhale.erp.hr.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.common.audit.annotation.AuditLog;
import com.bluewhale.common.audit.enums.OperateType;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.core.result.Result;
import com.bluewhale.erp.hr.application.command.PositionCreateCommand;
import com.bluewhale.erp.hr.application.command.PositionStatusCommand;
import com.bluewhale.erp.hr.application.command.PositionUpdateCommand;
import com.bluewhale.erp.hr.application.service.PositionAppService;
import com.bluewhale.erp.hr.application.view.PositionView;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.interfaces.support.PageParams;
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

/**
 * 岗位职级接口：分页、建档、调整与启停。
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/erp/v{version}/hr/position", version = "1")
@RequiredArgsConstructor
public class HrPositionController {

    private final PositionAppService positionAppService;

    /**
     * 岗位分页。
     *
     * @param query    查询条件
     * @param current  后端风格页码
     * @param pageNum  前端风格页码
     * @param size     后端风格条数
     * @param pageSize 前端风格条数
     * @return 岗位分页
     */
    @GetMapping("/page")
    @RequirePermission("sys:erp:hr:position:list")
    public Result<PageResult<PositionView>> page(
            @ModelAttribute HrQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(positionAppService.page(query));
    }

    /**
     * 建档岗位。
     *
     * @param command 建档命令
     * @return 岗位视图
     */
    @PostMapping
    @RequirePermission("sys:erp:hr:position:edit")
    @AuditLog(operation = "岗位建档", targetType = "erp_hr_position", type = OperateType.CREATE)
    public Result<PositionView> create(@Valid @RequestBody PositionCreateCommand command) {
        return Result.ok(positionAppService.create(command));
    }

    /**
     * 调整岗位名称、职级、序列、组织与备注。
     *
     * @param id      主键
     * @param command 调整命令
     * @return 岗位视图
     */
    @PutMapping("/{id}")
    @RequirePermission("sys:erp:hr:position:edit")
    @AuditLog(operation = "岗位调整", targetType = "erp_hr_position", type = OperateType.UPDATE)
    public Result<PositionView> update(@PathVariable("id") Long id,
                                       @Valid @RequestBody PositionUpdateCommand command) {
        return Result.ok(positionAppService.update(id, command));
    }

    /**
     * 启停岗位。
     *
     * @param id      主键
     * @param command 状态命令
     * @return 岗位视图
     */
    @PostMapping("/{id}/status")
    @RequirePermission("sys:erp:hr:position:edit")
    @AuditLog(operation = "岗位启停", targetType = "erp_hr_position", type = OperateType.UPDATE)
    public Result<PositionView> changeStatus(@PathVariable("id") Long id,
                                             @Valid @RequestBody PositionStatusCommand command) {
        return Result.ok(positionAppService.changeStatus(id, command));
    }
}
