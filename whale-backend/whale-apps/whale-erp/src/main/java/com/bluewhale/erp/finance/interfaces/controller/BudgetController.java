package com.bluewhale.erp.finance.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.common.audit.annotation.AuditLog;
import com.bluewhale.common.audit.enums.OperateType;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.core.result.Result;
import com.bluewhale.erp.finance.application.command.BudgetSaveCommand;
import com.bluewhale.erp.finance.application.service.BudgetAppService;
import com.bluewhale.erp.finance.application.view.BudgetExecutionView;
import com.bluewhale.erp.finance.application.view.BudgetView;
import com.bluewhale.erp.finance.domain.model.BudgetQuery;
import com.bluewhale.erp.interfaces.support.PageParams;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * 预算接口：预算编制与执行对比。
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/erp/v{version}/finance/budget", version = "1")
@RequiredArgsConstructor
public class BudgetController {

    private final BudgetAppService budgetAppService;

    /**
     * 预算分页。
     *
     * @param query    查询条件
     * @param current  后端风格页码
     * @param pageNum  前端风格页码
     * @param size     后端风格条数
     * @param pageSize 前端风格条数
     * @return 预算分页
     */
    @GetMapping("/page")
    @RequirePermission("sys:erp:budget:list")
    public Result<PageResult<BudgetView>> page(
            @ModelAttribute BudgetQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(budgetAppService.page(query));
    }

    /**
     * 保存预算（同期间 + 科目 + 部门已存在时更新金额）。
     *
     * @param command 保存命令
     * @return 预算视图
     */
    @PostMapping
    @RequirePermission("sys:erp:budget:edit")
    @AuditLog(operation = "预算编制保存", type = OperateType.UPDATE, targetType = "erp_fin_budget")
    public Result<BudgetView> save(@Valid @RequestBody BudgetSaveCommand command) {
        return Result.ok(budgetAppService.save(command));
    }

    /**
     * 期间预算执行对比。
     *
     * @param periodCode 期间 yyyyMM
     * @return 执行对比行
     */
    @GetMapping("/execution")
    @RequirePermission("sys:erp:budget:execution")
    public Result<List<BudgetExecutionView>> execution(@RequestParam("periodCode") String periodCode) {
        return Result.ok(budgetAppService.execution(periodCode));
    }
}
