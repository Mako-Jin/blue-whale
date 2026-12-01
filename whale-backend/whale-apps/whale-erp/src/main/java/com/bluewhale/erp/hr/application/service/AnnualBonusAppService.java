package com.bluewhale.erp.hr.application.service;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.hr.application.command.AnnualBonusCreateCommand;
import com.bluewhale.erp.hr.application.command.BonusFromPerformanceCommand;
import com.bluewhale.erp.hr.application.view.AnnualBonusView;
import com.bluewhale.erp.hr.application.view.BonusGenerationView;
import com.bluewhale.erp.hr.domain.model.HrQuery;

/**
 * 年终奖应用服务。
 *
 * @author BlueWhale
 */
public interface AnnualBonusAppService {

    /**
     * 分页查询年终奖。
     *
     * @param query 查询条件
     * @return 年终奖分页
     */
    PageResult<AnnualBonusView> page(HrQuery query);

    /**
     * 建档年终奖并完成单独计税（员工 + 年度唯一）。
     *
     * @param command 建档命令
     * @return 年终奖
     */
    AnnualBonusView create(AnnualBonusCreateCommand command);

    /**
     * 发放年终奖并生成计提、发放凭证。
     *
     * @param id         主键
     * @param operatorId 操作人
     * @return 年终奖
     */
    AnnualBonusView pay(Long id, Long operatorId);

    /**
     * 取消未发放的年终奖。
     *
     * @param id 主键
     * @return 年终奖
     */
    AnnualBonusView cancel(Long id);

    /**
     * 按绩效周期汇总结果生成年终奖（基础金额 × 等级系数，重复跳过）。
     *
     * @param command 生成命令
     * @return 生成结果（含创建与跳过明细）
     */
    BonusGenerationView generateFromPerformance(BonusFromPerformanceCommand command);
}
