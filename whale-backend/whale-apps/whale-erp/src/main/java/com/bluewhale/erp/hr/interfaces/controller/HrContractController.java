package com.bluewhale.erp.hr.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.common.audit.annotation.AuditLog;
import com.bluewhale.common.audit.enums.OperateType;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.core.result.Result;
import com.bluewhale.erp.hr.application.command.ContractCreateCommand;
import com.bluewhale.erp.hr.application.command.ContractRenewCommand;
import com.bluewhale.erp.hr.application.command.ContractTerminateCommand;
import com.bluewhale.erp.hr.application.service.ContractAppService;
import com.bluewhale.erp.hr.application.view.ContractView;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.interfaces.support.PageParams;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * 劳动合同接口：合同分页、到期提醒、录入、续签与终止。
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/erp/v{version}/hr/contract", version = "1")
@RequiredArgsConstructor
public class HrContractController {

    private final ContractAppService contractAppService;

    /**
     * 合同分页。
     *
     * @param query    查询条件
     * @param current  后端风格页码
     * @param pageNum  前端风格页码
     * @param size     后端风格条数
     * @param pageSize 前端风格条数
     * @return 合同分页
     */
    @GetMapping("/page")
    @RequirePermission("sys:erp:hr:contract:list")
    public Result<PageResult<ContractView>> page(
            @ModelAttribute HrQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(contractAppService.pageContracts(query));
    }

    /**
     * 到期提醒。
     *
     * @param days 提前天数，默认 30 天
     * @return 到期合同列表
     */
    @GetMapping("/expiring")
    @RequirePermission("sys:erp:hr:contract:list")
    public Result<List<ContractView>> expiring(
            @RequestParam(value = "days", defaultValue = "30") int days) {
        return Result.ok(contractAppService.listExpiring(days));
    }

    /**
     * 录入劳动合同。
     *
     * @param command 录入命令
     * @return 合同视图
     */
    @PostMapping
    @RequirePermission("sys:erp:hr:contract:edit")
    @AuditLog(operation = "劳动合同录入", targetType = "erp_hr_contract", type = OperateType.CREATE)
    public Result<ContractView> create(@Valid @RequestBody ContractCreateCommand command) {
        return Result.ok(contractAppService.createContract(command));
    }

    /**
     * 续签劳动合同。
     *
     * @param id      合同主键
     * @param command 续签命令
     * @return 合同视图
     */
    @PostMapping("/{id}/renew")
    @RequirePermission("sys:erp:hr:contract:edit")
    @AuditLog(operation = "劳动合同续签", targetType = "erp_hr_contract", type = OperateType.UPDATE)
    public Result<ContractView> renew(@PathVariable("id") Long id,
                                      @Valid @RequestBody ContractRenewCommand command) {
        return Result.ok(contractAppService.renewContract(id, command));
    }

    /**
     * 终止劳动合同。
     *
     * @param id      合同主键
     * @param command 终止命令
     * @return 合同视图
     */
    @PostMapping("/{id}/terminate")
    @RequirePermission("sys:erp:hr:contract:edit")
    @AuditLog(operation = "劳动合同终止", targetType = "erp_hr_contract", type = OperateType.UPDATE)
    public Result<ContractView> terminate(@PathVariable("id") Long id,
                                          @Valid @RequestBody ContractTerminateCommand command) {
        return Result.ok(contractAppService.terminateContract(id, command));
    }
}
