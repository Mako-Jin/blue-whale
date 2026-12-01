package com.bluewhale.erp.hr.application.service;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.hr.application.command.SalaryAdjustmentFromPerformanceCommand;
import com.bluewhale.erp.hr.application.view.SalaryAdjustmentGenerationView;
import com.bluewhale.erp.hr.application.view.SalaryAdjustmentView;
import com.bluewhale.erp.hr.domain.model.HrQuery;

/**
 * 绩效联动调薪应用服务。
 *
 * @author BlueWhale
 */
public interface SalaryAdjustmentAppService {

    /**
     * 分页查询调薪建议。
     *
     * @param query 查询条件
     * @return 调薪建议分页
     */
    PageResult<SalaryAdjustmentView> page(HrQuery query);

    /**
     * 按绩效周期汇总结果生成调薪建议（调薪前基本工资 × 等级比例，重复跳过）。
     *
     * @param command 生成命令
     * @return 生成结果（含创建与跳过明细）
     */
    SalaryAdjustmentGenerationView generateFromPerformance(SalaryAdjustmentFromPerformanceCommand command);

    /**
     * 调薪建议生效并回写员工月基本工资。
     *
     * @param id 主键
     * @return 调薪建议
     */
    SalaryAdjustmentView effective(Long id);

    /**
     * 取消草稿调薪建议。
     *
     * @param id 主键
     * @return 调薪建议
     */
    SalaryAdjustmentView cancel(Long id);
}
