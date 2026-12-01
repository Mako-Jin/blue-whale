package com.bluewhale.erp.qc.application.service;

import com.bluewhale.common.core.result.PageResult;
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
import com.bluewhale.erp.qc.application.view.MaintenancePlanView;
import com.bluewhale.erp.qc.application.view.OeeCollectBatchView;
import com.bluewhale.erp.qc.application.view.OeeLineSummaryView;
import com.bluewhale.erp.qc.application.view.OeeRecordView;
import com.bluewhale.erp.qc.application.view.OeeShiftSummaryView;
import com.bluewhale.erp.qc.application.view.OeeTrendView;
import com.bluewhale.erp.qc.application.view.SparePartView;
import com.bluewhale.erp.qc.domain.model.QcQuery;

import java.time.LocalDate;
import java.util.List;

/**
 * 设备、保养与 OEE 应用服务。
 *
 * @author BlueWhale
 */
public interface EquipmentAppService {

    /**
     * 分页查询设备。
     *
     * @param query 查询条件
     * @return 设备分页
     */
    PageResult<EquipmentView> pageEquipment(QcQuery query);

    /**
     * 新增设备档案。
     *
     * @param command 保存命令
     * @return 设备
     */
    EquipmentView createEquipment(EquipmentSaveCommand command);

    /**
     * 编辑设备档案。
     *
     * @param equipmentNo 设备编码
     * @param command 保存命令
     * @return 设备
     */
    EquipmentView updateEquipment(String equipmentNo, EquipmentSaveCommand command);

    /**
     * 设备资产计提折旧（直线法，同一期间只允许一次）。
     *
     * @param equipmentNo 设备编码
     * @param periodCode 折旧期间 yyyyMM（空表示当前月份）
     * @return 设备
     */
    EquipmentView depreciateEquipment(String equipmentNo, String periodCode);

    /**
     * 分页查询设备点检记录。
     *
     * @param query 查询条件
     * @return 点检记录分页
     */
    PageResult<EquipmentCheckView> pageChecks(QcQuery query);

    /**
     * 保存设备点检记录（同设备同日期覆盖同一记录）。
     *
     * @param command 保存命令
     * @return 点检记录
     */
    EquipmentCheckView saveCheck(EquipmentCheckSaveCommand command);

    /**
     * 分页查询保养计划。
     *
     * @param query 查询条件
     * @return 保养计划分页
     */
    PageResult<MaintenancePlanView> pagePlans(QcQuery query);

    /**
     * 新增保养计划。
     *
     * @param command 保存命令
     * @return 保养计划
     */
    MaintenancePlanView createPlan(MaintenancePlanSaveCommand command);

    /**
     * 编辑保养计划。
     *
     * @param id 主键
     * @param command 保存命令
     * @return 保养计划
     */
    MaintenancePlanView updatePlan(Long id, MaintenancePlanSaveCommand command);

    /**
     * 分页查询保养工单。
     *
     * @param query 查询条件
     * @return 保养工单分页
     */
    PageResult<MaintenanceOrderView> pageOrders(QcQuery query);

    /**
     * 新增保养工单。
     *
     * @param command 创建命令
     * @return 保养工单
     */
    MaintenanceOrderView createOrder(MaintenanceOrderCreateCommand command);

    /**
     * 完成保养工单并推进保养计划。
     *
     * @param id 主键
     * @param command 完成命令
     * @return 保养工单
     */
    MaintenanceOrderView completeOrder(Long id, MaintenanceCompleteCommand command);

    /**
     * 保养工单派工（登记维修人）。
     *
     * @param id 主键
     * @param command 派工命令
     * @return 保养工单
     */
    MaintenanceOrderView assignOrder(Long id, MaintenanceOrderAssignCommand command);

    /**
     * 分页查询 OEE 记录。
     *
     * @param query 查询条件
     * @return OEE 分页
     */
    PageResult<OeeRecordView> pageOee(QcQuery query);

    /**
     * 记录 OEE 数据（同设备同日期幂等覆盖）。
     *
     * @param command OEE 命令
     * @return OEE 记录
     */
    OeeRecordView recordOee(OeeRecordCommand command);

    /**
     * 批量采集 OEE 数据（MES / SCADA 推送，按批次号幂等）。
     *
     * @param command 采集命令
     * @return 采集批次
     */
    OeeCollectBatchView collectOee(OeeCollectCommand command);

    /**
     * 分页查询 OEE 采集批次。
     *
     * @param query 查询条件
     * @return 采集批次分页
     */
    PageResult<OeeCollectBatchView> pageOeeCollectBatches(QcQuery query);

    /**
     * 查询 OEE 月度趋势（按月平均各分项率）。
     *
     * @param equipmentNo 设备编码（可空，空表示全部设备）
     * @param months 统计月份数（空或非法回退默认 6，上限 24）
     * @return 月度趋势
     */
    List<OeeTrendView> oeeTrend(String equipmentNo, Integer months);

    /**
     * 按班次汇总 OEE（加权计算分项率）。
     *
     * @param equipmentNo 设备编码（可空，空表示全部设备）
     * @param fromDate 统计日期起（可空，默认近 30 天）
     * @param toDate 统计日期止（可空，默认今天）
     * @return 班次汇总
     */
    List<OeeShiftSummaryView> oeeShiftSummary(String equipmentNo, LocalDate fromDate, LocalDate toDate);

    /**
     * 按产线汇总 OEE（加权计算分项率）。
     *
     * @param equipmentNo 设备编码（可空，空表示全部设备）
     * @param fromDate 统计日期起（可空，默认近 30 天）
     * @param toDate 统计日期止（可空，默认今天）
     * @return 产线汇总
     */
    List<OeeLineSummaryView> oeeLineSummary(String equipmentNo, LocalDate fromDate, LocalDate toDate);

    /**
     * 分页查询设备备件。
     *
     * @param query 查询条件
     * @return 备件分页
     */
    PageResult<SparePartView> pageSpareParts(QcQuery query);

    /**
     * 新增设备备件。
     *
     * @param command 保存命令
     * @return 备件
     */
    SparePartView createSparePart(SparePartSaveCommand command);

    /**
     * 编辑设备备件。
     *
     * @param spareNo 备件编号
     * @param command 保存命令
     * @return 备件
     */
    SparePartView updateSparePart(String spareNo, SparePartSaveCommand command);
}
