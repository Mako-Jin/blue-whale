package com.bluewhale.erp.finance.application.service;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.finance.application.command.BudgetSaveCommand;
import com.bluewhale.erp.finance.application.view.BudgetExecutionView;
import com.bluewhale.erp.finance.application.view.BudgetView;
import com.bluewhale.erp.finance.domain.model.BudgetQuery;

import java.util.List;

/**
 * 预算应用服务：预算编制与执行对比。
 *
 * @author BlueWhale
 */
public interface BudgetAppService {

    /**
     * 预算分页。
     *
     * @param query 查询条件
     * @return 预算分页
     */
    PageResult<BudgetView> page(BudgetQuery query);

    /**
     * 保存预算（同期间 + 科目 + 部门已存在时更新金额）。
     *
     * @param command 保存命令
     * @return 预算视图
     */
    BudgetView save(BudgetSaveCommand command);

    /**
     * 期间预算执行对比。
     *
     * @param periodCode 期间 yyyyMM
     * @return 执行对比行
     */
    List<BudgetExecutionView> execution(String periodCode);
}
