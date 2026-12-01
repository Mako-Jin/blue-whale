package com.bluewhale.erp.qc.application.service.impl;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.qc.application.command.EquipmentCheckSaveCommand;
import com.bluewhale.erp.qc.application.command.EquipmentSaveCommand;
import com.bluewhale.erp.qc.application.command.MaintenanceCompleteCommand;
import com.bluewhale.erp.qc.application.command.MaintenanceOrderAssignCommand;
import com.bluewhale.erp.qc.application.command.MaintenanceOrderCreateCommand;
import com.bluewhale.erp.qc.application.command.MaintenancePlanSaveCommand;
import com.bluewhale.erp.qc.application.command.OeeCollectCommand;
import com.bluewhale.erp.qc.application.command.OeeRecordCommand;
import com.bluewhale.erp.qc.application.command.SparePartSaveCommand;
import com.bluewhale.erp.qc.application.service.EquipmentAppService;
import com.bluewhale.erp.qc.application.view.EquipmentCheckView;
import com.bluewhale.erp.qc.application.view.EquipmentView;
import com.bluewhale.erp.qc.application.view.MaintenanceOrderView;
import com.bluewhale.erp.qc.application.view.MaintenancePlanView;
import com.bluewhale.erp.qc.application.view.OeeCollectBatchView;
import com.bluewhale.erp.qc.application.view.OeeLineSummaryView;
import com.bluewhale.erp.qc.application.view.OeeRecordView;
import com.bluewhale.erp.qc.application.view.OeeShiftSummaryView;
import com.bluewhale.erp.qc.application.view.OeeTrendView;
import com.bluewhale.erp.qc.application.view.SparePartView;
import com.bluewhale.erp.qc.domain.model.Equipment;
import com.bluewhale.erp.qc.domain.model.EquipmentCheck;
import com.bluewhale.erp.qc.domain.model.MaintenanceOrder;
import com.bluewhale.erp.qc.domain.model.MaintenancePlan;
import com.bluewhale.erp.qc.domain.model.OeeCollectBatch;
import com.bluewhale.erp.qc.domain.model.OeeRecord;
import com.bluewhale.erp.qc.domain.model.QcQuery;
import com.bluewhale.erp.qc.domain.model.QcStatus;
import com.bluewhale.erp.qc.domain.model.SparePart;
import com.bluewhale.erp.qc.domain.repository.EquipmentCheckRepository;
import com.bluewhale.erp.qc.domain.repository.EquipmentRepository;
import com.bluewhale.erp.qc.domain.repository.MaintenanceRepository;
import com.bluewhale.erp.qc.domain.repository.OeeCollectBatchRepository;
import com.bluewhale.erp.qc.domain.repository.OeeRepository;
import com.bluewhale.erp.qc.domain.repository.SparePartRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;
import java.util.function.Function;

/**
 * 设备、保养与 OEE 应用服务实现。
 *
 * <p>保养工单完成后回写计划的上次/下次保养日期；OEE 按「设备 + 统计日期」幂等覆盖，
 * 便于 MES 重复回传不产生重复记录。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class EquipmentAppServiceImpl implements EquipmentAppService {

    /** 默认趋势月份数 */
    private static final int DEFAULT_TREND_MONTHS = 6;

    /** 趋势月份数上限 */
    private static final int MAX_TREND_MONTHS = 24;

    /** 趋势比率小数位 */
    private static final int TREND_RATE_SCALE = 4;

    /** 班次汇总默认天数 */
    private static final int DEFAULT_SHIFT_SUMMARY_DAYS = 30;

    /** 班次未登记 */
    private static final String SHIFT_UNSPECIFIED = "UNSPECIFIED";

    /** 产线未登记 */
    private static final String LINE_UNSPECIFIED = "UNSPECIFIED";

    /** 折旧期间格式 */
    private static final DateTimeFormatter PERIOD_FORMATTER = DateTimeFormatter.ofPattern("yyyyMM");

    private final EquipmentRepository equipmentRepository;

    private final EquipmentCheckRepository equipmentCheckRepository;

    private final MaintenanceRepository maintenanceRepository;

    private final OeeRepository oeeRepository;

    private final OeeCollectBatchRepository oeeCollectBatchRepository;

    private final SparePartRepository sparePartRepository;

    @Override
    public PageResult<EquipmentView> pageEquipment(QcQuery query) {
        List<EquipmentView> records = equipmentRepository.page(query).stream().map(EquipmentView::of).toList();
        return PageResult.of(records, equipmentRepository.count(query), query.getCurrent(), query.getSize());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public EquipmentView createEquipment(EquipmentSaveCommand command) {
        if (equipmentRepository.findByEquipmentNo(command.getEquipmentNo()).isPresent()) {
            throw ErpErrorCode.exception(ErpErrorCode.EQUIPMENT_CODE_CONFLICT);
        }
        Equipment equipment = new Equipment();
        equipment.setEquipmentNo(command.getEquipmentNo().trim());
        applyEquipment(equipment, command);
        equipment.validateForCreate();
        equipmentRepository.insert(equipment);
        return EquipmentView.of(equipment);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public EquipmentView updateEquipment(String equipmentNo, EquipmentSaveCommand command) {
        Equipment equipment = requireEquipment(equipmentNo);
        applyEquipment(equipment, command);
        equipment.validateForCreate();
        equipmentRepository.update(equipment);
        return EquipmentView.of(equipment);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public EquipmentView depreciateEquipment(String equipmentNo, String periodCode) {
        Equipment equipment = requireEquipment(equipmentNo);
        String period = periodCode == null || periodCode.isBlank()
                ? YearMonth.now().format(PERIOD_FORMATTER) : periodCode.trim();
        equipment.depreciate(period);
        equipmentRepository.update(equipment);
        return EquipmentView.of(equipment);
    }

    @Override
    public PageResult<EquipmentCheckView> pageChecks(QcQuery query) {
        List<EquipmentCheckView> records = equipmentCheckRepository.page(query).stream()
                .map(EquipmentCheckView::of).toList();
        return PageResult.of(records, equipmentCheckRepository.count(query), query.getCurrent(), query.getSize());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public EquipmentCheckView saveCheck(EquipmentCheckSaveCommand command) {
        requireEquipment(command.getEquipmentNo());
        EquipmentCheck check = new EquipmentCheck();
        equipmentCheckRepository.findByEquipmentAndDate(command.getEquipmentNo(), command.getCheckDate())
                .ifPresent(existing -> {
                    check.setId(existing.getId());
                    check.setCheckNo(existing.getCheckNo());
                });
        check.setEquipmentNo(command.getEquipmentNo());
        check.setCheckDate(command.getCheckDate());
        check.setChecker(command.getChecker());
        check.setResult(command.getResult());
        check.setAbnormalDesc(command.getAbnormalDesc());
        check.setRemark(command.getRemark());
        check.validate();
        if (check.getId() == null) {
            check.setCheckNo(equipmentCheckRepository.nextCheckNo(command.getCheckDate()));
            equipmentCheckRepository.insert(check);
        } else {
            equipmentCheckRepository.update(check);
        }
        return EquipmentCheckView.of(check);
    }

    @Override
    public PageResult<MaintenancePlanView> pagePlans(QcQuery query) {
        List<MaintenancePlanView> records = maintenanceRepository.pagePlans(query).stream()
                .map(MaintenancePlanView::of).toList();
        return PageResult.of(records, maintenanceRepository.countPlans(query), query.getCurrent(), query.getSize());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public MaintenancePlanView createPlan(MaintenancePlanSaveCommand command) {
        requireEquipment(command.getEquipmentNo());
        MaintenancePlan plan = new MaintenancePlan();
        plan.setPlanNo(maintenanceRepository.nextPlanNo(LocalDate.now()));
        applyPlan(plan, command);
        plan.validateForCreate();
        maintenanceRepository.insertPlan(plan);
        return MaintenancePlanView.of(plan);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public MaintenancePlanView updatePlan(Long id, MaintenancePlanSaveCommand command) {
        MaintenancePlan plan = requirePlan(id);
        requireEquipment(command.getEquipmentNo());
        applyPlan(plan, command);
        plan.validateForCreate();
        maintenanceRepository.updatePlan(plan);
        return MaintenancePlanView.of(plan);
    }

    @Override
    public PageResult<MaintenanceOrderView> pageOrders(QcQuery query) {
        List<MaintenanceOrderView> records = maintenanceRepository.pageOrders(query).stream()
                .map(MaintenanceOrderView::of).toList();
        return PageResult.of(records, maintenanceRepository.countOrders(query), query.getCurrent(), query.getSize());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public MaintenanceOrderView createOrder(MaintenanceOrderCreateCommand command) {
        requireEquipment(command.getEquipmentNo());
        MaintenancePlan plan = null;
        if (command.getPlanId() != null) {
            plan = requirePlan(command.getPlanId());
            if (!plan.getEquipmentNo().equals(command.getEquipmentNo())) {
                throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "保养计划与设备编码不匹配");
            }
            if (!plan.enabled()) {
                throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "保养计划已停用，不能生成保养工单");
            }
        }
        MaintenanceOrder order = new MaintenanceOrder();
        order.setOrderNo(maintenanceRepository.nextOrderNo(command.getPlanDate()));
        order.setEquipmentNo(command.getEquipmentNo());
        order.setPlanId(plan == null ? null : plan.getId());
        order.setMaintenanceType(command.getMaintenanceType());
        order.setStatus(QcStatus.MAINTENANCE_OPEN);
        order.setPlanDate(command.getPlanDate());
        order.setCostAmount(BigDecimal.ZERO);
        order.setRemark(command.getRemark());
        order.validateForCreate();
        maintenanceRepository.insertOrder(order);
        return MaintenanceOrderView.of(order);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public MaintenanceOrderView completeOrder(Long id, MaintenanceCompleteCommand command) {
        MaintenanceOrder order = maintenanceRepository.findOrderById(id)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.MAINTENANCE_ORDER_NOT_FOUND));
        order.recordLaborHours(command.getLaborHours());
        order.complete(command.getCompleteDate(), command.getCostAmount(), command.getResult());
        maintenanceRepository.updateOrder(order);
        if (order.getPlanId() != null) {
            MaintenancePlan plan = requirePlan(order.getPlanId());
            plan.advance(command.getCompleteDate());
            maintenanceRepository.updatePlan(plan);
        }
        return MaintenanceOrderView.of(order);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public MaintenanceOrderView assignOrder(Long id, MaintenanceOrderAssignCommand command) {
        MaintenanceOrder order = maintenanceRepository.findOrderById(id)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.MAINTENANCE_ORDER_NOT_FOUND));
        order.assign(command.getAssignee());
        maintenanceRepository.updateOrder(order);
        return MaintenanceOrderView.of(order);
    }

    @Override
    public PageResult<OeeRecordView> pageOee(QcQuery query) {
        List<OeeRecordView> records = oeeRepository.page(query).stream().map(OeeRecordView::of).toList();
        return PageResult.of(records, oeeRepository.count(query), query.getCurrent(), query.getSize());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public OeeRecordView recordOee(OeeRecordCommand command) {
        OeeRecord record = buildOeeRecord(command);
        upsertOee(record);
        return OeeRecordView.of(record);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public OeeCollectBatchView collectOee(OeeCollectCommand command) {
        String batchNo = command.getBatchNo().trim();
        Optional<OeeCollectBatch> existing = oeeCollectBatchRepository.findByBatchNo(batchNo);
        if (existing.isPresent()) {
            return OeeCollectBatchView.of(existing.get());
        }
        Map<String, OeeRecord> records = new LinkedHashMap<>();
        for (OeeRecordCommand item : command.getRecords()) {
            OeeRecord record = buildOeeRecord(item);
            records.put(record.getEquipmentNo() + "|" + record.getRecordDate(), record);
        }
        records.values().forEach(this::upsertOee);
        OeeCollectBatch batch = new OeeCollectBatch();
        batch.setBatchNo(batchNo);
        batch.setSource(command.getSource());
        batch.setRecordCount(command.getRecords().size());
        batch.setSuccessCount(records.size());
        batch.setStatus(OeeCollectBatch.STATUS_SUCCESS);
        batch.setCollectTime(LocalDateTime.now());
        batch.setRemark(command.getRemark());
        batch.validate();
        oeeCollectBatchRepository.insert(batch);
        return OeeCollectBatchView.of(batch);
    }

    @Override
    public PageResult<OeeCollectBatchView> pageOeeCollectBatches(QcQuery query) {
        List<OeeCollectBatchView> records = oeeCollectBatchRepository.page(query).stream()
                .map(OeeCollectBatchView::of).toList();
        return PageResult.of(records, oeeCollectBatchRepository.count(query),
                query.getCurrent(), query.getSize());
    }

    /**
     * 构造并校验 OEE 记录（不落库）。
     *
     * @param command OEE 命令
     * @return OEE 记录
     */
    private OeeRecord buildOeeRecord(OeeRecordCommand command) {
        Equipment equipment = requireEquipment(command.getEquipmentNo());
        if (QcStatus.EQUIPMENT_RETIRED.equals(equipment.getStatus())) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "设备已退役，不能回传 OEE 数据");
        }
        OeeRecord record = new OeeRecord();
        record.setEquipmentNo(command.getEquipmentNo());
        record.setRecordDate(command.getRecordDate());
        record.setPlannedMinutes(command.getPlannedMinutes());
        record.setRunMinutes(command.getRunMinutes());
        record.setDownMinutes(command.getDownMinutes());
        record.setStopCategory(command.getStopCategory());
        record.setStopReason(command.getStopReason());
        record.setShift(command.getShift());
        record.setProductionLine(command.getProductionLine());
        record.setIdealQty(command.getIdealQty());
        record.setOutputQty(command.getOutputQty());
        record.setGoodQty(command.getGoodQty());
        record.compute();
        return record;
    }

    /**
     * 写入 OEE 记录：同设备同日期存在则覆盖。
     *
     * @param record OEE 记录
     */
    private void upsertOee(OeeRecord record) {
        oeeRepository.findByEquipmentAndDate(record.getEquipmentNo(), record.getRecordDate())
                .ifPresent(existing -> record.setId(existing.getId()));
        if (record.getId() == null) {
            oeeRepository.insert(record);
        } else {
            oeeRepository.update(record);
        }
    }

    @Override
    public List<OeeTrendView> oeeTrend(String equipmentNo, Integer months) {
        int window = months == null || months < 1 ? DEFAULT_TREND_MONTHS
                : Math.min(months, MAX_TREND_MONTHS);
        LocalDate to = LocalDate.now();
        LocalDate from = YearMonth.from(to).minusMonths(window - 1L).atDay(1);
        Map<YearMonth, List<OeeRecord>> grouped = new TreeMap<>();
        for (OeeRecord record : oeeRepository.listInRange(
                equipmentNo == null || equipmentNo.isBlank() ? null : equipmentNo.trim(), from, to)) {
            grouped.computeIfAbsent(YearMonth.from(record.getRecordDate()), key -> new ArrayList<>())
                    .add(record);
        }
        return grouped.entrySet().stream()
                .map(entry -> toTrendView(entry.getKey(), entry.getValue()))
                .toList();
    }

    @Override
    public List<OeeShiftSummaryView> oeeShiftSummary(String equipmentNo, LocalDate fromDate, LocalDate toDate) {
        LocalDate to = toDate == null ? LocalDate.now() : toDate;
        LocalDate from = fromDate == null ? to.minusDays(DEFAULT_SHIFT_SUMMARY_DAYS - 1L) : fromDate;
        if (from.isAfter(to)) {
            throw ErpErrorCode.exception(ErpErrorCode.DOC_DATE_INVALID, "统计开始日期不能晚于结束日期");
        }
        Map<String, List<OeeRecord>> grouped = new LinkedHashMap<>();
        for (OeeRecord record : oeeRepository.listInRange(
                equipmentNo == null || equipmentNo.isBlank() ? null : equipmentNo.trim(), from, to)) {
            String shift = record.getShift() == null ? SHIFT_UNSPECIFIED : record.getShift();
            grouped.computeIfAbsent(shift, key -> new ArrayList<>()).add(record);
        }
        return grouped.entrySet().stream()
                .sorted(Map.Entry.comparingByKey())
                .map(entry -> toShiftSummary(entry.getKey(), entry.getValue()))
                .toList();
    }

    @Override
    public List<OeeLineSummaryView> oeeLineSummary(String equipmentNo, LocalDate fromDate, LocalDate toDate) {
        LocalDate to = toDate == null ? LocalDate.now() : toDate;
        LocalDate from = fromDate == null ? to.minusDays(DEFAULT_SHIFT_SUMMARY_DAYS - 1L) : fromDate;
        if (from.isAfter(to)) {
            throw ErpErrorCode.exception(ErpErrorCode.DOC_DATE_INVALID, "统计开始日期不能晚于结束日期");
        }
        Map<String, List<OeeRecord>> grouped = new LinkedHashMap<>();
        for (OeeRecord record : oeeRepository.listInRange(
                equipmentNo == null || equipmentNo.isBlank() ? null : equipmentNo.trim(), from, to)) {
            String line = record.getProductionLine() == null ? LINE_UNSPECIFIED : record.getProductionLine();
            grouped.computeIfAbsent(line, key -> new ArrayList<>()).add(record);
        }
        return grouped.entrySet().stream()
                .sorted(Map.Entry.comparingByKey())
                .map(entry -> toLineSummary(entry.getKey(), entry.getValue()))
                .toList();
    }

    @Override
    public PageResult<SparePartView> pageSpareParts(QcQuery query) {
        List<SparePartView> records = sparePartRepository.page(query).stream().map(SparePartView::of).toList();
        return PageResult.of(records, sparePartRepository.count(query), query.getCurrent(), query.getSize());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public SparePartView createSparePart(SparePartSaveCommand command) {
        if (sparePartRepository.findBySpareNo(command.getSpareNo().trim()).isPresent()) {
            throw ErpErrorCode.exception(ErpErrorCode.SPARE_PART_CODE_CONFLICT);
        }
        if (command.getEquipmentNo() != null && !command.getEquipmentNo().isBlank()) {
            requireEquipment(command.getEquipmentNo());
        }
        SparePart sparePart = new SparePart();
        sparePart.setSpareNo(command.getSpareNo().trim());
        applySparePart(sparePart, command);
        sparePart.validateForCreate();
        sparePartRepository.insert(sparePart);
        return SparePartView.of(sparePart);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public SparePartView updateSparePart(String spareNo, SparePartSaveCommand command) {
        SparePart sparePart = requireSparePart(spareNo);
        if (command.getEquipmentNo() != null && !command.getEquipmentNo().isBlank()) {
            requireEquipment(command.getEquipmentNo());
        }
        applySparePart(sparePart, command);
        sparePart.validateForCreate();
        sparePartRepository.update(sparePart);
        return SparePartView.of(sparePart);
    }

    /**
     * 填充备件可编辑字段。
     *
     * @param sparePart 备件
     * @param command 保存命令
     */
    private void applySparePart(SparePart sparePart, SparePartSaveCommand command) {
        sparePart.setName(command.getName());
        sparePart.setSpec(command.getSpec());
        sparePart.setUnit(command.getUnit());
        sparePart.setEquipmentNo(command.getEquipmentNo());
        sparePart.setStockQty(command.getStockQty());
        sparePart.setMinQty(command.getMinQty());
        sparePart.setLocation(command.getLocation());
        sparePart.setRemark(command.getRemark());
    }

    /**
     * 填充设备可编辑字段。
     *
     * @param equipment 设备
     * @param command 保存命令
     */
    private void applyEquipment(Equipment equipment, EquipmentSaveCommand command) {
        equipment.setName(command.getName().trim());
        equipment.setEquipmentType(command.getEquipmentType());
        equipment.setLocation(command.getLocation());
        equipment.setStatus(command.getStatus());
        equipment.setPurchaseDate(command.getPurchaseDate());
        if (command.getOriginalCost() != null) {
            equipment.configureAsset(command.getAssetNo(), command.getOriginalCost(),
                    command.getSalvageRate(), command.getUsefulLifeMonths());
        }
        equipment.setRemark(command.getRemark());
    }

    /**
     * 填充保养计划可编辑字段。
     *
     * @param plan 保养计划
     * @param command 保存命令
     */
    private void applyPlan(MaintenancePlan plan, MaintenancePlanSaveCommand command) {
        plan.setEquipmentNo(command.getEquipmentNo());
        plan.setCycleDays(command.getCycleDays());
        plan.setLastDate(command.getLastDate());
        plan.setNextDate(command.getNextDate() != null ? command.getNextDate()
                : command.getLastDate() == null ? null : command.getLastDate().plusDays(command.getCycleDays()));
        plan.setStatus(command.getStatus() == null || command.getStatus().isBlank()
                ? QcStatus.ENABLED : command.getStatus());
        plan.setRemark(command.getRemark());
    }

    /**
     * 查询设备，不存在按 404 处理。
     *
     * @param equipmentNo 设备编码
     * @return 设备
     */
    private Equipment requireEquipment(String equipmentNo) {
        return equipmentRepository.findByEquipmentNo(equipmentNo)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.EQUIPMENT_NOT_FOUND,
                        "设备 " + equipmentNo + " 不存在或无权访问"));
    }

    /**
     * 查询备件，不存在按 404 处理。
     *
     * @param spareNo 备件编号
     * @return 备件
     */
    private SparePart requireSparePart(String spareNo) {
        return sparePartRepository.findBySpareNo(spareNo)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.SPARE_PART_NOT_FOUND,
                        "备件 " + spareNo + " 不存在或无权访问"));
    }

    /**
     * 查询保养计划，不存在按 404 处理。
     *
     * @param id 主键
     * @return 保养计划
     */
    private MaintenancePlan requirePlan(Long id) {
        return maintenanceRepository.findPlanById(id)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.MAINTENANCE_PLAN_NOT_FOUND));
    }

    /**
     * 月度 OEE 记录汇总结算为趋势行。
     *
     * @param period 统计月份
     * @param records 该月记录
     * @return 趋势行
     */
    private OeeTrendView toTrendView(YearMonth period, List<OeeRecord> records) {
        OeeTrendView view = new OeeTrendView();
        view.setPeriod(period.toString().replace("-", ""));
        view.setRecordCount(records.size());
        view.setAvailabilityRate(average(records, OeeRecord::getAvailabilityRate));
        view.setPerformanceRate(average(records, OeeRecord::getPerformanceRate));
        view.setQualityRate(average(records, OeeRecord::getQualityRate));
        view.setOeeRate(average(records, OeeRecord::getOeeRate));
        view.setOutputQty(records.stream().map(OeeRecord::getOutputQty).map(this::zero)
                .reduce(BigDecimal.ZERO, BigDecimal::add));
        view.setGoodQty(records.stream().map(OeeRecord::getGoodQty).map(this::zero)
                .reduce(BigDecimal.ZERO, BigDecimal::add));
        return view;
    }

    /**
     * 班次 OEE 记录加权汇总为汇总行。
     *
     * @param shift 班次
     * @param records 该班次记录
     * @return 汇总行
     */
    private OeeShiftSummaryView toShiftSummary(String shift, List<OeeRecord> records) {
        BigDecimal planned = sum(records, OeeRecord::getPlannedMinutes);
        BigDecimal run = sum(records, OeeRecord::getRunMinutes);
        BigDecimal down = sum(records, OeeRecord::getDownMinutes);
        BigDecimal ideal = sum(records, OeeRecord::getIdealQty);
        BigDecimal output = sum(records, OeeRecord::getOutputQty);
        BigDecimal good = sum(records, OeeRecord::getGoodQty);
        BigDecimal availability = cappedRatio(run, planned);
        BigDecimal performance = cappedRatio(output, ideal);
        BigDecimal quality = output.signum() == 0 ? BigDecimal.ZERO : cappedRatio(good, output);
        OeeShiftSummaryView view = new OeeShiftSummaryView();
        view.setShift(shift);
        view.setRecordCount(records.size());
        view.setPlannedMinutes(planned);
        view.setRunMinutes(run);
        view.setDownMinutes(down);
        view.setIdealQty(ideal);
        view.setOutputQty(output);
        view.setGoodQty(good);
        view.setAvailabilityRate(availability);
        view.setPerformanceRate(performance);
        view.setQualityRate(quality);
        view.setOeeRate(availability.multiply(performance).multiply(quality)
                .setScale(TREND_RATE_SCALE, RoundingMode.HALF_UP));
        return view;
    }

    /**
     * 产线 OEE 记录加权汇总为汇总行。
     *
     * @param productionLine 产线
     * @param records 该产线记录
     * @return 汇总行
     */
    private OeeLineSummaryView toLineSummary(String productionLine, List<OeeRecord> records) {
        BigDecimal planned = sum(records, OeeRecord::getPlannedMinutes);
        BigDecimal run = sum(records, OeeRecord::getRunMinutes);
        BigDecimal down = sum(records, OeeRecord::getDownMinutes);
        BigDecimal ideal = sum(records, OeeRecord::getIdealQty);
        BigDecimal output = sum(records, OeeRecord::getOutputQty);
        BigDecimal good = sum(records, OeeRecord::getGoodQty);
        BigDecimal availability = cappedRatio(run, planned);
        BigDecimal performance = cappedRatio(output, ideal);
        BigDecimal quality = output.signum() == 0 ? BigDecimal.ZERO : cappedRatio(good, output);
        OeeLineSummaryView view = new OeeLineSummaryView();
        view.setProductionLine(productionLine);
        view.setRecordCount(records.size());
        view.setPlannedMinutes(planned);
        view.setRunMinutes(run);
        view.setDownMinutes(down);
        view.setIdealQty(ideal);
        view.setOutputQty(output);
        view.setGoodQty(good);
        view.setAvailabilityRate(availability);
        view.setPerformanceRate(performance);
        view.setQualityRate(quality);
        view.setOeeRate(availability.multiply(performance).multiply(quality)
                .setScale(TREND_RATE_SCALE, RoundingMode.HALF_UP));
        return view;
    }

    /**
     * 计算记录字段合计。
     *
     * @param records 记录
     * @param extractor 字段取值
     * @return 合计值
     */
    private BigDecimal sum(List<OeeRecord> records, Function<OeeRecord, BigDecimal> extractor) {
        return records.stream().map(extractor).map(this::zero)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    /**
     * 计算比率并封顶为 1；分母为空或为零时返回 0。
     *
     * @param numerator 分子
     * @param denominator 分母
     * @return 比率
     */
    private BigDecimal cappedRatio(BigDecimal numerator, BigDecimal denominator) {
        if (denominator == null || denominator.signum() == 0) {
            return BigDecimal.ZERO;
        }
        BigDecimal value = numerator.divide(denominator, TREND_RATE_SCALE, RoundingMode.HALF_UP);
        return value.compareTo(BigDecimal.ONE) > 0 ? BigDecimal.ONE : value;
    }

    /**
     * 计算记录分项率的平均值。
     *
     * @param records 记录
     * @param extractor 分项率取值
     * @return 平均值（保留 4 位）
     */
    private BigDecimal average(List<OeeRecord> records, Function<OeeRecord, BigDecimal> extractor) {
        BigDecimal sum = records.stream().map(extractor).map(this::zero)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return sum.divide(BigDecimal.valueOf(records.size()), TREND_RATE_SCALE, RoundingMode.HALF_UP);
    }

    /**
     * 空值归零。
     *
     * @param value 数值
     * @return 非空值
     */
    private BigDecimal zero(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }
}
