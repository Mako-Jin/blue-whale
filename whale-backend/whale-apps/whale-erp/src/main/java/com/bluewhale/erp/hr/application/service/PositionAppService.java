package com.bluewhale.erp.hr.application.service;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.hr.application.command.PositionCreateCommand;
import com.bluewhale.erp.hr.application.command.PositionStatusCommand;
import com.bluewhale.erp.hr.application.command.PositionUpdateCommand;
import com.bluewhale.erp.hr.application.view.PositionView;
import com.bluewhale.erp.hr.domain.model.HrQuery;

/**
 * 岗位职级应用服务。
 *
 * @author BlueWhale
 */
public interface PositionAppService {

    /**
     * 分页查询岗位。
     *
     * @param query 查询条件
     * @return 岗位分页
     */
    PageResult<PositionView> page(HrQuery query);

    /**
     * 建档岗位（编码租户内唯一）。
     *
     * @param command 建档命令
     * @return 岗位视图
     */
    PositionView create(PositionCreateCommand command);

    /**
     * 调整岗位名称、职级、序列、组织与备注。
     *
     * @param id      主键
     * @param command 调整命令
     * @return 岗位视图
     */
    PositionView update(Long id, PositionUpdateCommand command);

    /**
     * 切换岗位启停状态。
     *
     * @param id      主键
     * @param command 状态命令
     * @return 岗位视图
     */
    PositionView changeStatus(Long id, PositionStatusCommand command);
}
