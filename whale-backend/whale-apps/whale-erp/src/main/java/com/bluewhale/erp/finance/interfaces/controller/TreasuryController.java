package com.bluewhale.erp.finance.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.common.audit.annotation.AuditLog;
import com.bluewhale.common.audit.enums.OperateType;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.core.result.Result;
import com.bluewhale.erp.finance.application.command.BankAccountSaveCommand;
import com.bluewhale.erp.finance.application.command.BankAccountStatusCommand;
import com.bluewhale.erp.finance.application.command.FundPlanSaveCommand;
import com.bluewhale.erp.finance.application.service.TreasuryAppService;
import com.bluewhale.erp.finance.application.view.BankAccountView;
import com.bluewhale.erp.finance.application.view.CashFlowView;
import com.bluewhale.erp.finance.application.view.FundPlanView;
import com.bluewhale.erp.finance.domain.model.BankAccountQuery;
import com.bluewhale.erp.finance.domain.model.FundPlanQuery;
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

/**
 * 资金管理接口：银行账户、资金计划与现金流预测。
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/erp/v{version}/finance/treasury", version = "1")
@RequiredArgsConstructor
public class TreasuryController {

    private final TreasuryAppService treasuryAppService;

    /**
     * 银行账户分页。
     *
     * @param query    查询条件
     * @param current  后端风格页码
     * @param pageNum  前端风格页码
     * @param size     后端风格条数
     * @param pageSize 前端风格条数
     * @return 银行账户分页
     */
    @GetMapping("/bank-account/page")
    @RequirePermission("sys:erp:treasury:bank:list")
    public Result<PageResult<BankAccountView>> bankAccountPage(
            @ModelAttribute BankAccountQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(treasuryAppService.pageBankAccounts(query));
    }

    /**
     * 新增银行账户。
     *
     * @param command 新增命令
     * @return 银行账户视图
     */
    @PostMapping("/bank-account")
    @RequirePermission("sys:erp:treasury:bank:edit")
    @AuditLog(operation = "银行账户新增", type = OperateType.CREATE, targetType = "erp_fin_bank_account")
    public Result<BankAccountView> createBankAccount(@Valid @RequestBody BankAccountSaveCommand command) {
        return Result.ok(treasuryAppService.saveBankAccount(command));
    }

    /**
     * 变更银行账户状态。
     *
     * @param id      银行账户主键
     * @param command 状态命令
     * @return 银行账户视图
     */
    @PostMapping("/bank-account/{id}/status")
    @RequirePermission("sys:erp:treasury:bank:edit")
    @AuditLog(operation = "银行账户启停", type = OperateType.UPDATE, targetType = "erp_fin_bank_account")
    public Result<BankAccountView> changeBankAccountStatus(@PathVariable("id") Long id,
                                                           @Valid @RequestBody BankAccountStatusCommand command) {
        return Result.ok(treasuryAppService.changeBankAccountStatus(id, command.getStatus()));
    }

    /**
     * 资金计划分页。
     *
     * @param query    查询条件
     * @param current  后端风格页码
     * @param pageNum  前端风格页码
     * @param size     后端风格条数
     * @param pageSize 前端风格条数
     * @return 资金计划分页
     */
    @GetMapping("/fund-plan/page")
    @RequirePermission("sys:erp:treasury:plan:list")
    public Result<PageResult<FundPlanView>> fundPlanPage(
            @ModelAttribute FundPlanQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(treasuryAppService.pageFundPlans(query));
    }

    /**
     * 保存资金计划（同期间 + 账户 + 方向 + 类别已存在时更新金额）。
     *
     * @param command 保存命令
     * @return 资金计划视图
     */
    @PostMapping("/fund-plan")
    @RequirePermission("sys:erp:treasury:plan:edit")
    @AuditLog(operation = "资金计划保存", type = OperateType.UPDATE, targetType = "erp_fin_fund_plan")
    public Result<FundPlanView> saveFundPlan(@Valid @RequestBody FundPlanSaveCommand command) {
        return Result.ok(treasuryAppService.saveFundPlan(command));
    }

    /**
     * 期间现金流预测。
     *
     * @param periodCode 期间 yyyyMM
     * @return 现金流预测
     */
    @GetMapping("/cash-flow")
    @RequirePermission("sys:erp:treasury:cash-flow")
    public Result<CashFlowView> cashFlow(@RequestParam("periodCode") String periodCode) {
        return Result.ok(treasuryAppService.cashFlow(periodCode));
    }
}
