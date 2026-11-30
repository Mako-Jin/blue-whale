package com.bluewhale.erp.hr.application.service;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.hr.application.command.SpecialDeductionCreateCommand;
import com.bluewhale.erp.hr.application.command.SpecialDeductionStatusCommand;
import com.bluewhale.erp.hr.application.view.SpecialDeductionView;
import com.bluewhale.erp.hr.domain.model.HrQuery;

/**
 * 专项附加扣除应用服务。
 *
 * @author BlueWhale
 */
public interface SpecialDeductionAppService {

    /**
     * 分页查询扣除配置。
     *
     * @param query 查询条件
     * @return 扣除配置分页
     */
    PageResult<SpecialDeductionView> page(HrQuery query);

    /**
     * 建档扣除配置（员工 + 类型唯一）。
     *
     * @param command 建档命令
     * @return 扣除配置
     */
    SpecialDeductionView create(SpecialDeductionCreateCommand command);

    /**
     * 切换扣除配置启停状态。
     *
     * @param id      主键
     * @param command 状态命令
     * @return 扣除配置
     */
    SpecialDeductionView changeStatus(Long id, SpecialDeductionStatusCommand command);
}
