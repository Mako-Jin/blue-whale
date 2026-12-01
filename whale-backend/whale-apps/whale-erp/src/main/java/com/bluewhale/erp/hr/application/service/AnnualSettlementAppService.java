package com.bluewhale.erp.hr.application.service;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.hr.application.command.AnnualSettlementGenerateCommand;
import com.bluewhale.erp.hr.application.view.AnnualSettlementGenerationView;
import com.bluewhale.erp.hr.application.view.AnnualSettlementView;
import com.bluewhale.erp.hr.domain.model.HrQuery;

/**
 * 薪资年度汇算应用服务。
 *
 * @author BlueWhale
 */
public interface AnnualSettlementAppService {

    /**
     * 分页查询年度汇算。
     *
     * @param query 查询条件
     * @return 年度汇算分页
     */
    PageResult<AnnualSettlementView> page(HrQuery query);

    /**
     * 按纳税年度汇总已确认工资条生成汇算记录（重复跳过）。
     *
     * @param command 生成命令
     * @return 生成结果（含创建与跳过明细）
     */
    AnnualSettlementGenerationView generateFromYear(AnnualSettlementGenerateCommand command);

    /**
     * 确认年度汇算（仅草稿可确认）。
     *
     * @param id 主键
     * @return 年度汇算
     */
    AnnualSettlementView confirm(Long id);

    /**
     * 取消草稿年度汇算。
     *
     * @param id 主键
     * @return 年度汇算
     */
    AnnualSettlementView cancel(Long id);
}
