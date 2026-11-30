package com.bluewhale.erp.hr.application.service;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.hr.application.command.ContractCreateCommand;
import com.bluewhale.erp.hr.application.command.ContractRenewCommand;
import com.bluewhale.erp.hr.application.command.ContractTerminateCommand;
import com.bluewhale.erp.hr.application.view.ContractView;
import com.bluewhale.erp.hr.domain.model.HrQuery;

import java.util.List;

/**
 * 劳动合同应用服务：录入、续签、终止与到期提醒。
 *
 * @author BlueWhale
 */
public interface ContractAppService {

    /**
     * 合同分页。
     *
     * @param query 查询条件
     * @return 合同分页
     */
    PageResult<ContractView> pageContracts(HrQuery query);

    /**
     * 到期提醒：查询指定天数内到期且仍生效的合同。
     *
     * @param days 提前天数
     * @return 到期合同列表
     */
    List<ContractView> listExpiring(int days);

    /**
     * 录入劳动合同（合同编号冲突拒绝）。
     *
     * @param command 录入命令
     * @return 合同视图
     */
    ContractView createContract(ContractCreateCommand command);

    /**
     * 续签劳动合同。
     *
     * @param id      合同主键
     * @param command 续签命令
     * @return 合同视图
     */
    ContractView renewContract(Long id, ContractRenewCommand command);

    /**
     * 终止劳动合同。
     *
     * @param id      合同主键
     * @param command 终止命令
     * @return 合同视图
     */
    ContractView terminateContract(Long id, ContractTerminateCommand command);
}
