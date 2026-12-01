package com.bluewhale.erp.qc.application.service;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.qc.application.command.InspectionCreateCommand;
import com.bluewhale.erp.qc.application.command.InspectionRecordCommand;
import com.bluewhale.erp.qc.application.command.NcrCloseApprovalCommand;
import com.bluewhale.erp.qc.application.command.NcrCloseCommand;
import com.bluewhale.erp.qc.application.command.NcrCloseRequestCommand;
import com.bluewhale.erp.qc.application.command.NcrCreateCommand;
import com.bluewhale.erp.qc.application.command.NcrDisposeCommand;
import com.bluewhale.erp.qc.application.view.InspectionView;
import com.bluewhale.erp.qc.application.view.NcrView;
import com.bluewhale.erp.qc.application.view.QualityCostView;
import com.bluewhale.erp.qc.application.view.SupplierQualityView;
import com.bluewhale.erp.qc.application.view.TraceabilityView;
import com.bluewhale.erp.qc.domain.model.QcQuery;

import java.time.LocalDate;
import java.util.List;

/**
 * 质量检验与不合格品应用服务。
 *
 * @author BlueWhale
 */
public interface QualityInspectionAppService {

    /**
     * 分页查询检验单。
     *
     * @param query 查询条件
     * @return 检验单分页
     */
    PageResult<InspectionView> pageInspections(QcQuery query);

    /**
     * 检验单详情。
     *
     * @param id 主键
     * @return 检验单
     */
    InspectionView detailInspection(Long id);

    /**
     * 新增检验单。
     *
     * @param command 创建命令
     * @return 检验单
     */
    InspectionView createInspection(InspectionCreateCommand command);

    /**
     * 录入检验项。
     *
     * @param id 检验单主键
     * @param command 录入命令
     * @return 检验单
     */
    InspectionView recordInspection(Long id, InspectionRecordCommand command);

    /**
     * 判定检验单；不合格时自动生成不合格品单。
     *
     * @param id 检验单主键
     * @return 检验单
     */
    InspectionView judgeInspection(Long id);

    /**
     * 分页查询不合格品单。
     *
     * @param query 查询条件
     * @return 不合格品单分页
     */
    PageResult<NcrView> pageNcr(QcQuery query);

    /**
     * 手工登记不合格品单。
     *
     * @param command 创建命令
     * @return 不合格品单
     */
    NcrView createNcr(NcrCreateCommand command);

    /**
     * 处置不合格品单并登记质量成本。
     *
     * @param id 主键
     * @param command 处置命令
     * @return 不合格品单
     */
    NcrView disposeNcr(Long id, NcrDisposeCommand command);

    /**
     * 关闭不合格品单。
     *
     * @param id 主键
     * @param command 关闭命令
     * @return 不合格品单
     */
    NcrView closeNcr(Long id, NcrCloseCommand command);

    /**
     * 提交不合格品关闭审批。
     *
     * @param id 主键
     * @param command 申请命令
     * @return 不合格品单
     */
    NcrView requestNcrClose(Long id, NcrCloseRequestCommand command);

    /**
     * 审批通过不合格品关闭申请。
     *
     * @param id 主键
     * @param command 审批命令
     * @return 不合格品单
     */
    NcrView approveNcrClose(Long id, NcrCloseApprovalCommand command);

    /**
     * 驳回不合格品关闭申请。
     *
     * @param id 主键
     * @param command 审批命令
     * @return 不合格品单
     */
    NcrView rejectNcrClose(Long id, NcrCloseApprovalCommand command);

    /**
     * 分页查询质量成本。
     *
     * @param query 查询条件
     * @return 质量成本分页
     */
    PageResult<QualityCostView> pageQualityCost(QcQuery query);

    /**
     * 供应商质量绩效汇总：按供应商统计已判定检验单的合格率与数量。
     *
     * @param fromDate 检验日期起（含），可空
     * @param toDate 检验日期止（含），可空
     * @return 供应商绩效列表，合格率升序
     */
    List<SupplierQualityView> listSupplierQuality(LocalDate fromDate, LocalDate toDate);

    /**
     * 按批次号追溯检验与不合格品记录，并给出召回建议。
     *
     * @param lotNo 批次号
     * @return 追溯视图
     */
    TraceabilityView traceLot(String lotNo);
}
