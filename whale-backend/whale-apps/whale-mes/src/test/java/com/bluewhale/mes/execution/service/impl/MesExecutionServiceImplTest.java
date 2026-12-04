package com.bluewhale.mes.execution.service.impl;

import com.baomidou.mybatisplus.core.MybatisConfiguration;
import com.baomidou.mybatisplus.core.metadata.TableInfoHelper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.mes.dispatch.entity.MesWorkOrderTask;
import com.bluewhale.mes.dispatch.mapper.MesWorkOrderTaskMapper;
import com.bluewhale.mes.dispatch.service.MesTaskProgressService;
import com.bluewhale.mes.entity.MesWorkOrder;
import com.bluewhale.mes.equipment.service.MesEquipmentService;
import com.bluewhale.mes.equipment.vo.MesEquipmentGateVO;
import com.bluewhale.mes.execution.dto.MesExceptionActionRequest;
import com.bluewhale.mes.execution.dto.MesExceptionCreateRequest;
import com.bluewhale.mes.execution.dto.MesMaterialIssueRequest;
import com.bluewhale.mes.execution.dto.MesReportQueryRequest;
import com.bluewhale.mes.execution.dto.MesReportRequest;
import com.bluewhale.mes.execution.dto.MesTaskActionRequest;
import com.bluewhale.mes.execution.entity.MesExceptionAction;
import com.bluewhale.mes.execution.entity.MesExceptionEvent;
import com.bluewhale.mes.execution.entity.MesMaterialIssue;
import com.bluewhale.mes.execution.entity.MesMaterialIssueLine;
import com.bluewhale.mes.execution.entity.MesProductionReport;
import com.bluewhale.mes.execution.entity.MesReportDefect;
import com.bluewhale.mes.execution.entity.MesWipSnapshot;
import com.bluewhale.mes.execution.mapper.MesExceptionActionMapper;
import com.bluewhale.mes.execution.mapper.MesExceptionEventMapper;
import com.bluewhale.mes.execution.mapper.MesMaterialIssueLineMapper;
import com.bluewhale.mes.execution.mapper.MesMaterialIssueMapper;
import com.bluewhale.mes.execution.mapper.MesMaterialReturnMapper;
import com.bluewhale.mes.execution.mapper.MesProductionReportMapper;
import com.bluewhale.mes.execution.mapper.MesReportDefectMapper;
import com.bluewhale.mes.execution.mapper.MesWipSnapshotMapper;
import com.bluewhale.mes.execution.vo.MesBatchIssueVO;
import com.bluewhale.mes.mapper.MesWorkOrderMapper;
import com.bluewhale.mes.masterdata.entity.MesDefectCode;
import com.bluewhale.mes.masterdata.entity.MesReasonCode;
import com.bluewhale.mes.masterdata.mapper.MesDefectCodeMapper;
import com.bluewhale.mes.masterdata.mapper.MesReasonCodeMapper;
import com.bluewhale.mes.masterdata.mapper.MesStationMapper;
import com.bluewhale.mes.trace.dto.MesLineSideOperationRequest;
import com.bluewhale.mes.trace.service.MesLineSideService;
import org.apache.ibatis.builder.MapperBuilderAssistant;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DuplicateKeyException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * MES 生产执行服务单元测试（M1）。
 *
 * <p>覆盖任务状态迁移、报工数量校验、在制品重算、异常状态机与领料登记，
 * Mapper 以 Mock 隔离，不依赖 MySQL。</p>
 *
 * @author BlueWhale
 */
@ExtendWith(MockitoExtension.class)
class MesExecutionServiceImplTest {

    /** 测试工单 ID */
    private static final Long WORK_ORDER_ID = 1L;

    /** 测试任务 ID */
    private static final Long TASK_ID = 11L;

    @Mock
    private MesWorkOrderTaskMapper taskMapper;

    @Mock
    private MesWorkOrderMapper mesWorkOrderMapper;

    @Mock
    private MesProductionReportMapper reportMapper;

    @Mock
    private MesReportDefectMapper reportDefectMapper;

    @Mock
    private MesWipSnapshotMapper wipMapper;

    @Mock
    private MesExceptionEventMapper exceptionMapper;

    @Mock
    private MesExceptionActionMapper exceptionActionMapper;

    @Mock
    private MesMaterialIssueMapper materialIssueMapper;

    @Mock
    private MesMaterialIssueLineMapper materialIssueLineMapper;

    @Mock
    private MesMaterialReturnMapper materialReturnMapper;

    @Mock
    private MesStationMapper stationMapper;

    @Mock
    private MesReasonCodeMapper reasonCodeMapper;

    @Mock
    private MesDefectCodeMapper defectCodeMapper;

    @Mock
    private MesTaskProgressService progressService;

    @Mock
    private MesEquipmentService equipmentService;

    @Mock
    private MesLineSideService lineSideService;

    @InjectMocks
    private MesExecutionServiceImpl executionService;

    /**
     * 初始化 MyBatis-Plus 表元数据
     */
    @BeforeAll
    static void initTableInfo() {
        MybatisConfiguration configuration = new MybatisConfiguration();
        MapperBuilderAssistant assistant = new MapperBuilderAssistant(configuration, "");
        for (Class<?> type : List.of(MesWorkOrderTask.class, MesProductionReport.class,
                MesReportDefect.class, MesWipSnapshot.class, MesReasonCode.class,
                MesDefectCode.class, MesExceptionEvent.class)) {
            TableInfoHelper.initTableInfo(assistant, type);
        }
    }

    /**
     * 开工：DISPATCHED → IN_PROGRESS 并触发工单回流
     */
    @Test
    @DisplayName("任务开工：已派工可开工")
    void startShouldTransitionFromDispatched() {
        MesWorkOrderTask task = task("DISPATCHED");
        when(taskMapper.selectById(TASK_ID)).thenReturn(task);
        when(taskMapper.updateById(any(MesWorkOrderTask.class))).thenReturn(1);

        executionService.start(TASK_ID, new MesTaskActionRequest());

        assertEquals("IN_PROGRESS", task.getStatus());
        verify(progressService).refreshWorkOrder(WORK_ORDER_ID);
    }

    /**
     * 开工：待派工状态拒绝
     */
    @Test
    @DisplayName("任务开工：未派工拒绝")
    void startShouldRejectPlannedTask() {
        when(taskMapper.selectById(TASK_ID)).thenReturn(task("PLANNED"));

        BizException exception = assertThrows(BizException.class,
                () -> executionService.start(TASK_ID, new MesTaskActionRequest()));

        assertEquals("biz.mes.execution.task-status-allowed", exception.getMessageKey());
        assertArrayEquals(new Object[]{"PLANNED", "开工"}, exception.getMessageArgs());
        verify(taskMapper, never()).updateById(any(MesWorkOrderTask.class));
    }

    /**
     * 开工：设备门禁未通过拒绝开工
     */
    @Test
    @DisplayName("任务开工：设备门禁未通过拒绝")
    void startShouldRejectWhenEquipmentGateFails() {
        MesWorkOrderTask task = task("DISPATCHED");
        when(taskMapper.selectById(TASK_ID)).thenReturn(task);
        MesEquipmentGateVO gate = new MesEquipmentGateVO();
        gate.setPassed(false);
        gate.setMessage("设备处于故障状态");
        when(equipmentService.gate("EQ-01")).thenReturn(gate);
        MesTaskActionRequest request = new MesTaskActionRequest();
        request.setEquipmentCode("EQ-01");

        BizException exception = assertThrows(BizException.class,
                () -> executionService.start(TASK_ID, request));

        assertTrue(exception.getMessage().contains("开工门禁未通过"));
        verify(taskMapper, never()).updateById(any(MesWorkOrderTask.class));
    }

    /**
     * 报工：数量走库内原子累加，写入不良明细与在制品快照
     */
    @Test
    @DisplayName("扫码报工：数量库内原子累加并写不良明细")
    void reportShouldAccumulateInDatabaseAndWriteDefects() {
        MesWorkOrderTask task = task("IN_PROGRESS");
        when(taskMapper.selectById(TASK_ID)).thenReturn(task);
        when(taskMapper.accumulateReport(eq(TASK_ID), eq(new BigDecimal("10")), eq(new BigDecimal("9")),
                eq(new BigDecimal("1")), any())).thenReturn(1);
        when(wipMapper.selectOne(any())).thenReturn(null);

        MesReportRequest request = reportRequest("10", "9", "1");
        MesReportRequest.DefectItem defect = new MesReportRequest.DefectItem();
        defect.setDefectCode("D1");
        defect.setQuantity(new BigDecimal("1"));
        request.setDefects(List.of(defect));
        /* 前端只传编码，名称由后端按主数据补快照 */
        MesDefectCode sand = new MesDefectCode();
        sand.setCode("D1");
        sand.setName("砂眼");
        when(defectCodeMapper.selectList(any())).thenReturn(List.of(sand));

        executionService.report(request);

        verify(reportMapper).insert(any(MesProductionReport.class));
        ArgumentCaptor<MesReportDefect> defectCaptor = ArgumentCaptor.forClass(MesReportDefect.class);
        verify(reportDefectMapper).insert(defectCaptor.capture());
        assertEquals("砂眼", defectCaptor.getValue().getDefectName());
        verify(wipMapper).insert(any(MesWipSnapshot.class));
        // 报工数量不再回写实体走乐观锁，避免并发下整单失败
        verify(taskMapper, never()).updateById(any(MesWorkOrderTask.class));
    }

    /**
     * 批次领用去向：按批次号查领料单，补上工单与工序
     */
    @Test
    @DisplayName("批次领用去向：领料单补工单与工序")
    void issuesByBatchShouldJoinOrderAndTask() {
        MesMaterialIssueLine line = new MesMaterialIssueLine();
        line.setIssueId(101L);
        line.setItemCode("MT-0001");
        line.setItemName("青铜锭");
        line.setBatchNo("B1");
        line.setQuantity(new BigDecimal("5"));
        when(materialIssueLineMapper.selectList(any())).thenReturn(List.of(line));

        MesMaterialIssue issue = new MesMaterialIssue();
        issue.setId(101L);
        issue.setIssueNo("MIS-1");
        issue.setWorkOrderId(1L);
        issue.setTaskId(11L);
        issue.setIssueType("ISSUE");
        issue.setIssuedAt(LocalDateTime.now());
        when(materialIssueMapper.selectBatchIds(any())).thenReturn(List.of(issue));

        MesWorkOrder order = new MesWorkOrder();
        order.setId(1L);
        order.setCode("WO-202612-0001");
        order.setName("青铜锭·第 1 批");
        when(mesWorkOrderMapper.selectBatchIds(any())).thenReturn(List.of(order));

        MesWorkOrderTask task = new MesWorkOrderTask();
        task.setId(11L);
        task.setTaskNo("TSK-202612-0001");
        task.setOperationCode("OP10");
        when(taskMapper.selectBatchIds(any())).thenReturn(List.of(task));

        List<MesBatchIssueVO> views = executionService.issuesByBatch("B1", null);

        assertEquals(1, views.size());
        assertEquals("MIS-1", views.get(0).getIssueNo());
        assertEquals("WO-202612-0001", views.get(0).getWorkOrderCode());
        assertEquals("OP10", views.get(0).getOperationCode());
        assertEquals(0, new BigDecimal("5").compareTo(views.get(0).getQuantity()));
    }

    /**
     * 批次领用去向：空批次号直接拒绝，不查库
     */
    @Test
    @DisplayName("批次领用去向：空批次号拒绝")
    void issuesByBatchShouldRejectBlankBatchNo() {
        BizException exception = assertThrows(BizException.class,
                () -> executionService.issuesByBatch("  ", null));

        assertEquals("biz.mes.execution.batch-no-required", exception.getMessageKey());
        verify(materialIssueLineMapper, never()).selectList(any());
    }

    /**
     * 报工分页：不良明细按报工单一次装配，没有明细的行返回空数组
     */
    @Test
    @DisplayName("报工分页：不良明细按报工单装配，空明细为空数组")
    void pageReportsShouldAttachDefectsByReport() {
        MesProductionReport first = new MesProductionReport();
        first.setId(1L);
        first.setReportNo("RPT-1");
        MesProductionReport second = new MesProductionReport();
        second.setId(2L);
        second.setReportNo("RPT-2");
        Page<MesProductionReport> page = new Page<>(1, 10);
        page.setRecords(List.of(first, second));
        page.setTotal(2L);
        when(reportMapper.selectPage(any(), any())).thenReturn(page);

        MesReportDefect defect = new MesReportDefect();
        defect.setReportId(1L);
        defect.setDefectCode("D1");
        defect.setDefectName("砂眼");
        defect.setQuantity(new BigDecimal("2"));
        when(reportDefectMapper.selectList(any())).thenReturn(List.of(defect));

        PageResult<com.bluewhale.mes.execution.vo.MesProductionReportVO> result =
                executionService.pageReports(new MesReportQueryRequest());

        assertEquals(1, result.getRecords().get(0).getDefects().size());
        assertEquals("砂眼", result.getRecords().get(0).getDefects().get(0).getDefectName());
        // 没有明细的单不是 null：前端靠"数组长度"判断要不要画空态
        assertNotNull(result.getRecords().get(1).getDefects());
        assertTrue(result.getRecords().get(1).getDefects().isEmpty());
    }

    /**
     * 报工：库内累加被拒时按「超派工」归因
     */
    @Test
    @DisplayName("扫码报工：库内累加被拒按超派工归因")
    void reportShouldExplainOverDispatchedWhenAtomicUpdateRejected() {
        MesWorkOrderTask task = task("IN_PROGRESS");
        task.setReportedQuantity(new BigDecimal("90"));
        MesWorkOrderTask latest = task("IN_PROGRESS");
        latest.setReportedQuantity(new BigDecimal("95"));
        when(taskMapper.selectById(TASK_ID)).thenReturn(task, latest);
        when(taskMapper.accumulateReport(any(), any(), any(), any(), any())).thenReturn(0);

        BizException exception = assertThrows(BizException.class,
                () -> executionService.report(reportRequest("10", "10", "0")));

        assertEquals("biz.mes.execution.cumulative-reported-quantity-exceed-dispatched-quantity", exception.getMessageKey());
        verify(reportMapper, never()).insert(any(MesProductionReport.class));
    }

    /**
     * 报工：库内累加被拒且状态已变时按状态提示归因
     */
    @Test
    @DisplayName("扫码报工：库内累加被拒按任务状态归因")
    void reportShouldExplainStatusWhenAtomicUpdateRejected() {
        MesWorkOrderTask task = task("IN_PROGRESS");
        when(taskMapper.selectById(TASK_ID)).thenReturn(task, task("COMPLETED"));
        when(taskMapper.accumulateReport(any(), any(), any(), any(), any())).thenReturn(0);

        BizException exception = assertThrows(BizException.class,
                () -> executionService.report(reportRequest("10", "10", "0")));

        assertEquals("biz.mes.execution.task-status-allowed", exception.getMessageKey());
        assertArrayEquals(new Object[]{"COMPLETED", "报工"}, exception.getMessageArgs());
    }

    /**
     * 报工：库内累加被拒且无法归因时回落到通用冲突提示
     */
    @Test
    @DisplayName("扫码报工：库内累加被拒无法归因时回落到通用冲突提示")
    void reportShouldFallbackToConflictMessageWhenAtomicUpdateRejected() {
        MesWorkOrderTask task = task("IN_PROGRESS");
        when(taskMapper.selectById(TASK_ID)).thenReturn(task);
        when(taskMapper.accumulateReport(any(), any(), any(), any(), any())).thenReturn(0);

        BizException exception = assertThrows(BizException.class,
                () -> executionService.report(reportRequest("10", "10", "0")));

        assertEquals("biz.mes.execution.task-was-modified-refresh-retry", exception.getMessageKey());
    }

    /**
     * 报工：并发首建在制品快照撞唯一键时退化为更新已有行，不把报工一起打回
     */
    @Test
    @DisplayName("扫码报工：并发首建快照冲突退化为更新")
    void reportShouldFallbackToWipUpdateWhenSnapshotInsertConflicts() {
        MesWorkOrderTask task = task("IN_PROGRESS");
        when(taskMapper.selectById(TASK_ID)).thenReturn(task);
        when(taskMapper.accumulateReport(any(), any(), any(), any(), any())).thenReturn(1);
        MesWipSnapshot existing = new MesWipSnapshot();
        existing.setId(99L);
        when(wipMapper.selectOne(any())).thenReturn(null, existing);
        when(wipMapper.insert(any(MesWipSnapshot.class))).thenThrow(new DuplicateKeyException("uk_mes_ex_wip_task"));

        executionService.report(reportRequest("10", "10", "0"));

        ArgumentCaptor<MesWipSnapshot> captor = ArgumentCaptor.forClass(MesWipSnapshot.class);
        verify(wipMapper).updateById(captor.capture());
        assertEquals(Long.valueOf(99L), captor.getValue().getId());
    }

    /**
     * 报工：合格 + 不良不等于报工数时拒绝
     */
    @Test
    @DisplayName("扫码报工：数量口径不一致拒绝")
    void reportShouldRejectQuantityMismatch() {
        when(taskMapper.selectById(TASK_ID)).thenReturn(task("IN_PROGRESS"));

        MesReportRequest request = reportRequest("10", "8", "1");

        BizException exception = assertThrows(BizException.class, () -> executionService.report(request));

        assertTrue(exception.getMessage().contains("必须等于报工数量"));
    }

    /**
     * 报工：累计超过已派工数量时拒绝
     */
    @Test
    @DisplayName("扫码报工：超派工数量拒绝")
    void reportShouldRejectOverDispatched() {
        MesWorkOrderTask task = task("IN_PROGRESS");
        task.setReportedQuantity(new BigDecimal("95"));
        when(taskMapper.selectById(TASK_ID)).thenReturn(task);

        BizException exception = assertThrows(BizException.class,
                () -> executionService.report(reportRequest("10", "10", "0")));

        assertTrue(exception.getMessage().contains("超过已派工数量"));
    }

    /**
     * 完工：完工数量取累计合格数
     */
    @Test
    @DisplayName("任务完工：完工数量取合格数")
    void completeShouldUseQualifiedQuantity() {
        MesWorkOrderTask task = task("IN_PROGRESS");
        task.setReportedQuantity(new BigDecimal("10"));
        task.setQualifiedQuantity(new BigDecimal("9"));
        when(taskMapper.selectById(TASK_ID)).thenReturn(task);
        when(taskMapper.updateById(any(MesWorkOrderTask.class))).thenReturn(1);
        when(wipMapper.selectOne(any())).thenReturn(null);

        executionService.complete(TASK_ID, new MesTaskActionRequest());

        assertEquals(new BigDecimal("9"), task.getCompletedQuantity());
        assertEquals("COMPLETED", task.getStatus());
    }

    /**
     * 报废：超过剩余可执行数量时拒绝
     */
    @Test
    @DisplayName("任务报废：超量拒绝")
    void scrapShouldRejectOverRemaining() {
        MesWorkOrderTask task = task("IN_PROGRESS");
        task.setScrappedQuantity(new BigDecimal("90"));
        when(taskMapper.selectById(TASK_ID)).thenReturn(task);
        MesTaskActionRequest request = new MesTaskActionRequest();
        request.setQuantity(new BigDecimal("20"));
        request.setRemark("设备故障");

        BizException exception = assertThrows(BizException.class,
                () -> executionService.scrap(TASK_ID, request));

        assertTrue(exception.getMessage().contains("超过任务剩余可执行数量"));
    }

    /**
     * 异常：确认后解决，状态按状态机迁移并记录动作
     */
    @Test
    @DisplayName("异常处理：确认与解决状态迁移")
    void exceptionShouldFollowStateMachine() {
        MesExceptionEvent event = new MesExceptionEvent();
        event.setId(3L);
        event.setStatus("OPEN");
        when(exceptionMapper.selectById(3L)).thenReturn(event);
        when(exceptionMapper.updateById(any(MesExceptionEvent.class))).thenReturn(1);

        MesExceptionActionRequest acknowledge = new MesExceptionActionRequest();
        acknowledge.setActionType("ACKNOWLEDGE");
        executionService.handleException(3L, acknowledge);
        assertEquals("ACKNOWLEDGED", event.getStatus());

        MesExceptionActionRequest resolve = new MesExceptionActionRequest();
        resolve.setActionType("RESOLVE");
        resolve.setResolution("已更换刀具");
        executionService.handleException(3L, resolve);
        assertEquals("RESOLVED", event.getStatus());
        assertNotNull(event.getResolvedAt());

        verify(exceptionActionMapper, times(2)).insert(any(MesExceptionAction.class));
    }

    /**
     * 异常上报：未关联工单与任务时拒绝
     */
    @Test
    @DisplayName("异常上报：必须关联工单或任务")
    void raiseExceptionShouldRequireAssociation() {
        MesExceptionCreateRequest request = new MesExceptionCreateRequest();
        request.setExceptionType("EQUIPMENT");
        request.setDescription("设备停机");

        BizException exception = assertThrows(BizException.class,
                () -> executionService.raiseException(request));

        assertTrue(exception.getMessage().contains("必须关联工单或任务"));
    }

    /**
     * 领料：写领料单与明细
     */
    @Test
    @DisplayName("领料登记：写领料单与明细")
    void issueMaterialShouldCreateIssueAndLines() {
        MesWorkOrder workOrder = new MesWorkOrder();
        workOrder.setId(WORK_ORDER_ID);
        when(mesWorkOrderMapper.selectById(WORK_ORDER_ID)).thenReturn(workOrder);
        MesMaterialIssueRequest request = new MesMaterialIssueRequest();
        request.setWorkOrderId(WORK_ORDER_ID);
        request.setWarehouseCode("WH01");
        MesMaterialIssueRequest.Line line = new MesMaterialIssueRequest.Line();
        line.setItemCode("M-1");
        line.setQuantity(new BigDecimal("5"));
        request.setLines(List.of(line));

        String issueNo = executionService.issueMaterial(request);

        assertTrue(issueNo.startsWith("MIS-"));
        verify(materialIssueMapper).insert(any(MesMaterialIssue.class));
        verify(materialIssueLineMapper).insert(any(MesMaterialIssueLine.class));
        verify(lineSideService, never()).issue(any(MesLineSideOperationRequest.class));
    }

    /**
     * 领料：绑定产线时联动扣减线边库存
     */
    @Test
    @DisplayName("领料登记：绑定产线联动扣减线边库存")
    void issueMaterialShouldIssueLineSideStock() {
        MesWorkOrder workOrder = new MesWorkOrder();
        workOrder.setId(WORK_ORDER_ID);
        when(mesWorkOrderMapper.selectById(WORK_ORDER_ID)).thenReturn(workOrder);
        MesMaterialIssueRequest request = new MesMaterialIssueRequest();
        request.setWorkOrderId(WORK_ORDER_ID);
        request.setWarehouseCode("WH01");
        request.setLineId(9L);
        request.setLineCode("LINE-01");
        MesMaterialIssueRequest.Line line = new MesMaterialIssueRequest.Line();
        line.setItemCode("M-1");
        line.setQuantity(new BigDecimal("5"));
        line.setBatchNo("B-1");
        request.setLines(List.of(line));

        executionService.issueMaterial(request);

        verify(lineSideService).issue(argThat(lineRequest ->
                Long.valueOf(9L).equals(lineRequest.getLineId())
                        && "LINE-01".equals(lineRequest.getLineCode())
                        && "M-1".equals(lineRequest.getItemCode())
                        && new BigDecimal("5").compareTo(lineRequest.getQuantity()) == 0
                        && "B-1".equals(lineRequest.getBatchNo())
                        && lineRequest.getRemark().startsWith("生产领料联动：")));
    }

    /**
     * 领料：产线 ID 与编码未成对填写时拒绝
     */
    @Test
    @DisplayName("领料登记：产线 ID 与编码必须成对")
    void issueMaterialShouldRejectUnpairedLine() {
        MesWorkOrder workOrder = new MesWorkOrder();
        workOrder.setId(WORK_ORDER_ID);
        when(mesWorkOrderMapper.selectById(WORK_ORDER_ID)).thenReturn(workOrder);
        MesMaterialIssueRequest request = new MesMaterialIssueRequest();
        request.setWorkOrderId(WORK_ORDER_ID);
        request.setWarehouseCode("WH01");
        request.setLineId(9L);
        MesMaterialIssueRequest.Line line = new MesMaterialIssueRequest.Line();
        line.setItemCode("M-1");
        line.setQuantity(new BigDecimal("5"));
        request.setLines(List.of(line));

        BizException exception = assertThrows(BizException.class,
                () -> executionService.issueMaterial(request));

        assertTrue(exception.getMessage().contains("必须同时填写"));
        verify(materialIssueMapper, never()).insert(any(MesMaterialIssue.class));
        verify(lineSideService, never()).issue(any(MesLineSideOperationRequest.class));
    }

    /**
     * 构建任务
     *
     * @param status 状态
     * @return 任务
     */
    private MesWorkOrderTask task(String status) {
        MesWorkOrderTask task = new MesWorkOrderTask();
        task.setId(TASK_ID);
        task.setTaskNo("T-1");
        task.setWorkOrderId(WORK_ORDER_ID);
        task.setWorkOrderCode("WO-1");
        task.setSeqNo(1);
        task.setOperationCode("OP10");
        task.setOperationName("工序 10");
        task.setPlannedQuantity(new BigDecimal("100"));
        task.setDispatchedQuantity(new BigDecimal("100"));
        task.setReportedQuantity(BigDecimal.ZERO);
        task.setQualifiedQuantity(BigDecimal.ZERO);
        task.setDefectQuantity(BigDecimal.ZERO);
        task.setCompletedQuantity(BigDecimal.ZERO);
        task.setScrappedQuantity(BigDecimal.ZERO);
        task.setStatus(status);
        task.setPriority("NORMAL");
        task.setVersion(1);
        return task;
    }

    /**
     * 构建报工请求
     *
     * @param report    报工数量
     * @param qualified 合格数量
     * @param defect    不良数量
     * @return 报工请求
     */
    private MesReportRequest reportRequest(String report, String qualified, String defect) {
        MesReportRequest request = new MesReportRequest();
        request.setTaskId(TASK_ID);
        request.setReportQuantity(new BigDecimal(report));
        request.setQualifiedQuantity(new BigDecimal(qualified));
        request.setDefectQuantity(new BigDecimal(defect));
        request.setReporter("operator");
        return request;
    }
}
