package com.bluewhale.erp.hr.application.service;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.hr.application.command.ShiftCreateCommand;
import com.bluewhale.erp.hr.application.command.ShiftStatusCommand;
import com.bluewhale.erp.hr.application.view.ShiftView;
import com.bluewhale.erp.hr.domain.model.HrQuery;

/**
 * 考勤班次应用服务。
 *
 * @author BlueWhale
 */
public interface ShiftAppService {

    /**
     * 分页查询班次。
     *
     * @param query 查询条件
     * @return 班次分页
     */
    PageResult<ShiftView> page(HrQuery query);

    /**
     * 班次建档。
     *
     * @param command 建档命令
     * @return 班次视图
     */
    ShiftView create(ShiftCreateCommand command);

    /**
     * 切换班次启停状态。
     *
     * @param id      班次主键
     * @param command 状态命令
     * @return 班次视图
     */
    ShiftView changeStatus(Long id, ShiftStatusCommand command);
}
