package com.bluewhale.erp.qc.application.service.impl;

import com.bluewhale.common.core.query.PageQuery;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.masterdata.domain.model.MasterDataStatus;
import com.bluewhale.erp.qc.application.command.InspectionCreateCommand;
import com.bluewhale.erp.qc.application.command.InspectionRecordCommand;
import com.bluewhale.erp.qc.application.command.NcrCloseApprovalCommand;
import com.bluewhale.erp.qc.application.command.NcrCloseCommand;
import com.bluewhale.erp.qc.application.command.NcrCloseRequestCommand;
import com.bluewhale.erp.qc.application.command.NcrCreateCommand;
import com.bluewhale.erp.qc.application.command.NcrDisposeCommand;
import com.bluewhale.erp.qc.application.service.QualityInspectionAppService;
import com.bluewhale.erp.qc.application.view.InspectionView;
import com.bluewhale.erp.qc.application.view.NcrView;
import com.bluewhale.erp.qc.application.view.QualityCostView;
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
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 质量检验与不合格品应用服务实现。
 *
 * <p>检验单填写量具时校验校准有效期，过期量具拒绝检验；判定不合格时按「检验单号」
 * 幂等生成不合格品单并回写检验单；不合格品处置产生费用时自动登记质量成本。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class QualityInspectionAppServiceImpl implements QualityInspectionAppService {

    private final InspectionRepository inspectionRepository;

    private final NcrRepository ncrRepository;

    private final QualityCostRepository qualityCostRepository;

    private final MetrologyRepository metrologyRepository;

    private final ItemCatalog itemCatalog;

    @Override
    public PageResult<InspectionView> pageInspections(QcQuery query) {
        List<InspectionView> records = inspectionRepository.page(query).stream()
                .map(InspectionView::of).toList();
        return PageResult.of(records, inspectionRepository.count(query), query.getCurrent(), query.getSize());
    }

    @Override
    public InspectionView detailInspection(Long id) {
        return InspectionView.of(requireInspection(id));
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public InspectionView createInspection(InspectionCreateCommand command) {
        ItemSnapshot item = requireItem(command.getItemCode());
        InspectionOrder order = new InspectionOrder();
        order.setOrderNo(inspectionRepository.nextOrderNo(command.getInspectDate()));
        order.setInspectionType(command.getInspectionType());
        order.setSourceType(command.getSourceType() == null || command.getSourceType().isBlank()
                ? QcStatus.SOURCE_MANUAL : command.getSourceType());
        order.setSourceNo(command.getSourceNo());
        order.setItemId(item.getId());
        order.setItemCode(item.getCode());
        order.setItemName(item.getName());
        order.setLotNo(command.getLotNo());
        order.setQuantity(command.getQuantity());
        order.setInspectedQuantity(BigDecimal.ZERO);
        order.applySampling(command.getAqlLevel(), command.getQuantity());
        order.setSupplierCode(command.getSupplierCode());
        order.setStatus(QcStatus.INSPECTION_DRAFT);
        order.setInspector(command.getInspector());
        order.setInspectDate(command.getInspectDate());
        order.setRemark(command.getRemark());
        bindTool(order, command.getToolNo());
        List<InspectionItem> items = new ArrayList<>();
        int lineNo = 1;
        for (InspectionCreateCommand.Item source : command.getItems()) {
            InspectionItem itemLine = new InspectionItem();
            itemLine.setLineNo(lineNo++);
            itemLine.setItemName(source.getItemName());
            itemLine.setStandardValue(source.getStandardValue());
            items.add(itemLine);
        }
        order.setItems(items);
        order.validateForCreate();
        inspectionRepository.insert(order);
        return InspectionView.of(order);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public InspectionView recordInspection(Long id, InspectionRecordCommand command) {
        InspectionOrder order = requireInspection(id);
        for (InspectionRecordCommand.Line source : command.getLines()) {
            InspectionItem item = new InspectionItem();
            item.setLineNo(source.getLineNo());
            item.setActualValue(source.getActualValue());
            item.setResult(source.getResult());
            item.setRemark(source.getRemark());
            order.record(item);
        }
        inspectionRepository.update(order);
        return InspectionView.of(order);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public InspectionView judgeInspection(Long id) {
        InspectionOrder order = requireInspection(id);
        boolean passed = order.judge();
        if (!passed) {
            Nonconformity nonconformity = createNonconformity(order);
            order.markNonconformity(nonconformity.getId());
        }
        inspectionRepository.update(order);
        return InspectionView.of(order);
    }

    @Override
    public PageResult<NcrView> pageNcr(QcQuery query) {
        List<NcrView> records = ncrRepository.page(query).stream().map(NcrView::of).toList();
        return PageResult.of(records, ncrRepository.count(query), query.getCurrent(), query.getSize());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public NcrView createNcr(NcrCreateCommand command) {
        String sourceType = command.getSourceType() == null || command.getSourceType().isBlank()
                ? QcStatus.SOURCE_MANUAL : command.getSourceType();
        if (ncrRepository.findBySource(sourceType, command.getSourceNo()).isPresent()) {
            throw ErpErrorCode.exception(ErpErrorCode.NCR_ALREADY_EXISTS);
        }
        Nonconformity nonconformity = new Nonconformity();
        nonconformity.setNcrNo(ncrRepository.nextNcrNo(LocalDate.now()));
        nonconformity.setSourceType(sourceType);
        nonconformity.setSourceNo(command.getSourceNo());
        nonconformity.setItemName(command.getItemName());
        nonconformity.setLotNo(command.getLotNo());
        nonconformity.setQuantity(command.getQuantity());
        nonconformity.setDefectDesc(command.getDefectDesc());
        nonconformity.setStatus(QcStatus.NCR_OPEN);
        nonconformity.setCostAmount(BigDecimal.ZERO);
        nonconformity.setRemark(command.getRemark());
        nonconformity.validateForCreate();
        ncrRepository.insert(nonconformity);
        return NcrView.of(nonconformity);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public NcrView disposeNcr(Long id, NcrDisposeCommand command) {
        Nonconformity nonconformity = requireNcr(id);
        Nonconformity.Analysis analysis = new Nonconformity.Analysis(command.getRootCause(),
                command.getResponsibility(), command.getCorrectiveAction(), command.getPreventiveAction());
        nonconformity.dispose(command.getDisposition(), command.getDisposeDate(),
                command.getCostAmount(), command.getRemark(), analysis);
        ncrRepository.update(nonconformity);
        if (nonconformity.costRequired()) {
            registerQualityCost(nonconformity);
        }
        return NcrView.of(nonconformity);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public NcrView closeNcr(Long id, NcrCloseCommand command) {
        Nonconformity nonconformity = requireNcr(id);
        nonconformity.close(command.getCloseDate(), command.getRemark());
        ncrRepository.update(nonconformity);
        return NcrView.of(nonconformity);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public NcrView requestNcrClose(Long id, NcrCloseRequestCommand command) {
        Nonconformity nonconformity = requireNcr(id);
        nonconformity.requestClose(command.getRequestBy(), command.getRemark(), LocalDateTime.now());
        ncrRepository.update(nonconformity);
        return NcrView.of(nonconformity);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public NcrView approveNcrClose(Long id, NcrCloseApprovalCommand command) {
        Nonconformity nonconformity = requireNcr(id);
        nonconformity.approveClose(command.getApprover(), command.getRemark(),
                LocalDateTime.now(), LocalDate.now());
        ncrRepository.update(nonconformity);
        return NcrView.of(nonconformity);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public NcrView rejectNcrClose(Long id, NcrCloseApprovalCommand command) {
        Nonconformity nonconformity = requireNcr(id);
        nonconformity.rejectClose(command.getApprover(), command.getRemark(), LocalDateTime.now());
        ncrRepository.update(nonconformity);
        return NcrView.of(nonconformity);
    }

    @Override
    public PageResult<QualityCostView> pageQualityCost(QcQuery query) {
        List<QualityCostView> records = qualityCostRepository.page(query).stream()
                .map(QualityCostView::of).toList();
        return PageResult.of(records, qualityCostRepository.count(query), query.getCurrent(), query.getSize());
    }

    @Override
    public List<SupplierQualityView> listSupplierQuality(LocalDate fromDate, LocalDate toDate) {
        Map<String, SupplierAccumulator> accumulators = new LinkedHashMap<>();
        for (InspectionOrder order : inspectionRepository.listJudgedSupplierInspections(fromDate, toDate)) {
            String supplierCode = order.getSupplierCode();
            if (supplierCode == null || supplierCode.isBlank()) {
                continue;
            }
            accumulators.computeIfAbsent(supplierCode, SupplierAccumulator::new).accept(order);
        }
        return accumulators.values().stream()
                .map(SupplierAccumulator::toView)
                .sorted(Comparator.comparing(SupplierQualityView::getPassRate)
                        .thenComparing(SupplierQualityView::getTotalInspections, Comparator.reverseOrder())
                        .thenComparing(SupplierQualityView::getSupplierCode))
                .toList();
    }

    @Override
    public TraceabilityView traceLot(String lotNo) {
        if (lotNo == null || lotNo.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "批次号不能为空");
        }
        String normalizedLotNo = lotNo.trim();
        QcQuery query = new QcQuery();
        query.setLotNo(normalizedLotNo);
        query.setCurrent(1L);
        query.setSize(PageQuery.MAX_PAGE_SIZE);
        List<InspectionOrder> orders = inspectionRepository.page(query);
        List<Nonconformity> nonconformities = ncrRepository.page(query);
        TraceabilityView view = new TraceabilityView();
        view.setLotNo(normalizedLotNo);
        view.setInspectionCount(orders.size());
        view.setInspections(orders.stream().map(InspectionView::of).toList());
        view.setNcrCount(nonconformities.size());
        view.setNcrs(nonconformities.stream().map(NcrView::of).toList());
        int failed = 0;
        for (InspectionOrder order : orders) {
            if (QcStatus.INSPECTION_FAILED.equals(order.getStatus())) {
                failed++;
            }
        }
        int open = 0;
        BigDecimal quantity = BigDecimal.ZERO;
        for (Nonconformity nonconformity : nonconformities) {
            if (QcStatus.NCR_OPEN.equals(nonconformity.getStatus())) {
                open++;
            }
            if (nonconformity.getQuantity() != null) {
                quantity = quantity.add(nonconformity.getQuantity());
            }
        }
        view.setFailedInspectionCount(failed);
        view.setOpenNcrCount(open);
        view.setNcrQuantity(quantity);
        view.setRecallRequired(failed > 0 || open > 0);
        return view;
    }

    /**
     * 判定不合格时生成不合格品单，按来源幂等复用已有单据。
     *
     * @param order 检验单
     * @return 不合格品单
     */
    private Nonconformity createNonconformity(InspectionOrder order) {
        return ncrRepository.findBySource(QcStatus.SOURCE_INSPECTION, order.getOrderNo()).orElseGet(() -> {
            Nonconformity nonconformity = new Nonconformity();
            nonconformity.setNcrNo(ncrRepository.nextNcrNo(order.getInspectDate()));
            nonconformity.setSourceType(QcStatus.SOURCE_INSPECTION);
            nonconformity.setSourceNo(order.getOrderNo());
            nonconformity.setItemId(order.getItemId());
            nonconformity.setItemName(order.getItemName());
            nonconformity.setLotNo(order.getLotNo());
            nonconformity.setQuantity(order.getQuantity());
            nonconformity.setDefectDesc("检验单 " + order.getOrderNo() + " 判定不合格");
            nonconformity.setStatus(QcStatus.NCR_OPEN);
            nonconformity.setCostAmount(BigDecimal.ZERO);
            nonconformity.validateForCreate();
            ncrRepository.insert(nonconformity);
            return nonconformity;
        });
    }

    /**
     * 登记不合格品处置产生的质量成本。
     *
     * @param nonconformity 不合格品单
     */
    private void registerQualityCost(Nonconformity nonconformity) {
        QualityCost cost = new QualityCost();
        cost.setCostNo(qualityCostRepository.nextCostNo(nonconformity.getDisposeDate()));
        cost.setSourceType(QcStatus.SOURCE_NCR);
        cost.setSourceNo(nonconformity.getNcrNo());
        cost.setCostType(nonconformity.costType());
        cost.setAmount(nonconformity.getCostAmount());
        cost.setCostDate(nonconformity.getDisposeDate());
        cost.setRemark("不合格品处置：" + nonconformity.getDisposition());
        cost.validateForCreate();
        qualityCostRepository.insert(cost);
    }

    /**
     * 绑定并校验量具：必须存在、启用且校准未过期。
     *
     * @param order 检验单
     * @param toolNo 量具编号
     */
    private void bindTool(InspectionOrder order, String toolNo) {
        if (toolNo == null || toolNo.isBlank()) {
            return;
        }
        MeasuringTool tool = metrologyRepository.findToolByNo(toolNo)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.TOOL_NOT_FOUND, "量具 " + toolNo + " 不存在"));
        if (!tool.usableOn(order.getInspectDate())) {
            throw ErpErrorCode.exception(ErpErrorCode.TOOL_EXPIRED, "量具 " + toolNo + " 校准已过期或已停用");
        }
        order.setToolId(tool.getId());
        order.setToolNo(tool.getToolNo());
    }

    /**
     * 查询检验单，不存在按 404 处理。
     *
     * @param id 主键
     * @return 检验单
     */
    private InspectionOrder requireInspection(Long id) {
        return inspectionRepository.findById(id)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.INSPECTION_NOT_FOUND));
    }

    /**
     * 查询不合格品单，不存在按 404 处理。
     *
     * @param id 主键
     * @return 不合格品单
     */
    private Nonconformity requireNcr(Long id) {
        return ncrRepository.findById(id)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.NCR_NOT_FOUND));
    }

    /**
     * 校验物料存在且启用。
     *
     * @param itemCode 物料编码
     * @return 物料快照
     */
    private ItemSnapshot requireItem(String itemCode) {
        ItemSnapshot item = itemCatalog.findByCode(itemCode)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.ITEM_INVALID, "物料 " + itemCode + " 不存在"));
        if (!MasterDataStatus.ENABLED.equals(item.getStatus())) {
            throw ErpErrorCode.exception(ErpErrorCode.ITEM_INVALID, "物料 " + item.getCode() + " 已停用");
        }
        return item;
    }

    /**
     * 供应商质量绩效累加器：按供应商汇总检验单数、合格率与不合格数量。
     */
    private static final class SupplierAccumulator {

        /** 供应商编码 */
        private final String supplierCode;

        /** 检验单总数 */
        private long totalInspections;

        /** 合格检验单数 */
        private long passedInspections;

        /** 不合格检验单数 */
        private long failedInspections;

        /** 送检数量合计 */
        private BigDecimal totalQuantity = BigDecimal.ZERO;

        /** 不合格送检数量合计 */
        private BigDecimal failedQuantity = BigDecimal.ZERO;

        /** 最近检验日期 */
        private LocalDate lastInspectDate;

        /**
         * 构造累加器。
         *
         * @param supplierCode 供应商编码
         */
        private SupplierAccumulator(String supplierCode) {
            this.supplierCode = supplierCode;
        }

        /**
         * 累加一张已判定检验单。
         *
         * @param order 检验单
         */
        private void accept(InspectionOrder order) {
            totalInspections++;
            BigDecimal quantity = order.getQuantity() == null ? BigDecimal.ZERO : order.getQuantity();
            totalQuantity = totalQuantity.add(quantity);
            if (QcStatus.INSPECTION_PASSED.equals(order.getStatus())) {
                passedInspections++;
            } else {
                failedInspections++;
                failedQuantity = failedQuantity.add(quantity);
            }
            if (order.getInspectDate() != null
                    && (lastInspectDate == null || order.getInspectDate().isAfter(lastInspectDate))) {
                lastInspectDate = order.getInspectDate();
            }
        }

        /**
         * 生成供应商质量绩效视图。
         *
         * @return 视图
         */
        private SupplierQualityView toView() {
            SupplierQualityView view = new SupplierQualityView();
            view.setSupplierCode(supplierCode);
            view.setTotalInspections(totalInspections);
            view.setPassedInspections(passedInspections);
            view.setFailedInspections(failedInspections);
            view.setPassRate(BigDecimal.valueOf(passedInspections * 100L)
                    .divide(BigDecimal.valueOf(totalInspections), 2, RoundingMode.HALF_UP));
            view.setTotalQuantity(totalQuantity);
            view.setFailedQuantity(failedQuantity);
            view.setLastInspectDate(lastInspectDate);
            return view;
        }
    }
}
