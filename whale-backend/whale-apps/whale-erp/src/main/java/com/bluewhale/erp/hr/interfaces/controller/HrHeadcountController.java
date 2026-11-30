package com.bluewhale.erp.hr.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.common.audit.annotation.AuditLog;
import com.bluewhale.common.audit.enums.OperateType;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.core.result.Result;
import com.bluewhale.erp.hr.application.command.HeadcountCreateCommand;
import com.bluewhale.erp.hr.application.command.HeadcountStatusCommand;
import com.bluewhale.erp.hr.application.command.HeadcountUpdateCommand;
import com.bluewhale.erp.hr.application.service.HeadcountAppService;
import com.bluewhale.erp.hr.application.view.HeadcountView;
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
 * 人力编制接口：分页、建档、调整与启停。
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/erp/v{version}/hr/headcount", version = "1")
@RequiredArgsConstructor
public class HrHeadcountController {

    private final HeadcountAppService headcountAppService;

    /**
     * 编制分页。
     *
     * @param query    查询条件
     * @param current  后端风格页码
     * @param pageNum  前端风格页码
     * @param size     后端风格条数
     * @param pageSize 前端风格条数
     * @return 编制分页
     */
    @GetMapping("/page")
    @RequirePermission("sys:erp:hr:headcount:list")
    public Result<PageResult<HeadcountView>> page(
            @ModelAttribute HrQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(headcountAppService.page(query));
    }

    /**
     * 建档编制。
     *
     * @param command 建档命令
     * @return 编制视图
     */
    @PostMapping
    @RequirePermission("sys:erp:hr:headcount:edit")
    @AuditLog(operation = "编制建档", targetType = "erp_hr_headcount", type = OperateType.CREATE)
    public Result<HeadcountView> create(@Valid @RequestBody HeadcountCreateCommand command) {
        return Result.ok(headcountAppService.create(command));
    }

    /**
     * 调整计划编制数与备注。
     *
     * @param id      主键
     * @param command 调整命令
     * @return 编制视图
     */
    @PutMapping("/{id}")
    @RequirePermission("sys:erp:hr:headcount:edit")
    @AuditLog(operation = "编制调整", targetType = "erp_hr_headcount", type = OperateType.UPDATE)
    public Result<HeadcountView> update(@PathVariable("id") Long id,
                                        @Valid @RequestBody HeadcountUpdateCommand command) {
        return Result.ok(headcountAppService.update(id, command));
    }

    /**
     * 启停编制。
     *
     * @param id      主键
     * @param command 状态命令
     * @return 编制视图
     */
    @PostMapping("/{id}/status")
    @RequirePermission("sys:erp:hr:headcount:edit")
    @AuditLog(operation = "编制启停", targetType = "erp_hr_headcount", type = OperateType.UPDATE)
    public Result<HeadcountView> changeStatus(@PathVariable("id") Long id,
                                              @Valid @RequestBody HeadcountStatusCommand command) {
        return Result.ok(headcountAppService.changeStatus(id, command));
    }
}
