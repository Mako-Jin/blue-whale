package com.bluewhale.erp.hr.application.service;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.hr.application.command.PayrollItemCreateCommand;
import com.bluewhale.erp.hr.application.command.PayrollItemStatusCommand;
import com.bluewhale.erp.hr.application.view.PayrollItemView;
import com.bluewhale.erp.hr.domain.model.HrQuery;

/**
 * 自定义薪资项应用服务。
 *
 * @author BlueWhale
 */
public interface PayrollItemAppService {

    /**
     * 分页查询薪资项。
     *
     * @param query 查询条件
     * @return 薪资项分页
     */
    PageResult<PayrollItemView> page(HrQuery query);

    /**
     * 建档薪资项（编码租户内唯一）。
     *
     * @param command 建档命令
     * @return 薪资项
     */
    PayrollItemView create(PayrollItemCreateCommand command);

    /**
     * 切换薪资项启停状态。
     *
     * @param id      主键
     * @param command 状态命令
     * @return 薪资项
     */
    PayrollItemView changeStatus(Long id, PayrollItemStatusCommand command);
}
