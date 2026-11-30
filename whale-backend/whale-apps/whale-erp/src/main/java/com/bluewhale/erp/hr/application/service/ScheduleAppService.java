package com.bluewhale.erp.hr.application.service;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.hr.application.command.ScheduleSaveCommand;
import com.bluewhale.erp.hr.application.view.ScheduleView;
import com.bluewhale.erp.hr.domain.model.HrQuery;

/**
 * 考勤排班应用服务。
 *
 * @author BlueWhale
 */
public interface ScheduleAppService {

    /**
     * 分页查询排班。
     *
     * @param query 查询条件
     * @return 排班分页
     */
    PageResult<ScheduleView> page(HrQuery query);

    /**
     * 保存排班（按员工 + 日期 upsert）。
     *
     * @param command 保存命令
     * @return 排班视图
     */
    ScheduleView save(ScheduleSaveCommand command);
}
