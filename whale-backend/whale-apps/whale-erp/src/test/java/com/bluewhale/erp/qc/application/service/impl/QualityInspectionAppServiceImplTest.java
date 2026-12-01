package com.bluewhale.erp.qc.application.service.impl;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.masterdata.domain.model.MasterDataStatus;
import com.bluewhale.erp.qc.application.command.InspectionCreateCommand;
import com.bluewhale.erp.qc.application.command.NcrCloseApprovalCommand;
import com.bluewhale.erp.qc.application.command.NcrCloseCommand;
import com.bluewhale.erp.qc.application.command.NcrCloseRequestCommand;
import com.bluewhale.erp.qc.application.command.NcrDisposeCommand;
import com.bluewhale.erp.qc.application.view.InspectionView;
import com.bluewhale.erp.qc.application.view.NcrView;
import com.bluewhale.erp.qc.application.view.SupplierQualityView;
import com.bluewhale.erp.qc.application.view.TraceabilityView;
import com.bluewhale.erp.qc.domain.model.InspectionItem;
import com.bluewhale.erp.qc.domain.model.InspectionOrder;
import com.bluewhale.erp.qc.domain.model.MeasuringTool;
import com.bluewhale.erp.qc.domain.model.Nonconformity;
import com.bluewhale.erp.qc.domain.model.QcQuery;
import com.bluewhale.erp.qc.domain.model.QcStatus;
import com.bluewhale.erp.qc.domain.model.QualityCost;
import com.bluewhale.erp.qc.domain.repository.InspectionRepository;
import com.bluewhale.erp.qc.domain.repository.MetrologyRepository;
import com.bluewhale.erp.qc.domain.repository.NcrRepository;
import com.bluewhale.erp.qc.domain.repository.QualityCostRepository;
import com.bluewhale.erp.scm.domain.port.ItemCatalog;
import com.bluewhale.erp.scm.domain.port.ItemSnapshot;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link QualityInspectionAppServiceImpl} 单元测试。
 *
 * @author BlueWhale
 */
class QualityInspectionAppServiceImplTest {

    private final InspectionRepository inspectionRepository = mock(InspectionRepository.class);

    private final NcrRepository ncrRepository = mock(NcrRepository.class);

    private final QualityCostRepository qualityCostRepository = mock(QualityCostRepository.class);

    private final MetrologyRepository metrologyRepository = mock(MetrologyRepository.class);

    private final ItemCatalog itemCatalog = mock(ItemCatalog.class);

    private final QualityInspectionAppServiceImpl service = new QualityInspectionAppServiceImpl(
            inspectionRepository, ncrRepository, qualityCostRepository, metrologyRepository, itemCatalog);

    @Test
    @DisplayName("新增检验单解析物料并生成单号")
    void shouldCreateInspection() {
        when(itemCatalog.findByCode("M001")).thenReturn(Optional.of(item()));
        when(inspectionRepository.nextOrderNo(any())).thenReturn("QC-20261104-0001");

        InspectionView view = service.createInspection(command());

        assertEquals("QC-20261104-0001", view.getOrderNo());
        assertEquals(QcStatus.INSPECTION_DRAFT, view.getStatus());
        assertEquals("M001", view.getItemCode());
        assertEquals(2, view.getItems().size());
        verify(inspectionRepository).insert(any(InspectionOrder.class));
    }

    @Test
    @DisplayName("填写 AQL 水平时建单自动计算抽样方案")
    void shouldApplyAqlSamplingOnCreate() {
        when(itemCatalog.findByCode("M001")).thenReturn(Optional.of(item()));
        when(inspectionRepository.nextOrderNo(any())).thenReturn("QC-20261104-0001");
        InspectionCreateCommand command = command();
        command.setAqlLevel(new BigDecimal("2.5"));

        InspectionView view = service.createInspection(command);

        assertEquals(0, new BigDecimal("2.5").compareTo(view.getAqlLevel()));
        assertEquals(3, view.getSampleSize());
        assertEquals(0, view.getAcceptNumber());
        assertEquals(1, view.getRejectNumber());
    }

    @Test
    @DisplayName("未填写 AQL 水平时抽样字段为空")
    void shouldClearSamplingWithoutAql() {
        when(itemCatalog.findByCode("M001")).thenReturn(Optional.of(item()));
        when(inspectionRepository.nextOrderNo(any())).thenReturn("QC-20261104-0001");

        InspectionView view = service.createInspection(command());

        assertEquals(null, view.getAqlLevel());
        assertEquals(null, view.getSampleSize());
        assertEquals(null, view.getAcceptNumber());
        assertEquals(null, view.getRejectNumber());
    }

    @Test
    @DisplayName("物料不存在时拒绝建单")
    void shouldRejectMissingItem() {
        when(itemCatalog.findByCode("M001")).thenReturn(Optional.empty());

        BizException exception = assertThrows(BizException.class, () -> service.createInspection(command()));

        assertEquals(ErpErrorCode.ITEM_INVALID, exception.getCode());
        verify(inspectionRepository, never()).insert(any(InspectionOrder.class));
    }

    @Test
    @DisplayName("量具校准过期时拒绝检验")
    void shouldRejectExpiredTool() {
        when(itemCatalog.findByCode("M001")).thenReturn(Optional.of(item()));
        when(metrologyRepository.findToolByNo("T001")).thenReturn(Optional.of(tool(false)));
        InspectionCreateCommand command = command();
        command.setToolNo("T001");

        BizException exception = assertThrows(BizException.class, () -> service.createInspection(command));

        assertEquals(ErpErrorCode.TOOL_EXPIRED, exception.getCode());
    }

    @Test
    @DisplayName("判定不合格自动生成不合格品单并回写")
    void shouldCreateNcrWhenFailed() {
        when(inspectionRepository.findById(1L)).thenReturn(Optional.of(inspection(QcStatus.RESULT_FAIL)));
        when(ncrRepository.findBySource(QcStatus.SOURCE_INSPECTION, "QC-20261104-0001")).thenReturn(Optional.empty());
        when(ncrRepository.nextNcrNo(any())).thenReturn("NCR-202611-0001");
        doAnswer(invocation -> {
            Nonconformity ncr = invocation.getArgument(0);
            ncr.setId(77L);
            return null;
        }).when(ncrRepository).insert(any(Nonconformity.class));

        InspectionView view = service.judgeInspection(1L);

        assertEquals(QcStatus.INSPECTION_FAILED, view.getStatus());
        assertEquals(77L, view.getNcrId());
        verify(ncrRepository).insert(any(Nonconformity.class));
        verify(inspectionRepository).update(any(InspectionOrder.class));
        verify(qualityCostRepository, never()).insert(any(QualityCost.class));
    }

    @Test
    @DisplayName("判定合格不生成不合格品单")
    void shouldNotCreateNcrWhenPassed() {
        when(inspectionRepository.findById(1L)).thenReturn(Optional.of(inspection(QcStatus.RESULT_PASS)));

        InspectionView view = service.judgeInspection(1L);

        assertEquals(QcStatus.INSPECTION_PASSED, view.getStatus());
        assertEquals(null, view.getNcrId());
        verify(ncrRepository, never()).insert(any(Nonconformity.class));
    }

    @Test
    @DisplayName("处置不合格品产生费用时自动登记质量成本")
    void shouldRegisterQualityCostOnDispose() {
        when(ncrRepository.findById(1L)).thenReturn(Optional.of(ncr()));
        when(qualityCostRepository.nextCostNo(any())).thenReturn("QCOST-202611-0001");

        service.disposeNcr(1L, disposeCommand());

        verify(ncrRepository).update(any(Nonconformity.class));
        verify(qualityCostRepository).insert(any(QualityCost.class));
    }

    @Test
    @DisplayName("处置无费用时不登记质量成本")
    void shouldSkipCostWhenZero() {
        when(ncrRepository.findById(1L)).thenReturn(Optional.of(ncr()));
        NcrDisposeCommand command = disposeCommand();
        command.setCostAmount(BigDecimal.ZERO);

        service.disposeNcr(1L, command);

        verify(qualityCostRepository, never()).insert(any(QualityCost.class));
    }

    @Test
    @DisplayName("处置透传 8D 原因分析与 CAPA")
    void shouldCarryAnalysisOnDispose() {
        when(ncrRepository.findById(1L)).thenReturn(Optional.of(ncr()));
        NcrDisposeCommand command = disposeCommand();
        command.setRootCause("刀具磨损");
        command.setResponsibility("机加工车间");
        command.setCorrectiveAction("更换刀具并首检");
        command.setPreventiveAction("刀具寿命台账预警");

        NcrView view = service.disposeNcr(1L, command);

        assertEquals("刀具磨损", view.getRootCause());
        assertEquals("机加工车间", view.getResponsibility());
        assertEquals("更换刀具并首检", view.getCorrectiveAction());
        assertEquals("刀具寿命台账预警", view.getPreventiveAction());
    }

    @Test
    @DisplayName("未完成原因分析时拒绝关闭不合格品单")
    void shouldRejectCloseWithoutAnalysis() {
        Nonconformity disposed = ncr();
        disposed.setDisposition(QcStatus.DISPOSITION_REWORK);
        disposed.setDisposeDate(LocalDate.of(2026, 11, 4));
        disposed.setStatus(QcStatus.NCR_DISPOSED);
        when(ncrRepository.findById(1L)).thenReturn(Optional.of(disposed));
        NcrCloseCommand command = new NcrCloseCommand();
        command.setCloseDate(LocalDate.of(2026, 11, 5));

        BizException exception = assertThrows(BizException.class, () -> service.closeNcr(1L, command));

        assertEquals(ErpErrorCode.QC_INVALID, exception.getCode());
        verify(ncrRepository, never()).update(any(Nonconformity.class));
    }

    @Test
    @DisplayName("不合格品不存在时返回 404")
    void shouldRejectMissingNcr() {
        when(ncrRepository.findById(9L)).thenReturn(Optional.empty());

        BizException exception = assertThrows(BizException.class,
                () -> service.disposeNcr(9L, disposeCommand()));

        assertEquals(ErpErrorCode.NCR_NOT_FOUND, exception.getCode());
    }

    @Test
    @DisplayName("分页查询返回总数与页码")
    void shouldPageInspections() {
        QcQuery query = new QcQuery();
        when(inspectionRepository.page(query)).thenReturn(List.of(inspection(QcStatus.RESULT_PASS)));
        when(inspectionRepository.count(query)).thenReturn(1L);

        assertEquals(1L, service.pageInspections(query).getTotal());
        assertFalse(service.pageInspections(query).getRecords().isEmpty());
    }

    @Test
    @DisplayName("供应商质量绩效按供应商汇总合格率与不合格数量，最差供应商优先")
    void shouldAggregateSupplierQuality() {
        LocalDate from = LocalDate.of(2026, 11, 1);
        LocalDate to = LocalDate.of(2026, 11, 30);
        when(inspectionRepository.listJudgedSupplierInspections(from, to)).thenReturn(List.of(
                supplierInspection("S1", QcStatus.INSPECTION_PASSED, "10", LocalDate.of(2026, 11, 4)),
                supplierInspection("S1", QcStatus.INSPECTION_FAILED, "5", LocalDate.of(2026, 11, 5)),
                supplierInspection("S2", QcStatus.INSPECTION_PASSED, "8", LocalDate.of(2026, 11, 3))));

        List<SupplierQualityView> views = service.listSupplierQuality(from, to);

        assertEquals(2, views.size());
        SupplierQualityView worst = views.get(0);
        assertEquals("S1", worst.getSupplierCode());
        assertEquals(2L, worst.getTotalInspections());
        assertEquals(1L, worst.getPassedInspections());
        assertEquals(1L, worst.getFailedInspections());
        assertEquals(new BigDecimal("50.00"), worst.getPassRate());
        assertEquals(new BigDecimal("15"), worst.getTotalQuantity());
        assertEquals(new BigDecimal("5"), worst.getFailedQuantity());
        assertEquals(LocalDate.of(2026, 11, 5), worst.getLastInspectDate());
        assertEquals("S2", views.get(1).getSupplierCode());
        assertEquals(new BigDecimal("100.00"), views.get(1).getPassRate());
    }

    @Test
    @DisplayName("供应商质量绩效忽略未登记供应商的检验单并透传日期范围")
    void shouldSkipInspectionsWithoutSupplier() {
        LocalDate from = LocalDate.of(2026, 11, 1);
        LocalDate to = LocalDate.of(2026, 11, 30);
        when(inspectionRepository.listJudgedSupplierInspections(from, to)).thenReturn(List.of(
                supplierInspection(null, QcStatus.INSPECTION_PASSED, "10", LocalDate.of(2026, 11, 4)),
                supplierInspection(" ", QcStatus.INSPECTION_FAILED, "2", LocalDate.of(2026, 11, 4)),
                supplierInspection("S3", QcStatus.INSPECTION_PASSED, "6", LocalDate.of(2026, 11, 6))));

        List<SupplierQualityView> views = service.listSupplierQuality(from, to);

        assertEquals(1, views.size());
        assertEquals("S3", views.get(0).getSupplierCode());
        verify(inspectionRepository).listJudgedSupplierInspections(from, to);
    }

    /**
     * 构造供应商检验单。
     *
     * @param supplierCode 供应商编码
     * @param status 检验单状态
     * @param quantity 送检数量
     * @param inspectDate 检验日期
     * @return 检验单
     */
    private InspectionOrder supplierInspection(String supplierCode, String status, String quantity,
                                               LocalDate inspectDate) {
        InspectionOrder order = new InspectionOrder();
        order.setSupplierCode(supplierCode);
        order.setStatus(status);
        order.setQuantity(new BigDecimal(quantity));
        order.setInspectDate(inspectDate);
        return order;
    }

    /**
     * 构造建单命令。
     *
     * @return 命令
     */
    private InspectionCreateCommand command() {
        InspectionCreateCommand command = new InspectionCreateCommand();
        command.setInspectionType(QcStatus.TYPE_IQC);
        command.setSourceType(QcStatus.SOURCE_PURCHASE_RECEIPT);
        command.setSourceNo("PR-001");
        command.setItemCode("M001");
        command.setQuantity(new BigDecimal("10"));
        command.setInspectDate(LocalDate.of(2026, 11, 4));
        InspectionCreateCommand.Item first = new InspectionCreateCommand.Item();
        first.setItemName("外观");
        InspectionCreateCommand.Item second = new InspectionCreateCommand.Item();
        second.setItemName("尺寸");
        command.setItems(List.of(first, second));
        return command;
    }

    /**
     * 构造处置命令。
     *
     * @return 命令
     */
    private NcrDisposeCommand disposeCommand() {
        NcrDisposeCommand command = new NcrDisposeCommand();
        command.setDisposition(QcStatus.DISPOSITION_REWORK);
        command.setDisposeDate(LocalDate.of(2026, 11, 4));
        command.setCostAmount(new BigDecimal("120"));
        return command;
    }

    @Test
    @DisplayName("按批次追溯汇总检验与不合格品并提示召回")
    void shouldTraceLotAndSuggestRecall() {
        InspectionOrder failed = inspection(QcStatus.RESULT_PASS);
        failed.setLotNo("LOT-001");
        failed.setStatus(QcStatus.INSPECTION_FAILED);
        InspectionOrder passed = inspection(QcStatus.RESULT_PASS);
        passed.setId(2L);
        passed.setOrderNo("QC-20261104-0002");
        passed.setLotNo("LOT-001");
        passed.setStatus(QcStatus.INSPECTION_PASSED);
        Nonconformity nonconformity = ncr();
        nonconformity.setLotNo("LOT-001");
        when(inspectionRepository.page(any())).thenReturn(List.of(failed, passed));
        when(ncrRepository.page(any())).thenReturn(List.of(nonconformity));

        TraceabilityView view = service.traceLot(" LOT-001 ");

        assertEquals("LOT-001", view.getLotNo());
        assertEquals(2, view.getInspectionCount());
        assertEquals(1, view.getFailedInspectionCount());
        assertEquals(1, view.getNcrCount());
        assertEquals(1, view.getOpenNcrCount());
        assertEquals(0, view.getNcrQuantity().compareTo(BigDecimal.ONE));
        assertTrue(view.isRecallRequired());
        assertEquals(2, view.getInspections().size());
        assertEquals(1, view.getNcrs().size());
    }

    @Test
    @DisplayName("全部合格且无待处置不合格品时不提示召回")
    void shouldNotSuggestRecallWhenAllPassed() {
        InspectionOrder passed = inspection(QcStatus.RESULT_PASS);
        passed.setLotNo("LOT-002");
        passed.setStatus(QcStatus.INSPECTION_PASSED);
        when(inspectionRepository.page(any())).thenReturn(List.of(passed));
        when(ncrRepository.page(any())).thenReturn(List.of());

        TraceabilityView view = service.traceLot("LOT-002");

        assertFalse(view.isRecallRequired());
        assertEquals(0, view.getFailedInspectionCount());
        assertEquals(0, view.getOpenNcrCount());
    }

    @Test
    @DisplayName("批次号为空拒绝追溯")
    void shouldRejectBlankLotNo() {
        BizException exception = assertThrows(BizException.class, () -> service.traceLot("  "));

        assertEquals(ErpErrorCode.QC_INVALID, exception.getCode());
    }

    /**
     * 构造物料快照。
     *
     * @return 物料快照
     */
    private ItemSnapshot item() {
        ItemSnapshot item = new ItemSnapshot();
        item.setId(11L);
        item.setCode("M001");
        item.setName("螺栓");
        item.setStatus(MasterDataStatus.ENABLED);
        return item;
    }

    /**
     * 构造量具。
     *
     * @param usable 是否可用
     * @return 量具
     */
    private MeasuringTool tool(boolean usable) {
        MeasuringTool tool = new MeasuringTool();
        tool.setId(5L);
        tool.setToolNo("T001");
        tool.setName("卡尺");
        tool.setCalibrationCycleMonths(12);
        tool.setNextCalibrationDate(usable ? LocalDate.of(2026, 12, 31) : LocalDate.of(2026, 10, 31));
        tool.setStatus(QcStatus.ENABLED);
        return tool;
    }

    /**
     * 构造检验单。
     *
     * @param secondResult 第二项结论
     * @return 检验单
     */
    private InspectionOrder inspection(String secondResult) {
        InspectionOrder order = new InspectionOrder();
        order.setId(1L);
        order.setOrderNo("QC-20261104-0001");
        order.setInspectionType(QcStatus.TYPE_IQC);
        order.setSourceType(QcStatus.SOURCE_PURCHASE_RECEIPT);
        order.setSourceNo("PR-001");
        order.setItemCode("M001");
        order.setItemName("螺栓");
        order.setQuantity(new BigDecimal("10"));
        order.setInspectedQuantity(BigDecimal.ZERO);
        order.setInspectDate(LocalDate.of(2026, 11, 4));
        order.setStatus(QcStatus.INSPECTION_INSPECTING);
        List<InspectionItem> items = new ArrayList<>();
        items.add(itemLine(1, QcStatus.RESULT_PASS));
        items.add(itemLine(2, secondResult));
        order.setItems(items);
        return order;
    }

    /**
     * 构造已录入检验项。
     *
     * @param lineNo 行号
     * @param result 结论
     * @return 检验项
     */
    private InspectionItem itemLine(int lineNo, String result) {
        InspectionItem item = new InspectionItem();
        item.setLineNo(lineNo);
        item.setItemName("项" + lineNo);
        item.setActualValue("实测");
        item.setResult(result);
        return item;
    }

    @Test
    @DisplayName("提交关闭审批并审批通过")
    void shouldRequestAndApproveNcrClose() {
        Nonconformity existing = ncr();
        existing.setStatus(QcStatus.NCR_DISPOSED);
        existing.setRootCause("刀具磨损");
        existing.setCorrectiveAction("更换刀具");
        when(ncrRepository.findById(1L)).thenReturn(Optional.of(existing));
        NcrCloseRequestCommand request = new NcrCloseRequestCommand();
        request.setRequestBy("张三");

        NcrView requested = service.requestNcrClose(1L, request);

        assertEquals(QcStatus.NCR_CLOSE_PENDING, requested.getStatus());
        assertEquals(QcStatus.APPROVAL_PENDING, requested.getCloseApprovalStatus());

        NcrCloseApprovalCommand approval = new NcrCloseApprovalCommand();
        approval.setApprover("李四");
        approval.setRemark("同意关闭");

        NcrView approved = service.approveNcrClose(1L, approval);

        assertEquals(QcStatus.NCR_CLOSED, approved.getStatus());
        assertEquals(QcStatus.APPROVAL_APPROVED, approved.getCloseApprovalStatus());
        assertEquals("李四", approved.getCloseApprovalBy());
    }

    @Test
    @DisplayName("驳回关闭审批后回到已处置")
    void shouldRejectNcrCloseRequest() {
        Nonconformity existing = ncr();
        existing.setStatus(QcStatus.NCR_CLOSE_PENDING);
        existing.setCloseApprovalStatus(QcStatus.APPROVAL_PENDING);
        when(ncrRepository.findById(1L)).thenReturn(Optional.of(existing));
        NcrCloseApprovalCommand approval = new NcrCloseApprovalCommand();
        approval.setApprover("李四");
        approval.setRemark("措施不充分");

        NcrView rejected = service.rejectNcrClose(1L, approval);

        assertEquals(QcStatus.NCR_DISPOSED, rejected.getStatus());
        assertEquals(QcStatus.APPROVAL_REJECTED, rejected.getCloseApprovalStatus());
    }

    /**
     * 构造不合格品单。
     *
     * @return 不合格品单
     */
    private Nonconformity ncr() {
        Nonconformity ncr = new Nonconformity();
        ncr.setId(1L);
        ncr.setNcrNo("NCR-202611-0001");
        ncr.setSourceType(QcStatus.SOURCE_INSPECTION);
        ncr.setSourceNo("QC-20261104-0001");
        ncr.setItemName("螺栓");
        ncr.setQuantity(BigDecimal.ONE);
        ncr.setDefectDesc("尺寸超差");
        ncr.setStatus(QcStatus.NCR_OPEN);
        ncr.setCostAmount(BigDecimal.ZERO);
        return ncr;
    }
}
