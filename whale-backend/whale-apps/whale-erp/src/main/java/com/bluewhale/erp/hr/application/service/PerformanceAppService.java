package com.bluewhale.erp.hr.application.service;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.hr.application.command.AppraisalSaveCommand;
import com.bluewhale.erp.hr.application.command.KpiCreateCommand;
import com.bluewhale.erp.hr.application.command.PerformanceCycleCreateCommand;
import com.bluewhale.erp.hr.application.command.RaterWeightCommand;
import com.bluewhale.erp.hr.application.view.PerformanceCycleView;
import com.bluewhale.erp.hr.domain.model.HrQuery;

/**
 * 绩效管理应用服务。
 *
 * @author BlueWhale
 */
public interface PerformanceAppService {

    /**
     * 分页查询绩效周期。
     *
     * @param query 查询条件
     * @return 周期分页
     */
    PageResult<PerformanceCycleView> page(HrQuery query);

    /**
     * 周期详情（含指标与考核结果）。
     *
     * @param id 主键
     * @return 周期
     */
    PerformanceCycleView detail(Long id);

    /**
     * 新建绩效周期。
     *
     * @param command 创建命令
     * @return 周期
     */
    PerformanceCycleView create(PerformanceCycleCreateCommand command);

    /**
     * 新增指标（周期未关闭）。
     *
     * @param id 周期主键
     * @param command 指标命令
     * @return 周期
     */
    PerformanceCycleView addKpi(Long id, KpiCreateCommand command);

    /**
     * 录入考核结果（按周期 + 员工 + 指标 + 评估人 upsert，支持 360 多人评分）。
     *
     * @param id 周期主键
     * @param command 考核命令
     * @return 周期
     */
    PerformanceCycleView appraise(Long id, AppraisalSaveCommand command);

    /**
     * 配置 360 评估人权重（自评 / 上级 / 同事，合计 100）。
     *
     * @param id 周期主键
     * @param command 权重命令
     * @return 周期
     */
    PerformanceCycleView configureWeights(Long id, RaterWeightCommand command);

    /**
     * 汇总周期内员工绩效总分与等级（整体替换结果快照）。
     *
     * @param id 周期主键
     * @param operatorId 汇总人
     * @return 周期（含绩效结果）
     */
    PerformanceCycleView computeResults(Long id, Long operatorId);

    /**
     * 关闭周期。
     *
     * @param id 周期主键
     * @return 周期
     */
    PerformanceCycleView close(Long id);
}
