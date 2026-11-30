package com.bluewhale.erp.finance.application.service;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.finance.application.command.BankAccountSaveCommand;
import com.bluewhale.erp.finance.application.command.FundPlanSaveCommand;
import com.bluewhale.erp.finance.application.view.BankAccountView;
import com.bluewhale.erp.finance.application.view.CashFlowView;
import com.bluewhale.erp.finance.application.view.FundPlanView;
import com.bluewhale.erp.finance.domain.model.BankAccountQuery;
import com.bluewhale.erp.finance.domain.model.FundPlanQuery;

/**
 * 资金管理应用服务：银行账户、资金计划与现金流预测。
 *
 * @author BlueWhale
 */
public interface TreasuryAppService {

    /**
     * 银行账户分页。
     *
     * @param query 查询条件
     * @return 银行账户分页
     */
    PageResult<BankAccountView> pageBankAccounts(BankAccountQuery query);

    /**
     * 新增银行账户。
     *
     * @param command 新增命令
     * @return 银行账户视图
     */
    BankAccountView saveBankAccount(BankAccountSaveCommand command);

    /**
     * 变更银行账户状态（启用/停用）。
     *
     * @param id     银行账户主键
     * @param status 目标状态
     * @return 银行账户视图
     */
    BankAccountView changeBankAccountStatus(Long id, String status);

    /**
     * 资金计划分页。
     *
     * @param query 查询条件
     * @return 资金计划分页
     */
    PageResult<FundPlanView> pageFundPlans(FundPlanQuery query);

    /**
     * 保存资金计划（同期间+账户+方向+类别已存在时更新金额）。
     *
     * @param command 保存命令
     * @return 资金计划视图
     */
    FundPlanView saveFundPlan(FundPlanSaveCommand command);

    /**
     * 期间现金流预测（只读汇总）。
     *
     * @param periodCode 期间 yyyyMM
     * @return 现金流预测
     */
    CashFlowView cashFlow(String periodCode);
}
