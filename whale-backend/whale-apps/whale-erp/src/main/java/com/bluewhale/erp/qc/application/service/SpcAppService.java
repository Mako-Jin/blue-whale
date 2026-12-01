package com.bluewhale.erp.qc.application.service;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.qc.application.command.SpcSampleBatchCommand;
import com.bluewhale.erp.qc.application.view.SpcCapabilityView;
import com.bluewhale.erp.qc.application.view.SpcSampleView;
import com.bluewhale.erp.qc.domain.model.QcQuery;

import java.util.List;

/**
 * SPC 过程能力应用服务。
 *
 * @author BlueWhale
 */
public interface SpcAppService {

    /**
     * 分页查询 SPC 样本。
     *
     * @param query 查询条件
     * @return 样本分页
     */
    PageResult<SpcSampleView> pageSamples(QcQuery query);

    /**
     * 批量录入 SPC 样本。
     *
     * @param command 批量录入命令
     * @return 已入库样本
     */
    List<SpcSampleView> recordSamples(SpcSampleBatchCommand command);

    /**
     * 过程能力汇总：按「物料 + 质量特性 + 设备/工序」分组计算 Cp / Cpk。
     *
     * @param query 查询条件（日期区间默认近 90 天）
     * @return 过程能力列表，Cpk 升序（无法计算排最后）
     */
    List<SpcCapabilityView> capability(QcQuery query);
}
