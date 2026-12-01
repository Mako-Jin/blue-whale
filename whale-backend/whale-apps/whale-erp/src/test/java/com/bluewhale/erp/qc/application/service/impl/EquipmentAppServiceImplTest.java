package com.bluewhale.erp.qc.application.service.impl;

import com.bluewhale.common.core.exception.BizException;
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
import com.bluewhale.erp.qc.application.view.EquipmentCheckView;
import com.bluewhale.erp.qc.application.view.EquipmentView;
import com.bluewhale.erp.qc.application.view.MaintenanceOrderView;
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
import com.bluewhale.erp.qc.domain.model.QcStatus;
import com.bluewhale.erp.qc.domain.model.SparePart;
import com.bluewhale.erp.qc.domain.repository.EquipmentCheckRepository;
import com.bluewhale.erp.qc.domain.repository.EquipmentRepository;
import com.bluewhale.erp.qc.domain.repository.MaintenanceRepository;
import com.bluewhale.erp.qc.domain.repository.OeeCollectBatchRepository;
import com.bluewhale.erp.qc.domain.repository.OeeRepository;
import com.bluewhale.erp.qc.domain.repository.SparePartRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link EquipmentAppServiceImpl} 单元测试。
 *
 * @author BlueWhale
 */
class EquipmentAppServiceImplTest {

    private final EquipmentRepository equipmentRepository = mock(EquipmentRepository.class);

    private final EquipmentCheckRepository equipmentCheckRepository = mock(EquipmentCheckRepository.class);

    private final MaintenanceRepository maintenanceRepository = mock(MaintenanceRepository.class);

    private final OeeRepository oeeRepository = mock(OeeRepository.class);

    private final OeeCollectBatchRepository oeeCollectBatchRepository = mock(OeeCollectBatchRepository.class);

    private final SparePartRepository sparePartRepository = mock(SparePartRepository.class);

    private final EquipmentAppServiceImpl service = new EquipmentAppServiceImpl(equipmentRepository,
            equipmentCheckRepository, maintenanceRepository, oeeRepository,
            oeeCollectBatchRepository, sparePartRepository);

    @Test
    @DisplayName("新增设备默认运行状态")
    void shouldCreateEquipment() {
        when(equipmentRepository.findByEquipmentNo("EQ001")).thenReturn(Optional.empty());

        EquipmentView view = service.createEquipment(equipmentCommand());

        assertEquals(QcStatus.EQUIPMENT_RUNNING, view.getStatus());
        assertEquals("EQ001", view.getEquipmentNo());
        verify(equipmentRepository).insert(any(Equipment.class));
    }

    @Test
    @DisplayName("设备编码重复拒绝建档")
    void shouldRejectDuplicateEquipment() {
        when(equipmentRepository.findByEquipmentNo("EQ001")).thenReturn(Optional.of(equipment(QcStatus.EQUIPMENT_RUNNING)));

        BizException exception = assertThrows(BizException.class, () -> service.createEquipment(equipmentCommand()));

        assertEquals(ErpErrorCode.EQUIPMENT_CODE_CONFLICT, exception.getCode());
        verify(equipmentRepository, never()).insert(any(Equipment.class));
    }

    @Test
    @DisplayName("编辑不存在的设备返回 404")
    void shouldRejectUpdateMissingEquipment() {
        when(equipmentRepository.findByEquipmentNo("EQ001")).thenReturn(Optional.empty());

        BizException exception = assertThrows(BizException.class,
                () -> service.updateEquipment("EQ001", equipmentCommand()));

        assertEquals(ErpErrorCode.EQUIPMENT_NOT_FOUND, exception.getCode());
    }

    @Test
    @DisplayName("设备资产按期间计提折旧并保存")
    void shouldDepreciateEquipment() {
        Equipment equipment = equipment(QcStatus.EQUIPMENT_RUNNING);
        equipment.setPurchaseDate(LocalDate.of(2026, 1, 15));
        equipment.configureAsset("FA001", new BigDecimal("12000"), BigDecimal.ZERO, 12);
        when(equipmentRepository.findByEquipmentNo("EQ001")).thenReturn(Optional.of(equipment));

        EquipmentView view = service.depreciateEquipment("EQ001", "202601");

        assertEquals(0, view.getAccumulatedDepreciation().compareTo(new BigDecimal("1000.00")));
        assertEquals(0, view.getNetBookValue().compareTo(new BigDecimal("11000.00")));
        assertEquals("202601", view.getLastDepreciationPeriod());
        verify(equipmentRepository).update(equipment);
    }

    @Test
    @DisplayName("保养计划必须关联已存在设备")
    void shouldRejectPlanForMissingEquipment() {
        when(equipmentRepository.findByEquipmentNo("EQ001")).thenReturn(Optional.empty());

        BizException exception = assertThrows(BizException.class, () -> service.createPlan(planCommand()));

        assertEquals(ErpErrorCode.EQUIPMENT_NOT_FOUND, exception.getCode());
    }

    @Test
    @DisplayName("完成保养工单推进计划的上下次保养日")
    void shouldAdvancePlanOnComplete() {
        when(maintenanceRepository.findOrderById(1L)).thenReturn(Optional.of(order()));
        when(maintenanceRepository.findPlanById(3L)).thenReturn(Optional.of(plan()));

        MaintenanceOrderView view = service.completeOrder(1L, completeCommand());

        assertEquals(QcStatus.MAINTENANCE_COMPLETED, view.getStatus());
        verify(maintenanceRepository).updateOrder(any(MaintenanceOrder.class));
        ArgumentCaptor<MaintenancePlan> planCaptor = ArgumentCaptor.forClass(MaintenancePlan.class);
        verify(maintenanceRepository).updatePlan(planCaptor.capture());
        assertEquals(LocalDate.of(2026, 12, 4), planCaptor.getValue().getNextDate());
        assertEquals(LocalDate.of(2026, 11, 4), planCaptor.getValue().getLastDate());
        assertEquals(0, view.getLaborHours().compareTo(new BigDecimal("2.5")));
    }

    @Test
    @DisplayName("保养工单派工登记维修人并保存")
    void shouldAssignOrder() {
        when(maintenanceRepository.findOrderById(1L)).thenReturn(Optional.of(order()));
        MaintenanceOrderAssignCommand command = new MaintenanceOrderAssignCommand();
        command.setAssignee("张三");

        MaintenanceOrderView view = service.assignOrder(1L, command);

        assertEquals("张三", view.getAssignee());
        verify(maintenanceRepository).updateOrder(any(MaintenanceOrder.class));
    }

    @Test
    @DisplayName("OEE 首次回传新增记录")
    void shouldInsertOee() {
        when(equipmentRepository.findByEquipmentNo("EQ001")).thenReturn(Optional.of(equipment(QcStatus.EQUIPMENT_RUNNING)));
        when(oeeRepository.findByEquipmentAndDate("EQ001", LocalDate.of(2026, 11, 4)))
                .thenReturn(Optional.empty());

        OeeRecordCommand command = oeeCommand();
        command.setStopCategory(QcStatus.STOP_EQUIPMENT);
        command.setStopReason("主轴故障");
        command.setShift(QcStatus.SHIFT_DAY);

        OeeRecordView view = service.recordOee(command);

        assertEquals(0, view.getOeeRate().compareTo(new BigDecimal("0.6480")));
        assertEquals(QcStatus.STOP_EQUIPMENT, view.getStopCategory());
        assertEquals("主轴故障", view.getStopReason());
        assertEquals(QcStatus.SHIFT_DAY, view.getShift());
        verify(oeeRepository).insert(any(OeeRecord.class));
    }

    @Test
    @DisplayName("OEE 重复回传覆盖同一设备日期记录")
    void shouldUpdateOeeOnDuplicate() {
        when(equipmentRepository.findByEquipmentNo("EQ001")).thenReturn(Optional.of(equipment(QcStatus.EQUIPMENT_RUNNING)));
        OeeRecord existing = new OeeRecord();
        existing.setId(8L);
        when(oeeRepository.findByEquipmentAndDate("EQ001", LocalDate.of(2026, 11, 4)))
                .thenReturn(Optional.of(existing));

        OeeRecordView view = service.recordOee(oeeCommand());

        assertEquals(8L, view.getId());
        verify(oeeRepository).update(any(OeeRecord.class));
        verify(oeeRepository, never()).insert(any(OeeRecord.class));
    }

    @Test
    @DisplayName("退役设备拒绝 OEE 回传")
    void shouldRejectOeeForRetiredEquipment() {
        when(equipmentRepository.findByEquipmentNo("EQ001")).thenReturn(Optional.of(equipment(QcStatus.EQUIPMENT_RETIRED)));

        BizException exception = assertThrows(BizException.class, () -> service.recordOee(oeeCommand()));

        assertEquals(ErpErrorCode.QC_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("MES 批量采集按批次号写入并记录批次")
    void shouldCollectOeeBatch() {
        when(equipmentRepository.findByEquipmentNo("EQ001"))
                .thenReturn(Optional.of(equipment(QcStatus.EQUIPMENT_RUNNING)));
        when(oeeCollectBatchRepository.findByBatchNo("B001")).thenReturn(Optional.empty());
        when(oeeRepository.findByEquipmentAndDate("EQ001", LocalDate.of(2026, 11, 4)))
                .thenReturn(Optional.empty());
        OeeCollectCommand command = new OeeCollectCommand();
        command.setBatchNo("B001");
        command.setSource(OeeCollectBatch.SOURCE_MES);
        command.setRecords(List.of(oeeCommand()));

        OeeCollectBatchView view = service.collectOee(command);

        assertEquals(1, view.getRecordCount());
        assertEquals(1, view.getSuccessCount());
        assertEquals(OeeCollectBatch.STATUS_SUCCESS, view.getStatus());
        verify(oeeRepository).insert(any(OeeRecord.class));
        verify(oeeCollectBatchRepository).insert(any(OeeCollectBatch.class));
    }

    @Test
    @DisplayName("重复批次号直接返回既有采集批次")
    void shouldReturnExistingCollectBatch() {
        OeeCollectBatch existing = new OeeCollectBatch();
        existing.setBatchNo("B001");
        existing.setSource(OeeCollectBatch.SOURCE_SCADA);
        existing.setRecordCount(2);
        existing.setSuccessCount(2);
        existing.setStatus(OeeCollectBatch.STATUS_SUCCESS);
        when(oeeCollectBatchRepository.findByBatchNo("B001")).thenReturn(Optional.of(existing));
        OeeCollectCommand command = new OeeCollectCommand();
        command.setBatchNo("B001");
        command.setSource(OeeCollectBatch.SOURCE_MES);
        command.setRecords(List.of(oeeCommand()));

        OeeCollectBatchView view = service.collectOee(command);

        assertEquals(OeeCollectBatch.SOURCE_SCADA, view.getSource());
        assertEquals(2, view.getSuccessCount());
        verify(oeeRepository, never()).insert(any(OeeRecord.class));
        verify(oeeCollectBatchRepository, never()).insert(any(OeeCollectBatch.class));
    }

    @Test
    @DisplayName("OEE 月度趋势按月升序并平均分项率")
    void shouldAggregateOeeTrendByMonth() {
        when(oeeRepository.listInRange(any(), any(), any())).thenReturn(List.of(
                trendRecord(LocalDate.of(2026, 11, 1), "0.8000", new BigDecimal("100"),
                        new BigDecimal("90"), "0.6400"),
                trendRecord(LocalDate.of(2026, 11, 2), "1.0000", new BigDecimal("50"),
                        new BigDecimal("45"), "0.3600"),
                trendRecord(LocalDate.of(2026, 10, 15), "0.9000", new BigDecimal("200"),
                        new BigDecimal("180"), "0.5000")));

        List<OeeTrendView> trend = service.oeeTrend("EQ001", 6);

        assertEquals(2, trend.size());
        assertEquals("202610", trend.get(0).getPeriod());
        assertEquals("202611", trend.get(1).getPeriod());
        assertEquals(2, trend.get(1).getRecordCount());
        assertEquals(0, trend.get(1).getAvailabilityRate().compareTo(new BigDecimal("0.9000")));
        assertEquals(0, trend.get(1).getOutputQty().compareTo(new BigDecimal("150")));
        assertEquals(0, trend.get(1).getGoodQty().compareTo(new BigDecimal("135")));
    }

    @Test
    @DisplayName("OEE 趋势月份非法回退默认且空设备按全部设备查询")
    void shouldFallbackTrendWindowAndBlankEquipment() {
        when(oeeRepository.listInRange(isNull(), any(), any())).thenReturn(List.of());

        assertTrue(service.oeeTrend(" ", 0).isEmpty());
        verify(oeeRepository).listInRange(isNull(), any(), any());
    }

    @Test
    @DisplayName("OEE 班次汇总按班次加权计算分项率")
    void shouldAggregateOeeByShift() {
        when(oeeRepository.listInRange(isNull(), any(), any())).thenReturn(List.of(
                shiftRecord(QcStatus.SHIFT_DAY, "480", "432", "500", "400", "360"),
                shiftRecord(QcStatus.SHIFT_DAY, "480", "480", "500", "500", "450"),
                shiftRecord(null, "480", "240", "500", "250", "250")));

        List<OeeShiftSummaryView> rows = service.oeeShiftSummary(null, null, null);

        assertEquals(2, rows.size());
        OeeShiftSummaryView day = rows.get(0);
        assertEquals(QcStatus.SHIFT_DAY, day.getShift());
        assertEquals(2, day.getRecordCount());
        assertEquals(0, day.getPlannedMinutes().compareTo(new BigDecimal("960")));
        assertEquals(0, day.getRunMinutes().compareTo(new BigDecimal("912")));
        assertEquals(0, day.getOutputQty().compareTo(new BigDecimal("900")));
        assertEquals(0, day.getAvailabilityRate().compareTo(new BigDecimal("0.9500")));
        assertEquals(0, day.getPerformanceRate().compareTo(new BigDecimal("0.9000")));
        assertEquals(0, day.getQualityRate().compareTo(new BigDecimal("0.9000")));
        assertEquals(0, day.getOeeRate().compareTo(new BigDecimal("0.7695")));
        assertEquals("UNSPECIFIED", rows.get(1).getShift());
    }

    @Test
    @DisplayName("OEE 班次汇总开始日期晚于结束日期拒绝")
    void shouldRejectInvalidShiftSummaryRange() {
        BizException exception = assertThrows(BizException.class, () -> service.oeeShiftSummary(
                null, LocalDate.of(2026, 11, 5), LocalDate.of(2026, 11, 4)));

        assertEquals(ErpErrorCode.DOC_DATE_INVALID, exception.getCode());
        verify(oeeRepository, never()).listInRange(any(), any(), any());
    }

    @Test
    @DisplayName("OEE 产线汇总按产线加权计算分项率")
    void shouldAggregateOeeByProductionLine() {
        when(oeeRepository.listInRange(isNull(), any(), any())).thenReturn(List.of(
                lineRecord("一号线", "480", "432", "500", "400", "360"),
                lineRecord("一号线", "480", "480", "500", "500", "450"),
                lineRecord(null, "480", "240", "500", "250", "250")));

        List<OeeLineSummaryView> rows = service.oeeLineSummary(null, null, null);

        assertEquals(2, rows.size());
        OeeLineSummaryView line = rows.stream()
                .filter(row -> "一号线".equals(row.getProductionLine()))
                .findFirst().orElseThrow();
        assertEquals(2, line.getRecordCount());
        assertEquals(0, line.getPlannedMinutes().compareTo(new BigDecimal("960")));
        assertEquals(0, line.getRunMinutes().compareTo(new BigDecimal("912")));
        assertEquals(0, line.getOutputQty().compareTo(new BigDecimal("900")));
        assertEquals(0, line.getAvailabilityRate().compareTo(new BigDecimal("0.9500")));
        assertEquals(0, line.getPerformanceRate().compareTo(new BigDecimal("0.9000")));
        assertEquals(0, line.getQualityRate().compareTo(new BigDecimal("0.9000")));
        assertEquals(0, line.getOeeRate().compareTo(new BigDecimal("0.7695")));
        assertTrue(rows.stream().anyMatch(row -> "UNSPECIFIED".equals(row.getProductionLine())));
    }

    @Test
    @DisplayName("OEE 产线汇总开始日期晚于结束日期拒绝")
    void shouldRejectInvalidLineSummaryRange() {
        BizException exception = assertThrows(BizException.class, () -> service.oeeLineSummary(
                null, LocalDate.of(2026, 11, 5), LocalDate.of(2026, 11, 4)));

        assertEquals(ErpErrorCode.DOC_DATE_INVALID, exception.getCode());
        verify(oeeRepository, never()).listInRange(any(), any(), any());
    }

    @Test
    @DisplayName("新增备件库存为空按零保存")
    void shouldCreateSparePartWithZeroStock() {
        when(sparePartRepository.findBySpareNo("SP001")).thenReturn(Optional.empty());

        SparePartView view = service.createSparePart(sparePartCommand());

        assertEquals("SP001", view.getSpareNo());
        assertEquals(0, view.getStockQty().compareTo(BigDecimal.ZERO));
        assertEquals(0, view.getMinQty().compareTo(new BigDecimal("5")));
        verify(sparePartRepository).insert(any(SparePart.class));
    }

    @Test
    @DisplayName("备件编号重复拒绝建档")
    void shouldRejectDuplicateSparePart() {
        SparePart existing = new SparePart();
        existing.setSpareNo("SP001");
        when(sparePartRepository.findBySpareNo("SP001")).thenReturn(Optional.of(existing));

        BizException exception = assertThrows(BizException.class, () -> service.createSparePart(sparePartCommand()));

        assertEquals(ErpErrorCode.SPARE_PART_CODE_CONFLICT, exception.getCode());
        verify(sparePartRepository, never()).insert(any(SparePart.class));
    }

    @Test
    @DisplayName("编辑不存在的备件返回 404")
    void shouldRejectUpdateMissingSparePart() {
        when(sparePartRepository.findBySpareNo("SP001")).thenReturn(Optional.empty());

        BizException exception = assertThrows(BizException.class,
                () -> service.updateSparePart("SP001", sparePartCommand()));

        assertEquals(ErpErrorCode.SPARE_PART_NOT_FOUND, exception.getCode());
    }

    @Test
    @DisplayName("库存低于最低量标记低库存")
    void shouldMarkLowStockSparePart() {
        when(sparePartRepository.findBySpareNo("SP001")).thenReturn(Optional.of(sparePart()));
        SparePartSaveCommand command = sparePartCommand();
        command.setStockQty(new BigDecimal("2"));
        command.setMinQty(new BigDecimal("5"));

        SparePartView view = service.updateSparePart("SP001", command);

        assertTrue(view.isLowStock());
        verify(sparePartRepository).update(any(SparePart.class));
    }

    @Test
    @DisplayName("首次点检生成单号并新增记录")
    void shouldInsertEquipmentCheck() {
        when(equipmentRepository.findByEquipmentNo("EQ001")).thenReturn(Optional.of(equipment(QcStatus.EQUIPMENT_RUNNING)));
        when(equipmentCheckRepository.findByEquipmentAndDate("EQ001", LocalDate.of(2026, 11, 4)))
                .thenReturn(Optional.empty());
        when(equipmentCheckRepository.nextCheckNo(LocalDate.of(2026, 11, 4))).thenReturn("EQCK-202611-0001");

        EquipmentCheckView view = service.saveCheck(checkCommand());

        assertEquals("EQCK-202611-0001", view.getCheckNo());
        assertEquals(QcStatus.CHECK_NORMAL, view.getResult());
        verify(equipmentCheckRepository).insert(any(EquipmentCheck.class));
        verify(equipmentCheckRepository, never()).update(any(EquipmentCheck.class));
    }

    @Test
    @DisplayName("同设备同日期重复点检覆盖同一记录")
    void shouldUpdateEquipmentCheckOnDuplicate() {
        when(equipmentRepository.findByEquipmentNo("EQ001")).thenReturn(Optional.of(equipment(QcStatus.EQUIPMENT_RUNNING)));
        EquipmentCheck existing = new EquipmentCheck();
        existing.setId(9L);
        existing.setCheckNo("EQCK-202611-0001");
        when(equipmentCheckRepository.findByEquipmentAndDate("EQ001", LocalDate.of(2026, 11, 4)))
                .thenReturn(Optional.of(existing));

        EquipmentCheckView view = service.saveCheck(checkCommand());

        assertEquals(9L, view.getId());
        assertEquals("EQCK-202611-0001", view.getCheckNo());
        verify(equipmentCheckRepository).update(any(EquipmentCheck.class));
        verify(equipmentCheckRepository, never()).insert(any(EquipmentCheck.class));
    }

    @Test
    @DisplayName("点检异常缺少描述拒绝保存")
    void shouldRejectAbnormalCheckWithoutDescription() {
        when(equipmentRepository.findByEquipmentNo("EQ001")).thenReturn(Optional.of(equipment(QcStatus.EQUIPMENT_RUNNING)));
        when(equipmentCheckRepository.findByEquipmentAndDate("EQ001", LocalDate.of(2026, 11, 4)))
                .thenReturn(Optional.empty());
        EquipmentCheckSaveCommand command = checkCommand();
        command.setResult(QcStatus.CHECK_ABNORMAL);

        BizException exception = assertThrows(BizException.class, () -> service.saveCheck(command));

        assertEquals(ErpErrorCode.QC_INVALID, exception.getCode());
        verify(equipmentCheckRepository, never()).insert(any(EquipmentCheck.class));
    }

    @Test
    @DisplayName("点检设备不存在返回 404")
    void shouldRejectCheckForMissingEquipment() {
        when(equipmentRepository.findByEquipmentNo("EQ001")).thenReturn(Optional.empty());

        BizException exception = assertThrows(BizException.class, () -> service.saveCheck(checkCommand()));

        assertEquals(ErpErrorCode.EQUIPMENT_NOT_FOUND, exception.getCode());
    }

    /**
     * 构建备件保存命令。
     *
     * @return 命令
     */
    private SparePartSaveCommand sparePartCommand() {
        SparePartSaveCommand command = new SparePartSaveCommand();
        command.setSpareNo("SP001");
        command.setName("轴承");
        command.setSpec("6204");
        command.setUnit("个");
        command.setMinQty(new BigDecimal("5"));
        return command;
    }

    /**
     * 构造备件。
     *
     * @return 备件
     */
    private SparePart sparePart() {
        SparePart sparePart = new SparePart();
        sparePart.setId(11L);
        sparePart.setSpareNo("SP001");
        sparePart.setName("轴承");
        sparePart.setStockQty(new BigDecimal("10"));
        sparePart.setMinQty(new BigDecimal("5"));
        return sparePart;
    }

    /**
     * 构建设备点检命令。
     *
     * @return 命令
     */
    private EquipmentCheckSaveCommand checkCommand() {
        EquipmentCheckSaveCommand command = new EquipmentCheckSaveCommand();
        command.setEquipmentNo("EQ001");
        command.setCheckDate(LocalDate.of(2026, 11, 4));
        command.setChecker("张三");
        command.setResult(QcStatus.CHECK_NORMAL);
        return command;
    }

    /**
     * 构建设备保存命令。
     *
     * @return 命令
     */
    private EquipmentSaveCommand equipmentCommand() {
        EquipmentSaveCommand command = new EquipmentSaveCommand();
        command.setEquipmentNo("EQ001");
        command.setName("注塑机");
        return command;
    }

    /**
     * 构建保养计划命令。
     *
     * @return 命令
     */
    private MaintenancePlanSaveCommand planCommand() {
        MaintenancePlanSaveCommand command = new MaintenancePlanSaveCommand();
        command.setEquipmentNo("EQ001");
        command.setCycleDays(30);
        command.setNextDate(LocalDate.of(2026, 11, 4));
        return command;
    }

    /**
     * 构建保养完成命令。
     *
     * @return 命令
     */
    private MaintenanceCompleteCommand completeCommand() {
        MaintenanceCompleteCommand command = new MaintenanceCompleteCommand();
        command.setCompleteDate(LocalDate.of(2026, 11, 4));
        command.setCostAmount(new BigDecimal("200"));
        command.setLaborHours(new BigDecimal("2.5"));
        command.setResult("更换润滑油");
        return command;
    }

    /**
     * 构建 OEE 命令。
     *
     * @return 命令
     */
    private OeeRecordCommand oeeCommand() {
        OeeRecordCommand command = new OeeRecordCommand();
        command.setEquipmentNo("EQ001");
        command.setRecordDate(LocalDate.of(2026, 11, 4));
        command.setPlannedMinutes(new BigDecimal("480"));
        command.setRunMinutes(new BigDecimal("432"));
        command.setDownMinutes(new BigDecimal("48"));
        command.setIdealQty(new BigDecimal("500"));
        command.setOutputQty(new BigDecimal("400"));
        command.setGoodQty(new BigDecimal("360"));
        return command;
    }

    /**
     * 构造班次汇总用 OEE 记录。
     *
     * @param shift 班次
     * @param planned 计划分钟
     * @param run 运行分钟
     * @param ideal 理论产量
     * @param output 实际产量
     * @param good 合格产量
     * @return OEE 记录
     */
    private OeeRecord shiftRecord(String shift, String planned, String run, String ideal,
                                  String output, String good) {
        OeeRecord record = new OeeRecord();
        record.setEquipmentNo("EQ001");
        record.setShift(shift);
        record.setPlannedMinutes(new BigDecimal(planned));
        record.setRunMinutes(new BigDecimal(run));
        record.setIdealQty(new BigDecimal(ideal));
        record.setOutputQty(new BigDecimal(output));
        record.setGoodQty(new BigDecimal(good));
        return record;
    }

    /**
     * 构造产线汇总用 OEE 记录。
     *
     * @param productionLine 产线
     * @param planned 计划运行分钟
     * @param run 实际运行分钟
     * @param ideal 理论产量
     * @param output 实际产量
     * @param good 合格产量
     * @return OEE 记录
     */
    private OeeRecord lineRecord(String productionLine, String planned, String run, String ideal,
                                 String output, String good) {
        OeeRecord record = new OeeRecord();
        record.setEquipmentNo("EQ001");
        record.setProductionLine(productionLine);
        record.setPlannedMinutes(new BigDecimal(planned));
        record.setRunMinutes(new BigDecimal(run));
        record.setIdealQty(new BigDecimal(ideal));
        record.setOutputQty(new BigDecimal(output));
        record.setGoodQty(new BigDecimal(good));
        return record;
    }

    /**
     * 构造趋势用 OEE 记录。
     *
     * @param recordDate 统计日期
     * @param availability 时间开动率
     * @param output 实际产量
     * @param good 合格产量
     * @param oee OEE
     * @return OEE 记录
     */
    private OeeRecord trendRecord(LocalDate recordDate, String availability, BigDecimal output,
                                  BigDecimal good, String oee) {
        OeeRecord record = new OeeRecord();
        record.setEquipmentNo("EQ001");
        record.setRecordDate(recordDate);
        record.setAvailabilityRate(new BigDecimal(availability));
        record.setPerformanceRate(BigDecimal.ONE);
        record.setQualityRate(BigDecimal.ONE);
        record.setOeeRate(new BigDecimal(oee));
        record.setOutputQty(output);
        record.setGoodQty(good);
        return record;
    }

    /**
     * 构建设备。
     *
     * @param status 状态
     * @return 设备
     */
    private Equipment equipment(String status) {
        Equipment equipment = new Equipment();
        equipment.setId(1L);
        equipment.setEquipmentNo("EQ001");
        equipment.setName("注塑机");
        equipment.setStatus(status);
        return equipment;
    }

    /**
     * 构造保养计划。
     *
     * @return 保养计划
     */
    private MaintenancePlan plan() {
        MaintenancePlan plan = new MaintenancePlan();
        plan.setId(3L);
        plan.setPlanNo("MT-202611-0001");
        plan.setEquipmentNo("EQ001");
        plan.setCycleDays(30);
        plan.setLastDate(LocalDate.of(2026, 10, 5));
        plan.setNextDate(LocalDate.of(2026, 11, 4));
        plan.setStatus(QcStatus.ENABLED);
        return plan;
    }

    /**
     * 构造保养工单。
     *
     * @return 保养工单
     */
    private MaintenanceOrder order() {
        MaintenanceOrder order = new MaintenanceOrder();
        order.setId(1L);
        order.setOrderNo("MTW-202611-0001");
        order.setEquipmentNo("EQ001");
        order.setPlanId(3L);
        order.setMaintenanceType(QcStatus.MAINTENANCE_PREVENTIVE);
        order.setStatus(QcStatus.MAINTENANCE_OPEN);
        order.setPlanDate(LocalDate.of(2026, 11, 4));
        order.setCostAmount(BigDecimal.ZERO);
        return order;
    }
}
