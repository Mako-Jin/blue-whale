package com.bluewhale.erp.hr.application.service;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.hr.application.command.HeadcountCreateCommand;
import com.bluewhale.erp.hr.application.command.HeadcountStatusCommand;
import com.bluewhale.erp.hr.application.command.HeadcountUpdateCommand;
import com.bluewhale.erp.hr.application.view.HeadcountView;
import com.bluewhale.erp.hr.domain.model.HrQuery;

/**
 * 人力编制应用服务。
 *
 * @author BlueWhale
 */
public interface HeadcountAppService {

    /**
     * 分页查询编制，附在职人数与空缺。
     *
     * @param query 查询条件
     * @return 编制分页
     */
    PageResult<HeadcountView> page(HrQuery query);

    /**
     * 建档编制（同组织同岗位唯一）。
     *
     * @param command 建档命令
     * @return 编制视图
     */
    HeadcountView create(HeadcountCreateCommand command);

    /**
     * 调整计划编制数与备注。
     *
     * @param id      主键
     * @param command 调整命令
     * @return 编制视图
     */
    HeadcountView update(Long id, HeadcountUpdateCommand command);

    /**
     * 切换编制启停状态。
     *
     * @param id      主键
     * @param command 状态命令
     * @return 编制视图
     */
    HeadcountView changeStatus(Long id, HeadcountStatusCommand command);
}
