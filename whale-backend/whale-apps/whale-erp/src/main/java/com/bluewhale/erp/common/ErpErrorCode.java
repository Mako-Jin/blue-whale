package com.bluewhale.erp.common;

import com.bluewhale.common.core.exception.BizException;

import java.util.Map;

/**
 * ERP 业务错误码。
 *
 * <p>段位约定：{@code 400xx} 参数与业务校验失败，{@code 404xx} 资源不存在
 * （跨租户一律按不存在处理），{@code 409xx} 状态冲突。</p>
 *
 * @author BlueWhale
 */
public final class ErpErrorCode {

    /** 金额非法（必须大于 0 且最多 2 位小数） */
    public static final int AMOUNT_INVALID = 40001;

    /** 科目不存在或已停用 */
    public static final int ACCOUNT_INVALID = 40002;

    /** 科目编码已存在 */
    public static final int ACCOUNT_CODE_CONFLICT = 40901;

    /** 会计期间不存在 */
    public static final int PERIOD_NOT_FOUND = 40401;

    /** 会计期间已关账，禁止记账 */
    public static final int PERIOD_CLOSED = 40902;

    /** 会计期间状态不允许该操作 */
    public static final int PERIOD_STATE_CONFLICT = 40903;

    /** 客户不存在或已停用 */
    public static final int CUSTOMER_INVALID = 40003;

    /** 科目不存在 */
    public static final int ACCOUNT_NOT_FOUND = 40405;

    /** 客户不存在 */
    public static final int CUSTOMER_NOT_FOUND = 40406;

    /** 仓库不存在 */
    public static final int WAREHOUSE_NOT_FOUND = 40407;

    /** 客户编码已存在 */
    public static final int CUSTOMER_CODE_CONFLICT = 40904;

    /** 仓库编码已存在 */
    public static final int WAREHOUSE_CODE_CONFLICT = 40905;

    /** 凭证不存在 */
    public static final int VOUCHER_NOT_FOUND = 40402;

    /** 凭证没有分录 */
    public static final int VOUCHER_LINE_EMPTY = 40004;

    /** 凭证借贷不平衡 */
    public static final int VOUCHER_UNBALANCED = 40005;

    /** 凭证状态不允许该操作 */
    public static final int VOUCHER_STATE_CONFLICT = 40906;

    /** 凭证日期不在会计期间内 */
    public static final int VOUCHER_DATE_INVALID = 40006;

    /** 单据日期非法（如到期日早于单据日期） */
    public static final int DOC_DATE_INVALID = 40007;

    /** 应收单不存在 */
    public static final int RECEIVABLE_NOT_FOUND = 40403;

    /** 应付单不存在 */
    public static final int PAYABLE_NOT_FOUND = 40404;

    /** 单据号已存在 */
    public static final int DOC_NO_CONFLICT = 40907;

    /** 核销金额超过未核销余额 */
    public static final int SETTLE_EXCEEDED = 40908;

    /** 台账已结清或已核销坏账，不能再操作 */
    public static final int LEDGER_CLOSED = 40909;

    /** 坏账计提金额超过未核销余额 */
    public static final int BAD_DEBT_EXCEEDED = 40910;

    /** 物料不存在、已停用或未维护 */
    public static final int ITEM_INVALID = 40011;

    /** 数量非法（必须大于 0 且最多 4 位小数） */
    public static final int QUANTITY_INVALID = 40012;

    /** 单价非法 */
    public static final int PRICE_INVALID = 40013;

    /** 采购订单不存在 */
    public static final int PURCHASE_ORDER_NOT_FOUND = 40408;

    /** 销售订单不存在 */
    public static final int SALES_ORDER_NOT_FOUND = 40409;

    /** 库存记录不存在 */
    public static final int STOCK_NOT_FOUND = 40410;

    /** 供应商不存在或已停用 */
    public static final int SUPPLIER_INVALID = 40014;

    /** 单据状态不允许该操作 */
    public static final int ORDER_STATE_CONFLICT = 40911;

    /** 收货数量超过订单未收数量 */
    public static final int RECEIVE_EXCEEDED = 40912;

    /** 发货数量超过订单未发数量 */
    public static final int SHIP_EXCEEDED = 40913;

    /** 库存不足，禁止负库存 */
    public static final int NEGATIVE_STOCK = 40914;

    /** 客户信用额度不足 */
    public static final int CREDIT_LIMIT_EXCEEDED = 40915;

    /** 调拨单不存在 */
    public static final int TRANSFER_NOT_FOUND = 40411;

    /** 盘点单不存在 */
    public static final int STOCKTAKE_NOT_FOUND = 40412;

    /** 调拨参数非法（同仓调拨或仓库停用） */
    public static final int TRANSFER_INVALID = 40015;

    /** 调拨单状态不允许该操作 */
    public static final int TRANSFER_STATE_CONFLICT = 40916;

    /** 盘点单状态不允许该操作 */
    public static final int STOCKTAKE_STATE_CONFLICT = 40917;

    /** 需求预测不存在 */
    public static final int FORECAST_NOT_FOUND = 40413;

    /** 主生产计划不存在 */
    public static final int MPS_NOT_FOUND = 40414;

    /** 生产订单不存在 */
    public static final int PRODUCTION_ORDER_NOT_FOUND = 40415;

    /** 生产计划参数非法（仓库停用、日期倒挂等） */
    public static final int MFG_INVALID = 40016;

    /** 生产单据状态不允许该操作 */
    public static final int MFG_STATE_CONFLICT = 40918;

    /** 领料数量超过需求数量 */
    public static final int MATERIAL_ISSUE_EXCEEDED = 40919;

    /** 存在未领完的用料，禁止完工入库 */
    public static final int MATERIAL_NOT_ISSUED = 40920;

    /** 完工数量超过计划数量 */
    public static final int PRODUCTION_COMPLETE_EXCEEDED = 40921;

    /** 人力参数非法（组织、员工、考勤、薪资与绩效校验失败） */
    public static final int HR_INVALID = 40017;

    /** 组织不存在 */
    public static final int ORG_NOT_FOUND = 40416;

    /** 员工不存在 */
    public static final int EMPLOYEE_NOT_FOUND = 40417;

    /** 员工异动单不存在 */
    public static final int EMPLOYMENT_CHANGE_NOT_FOUND = 40418;

    /** 考勤记录不存在 */
    public static final int ATTENDANCE_NOT_FOUND = 40419;

    /** 薪资批次不存在 */
    public static final int PAYROLL_NOT_FOUND = 40420;

    /** 绩效周期不存在 */
    public static final int PERFORMANCE_CYCLE_NOT_FOUND = 40421;

    /** 绩效指标不存在 */
    public static final int KPI_NOT_FOUND = 40422;

    /** 人力单据状态不允许该操作 */
    public static final int HR_STATE_CONFLICT = 40922;

    /** 薪资期间已存在批次 */
    public static final int PAYROLL_PERIOD_CONFLICT = 40923;

    /** 员工编号已存在 */
    public static final int EMPLOYEE_CODE_CONFLICT = 40924;

    /** 组织编码已存在 */
    public static final int ORG_CODE_CONFLICT = 40925;

    /** 质量与设备参数非法（检验、不合格品、设备、量具校验失败） */
    public static final int QC_INVALID = 40018;

    /** 检验项未全部录入结论，不可判定 */
    public static final int INSPECTION_ITEM_INCOMPLETE = 40019;

    /** 不合格品处置方式必填 */
    public static final int NCR_DISPOSITION_REQUIRED = 40020;

    /** OEE 参数非法（计划工时、产量或合格量校验失败） */
    public static final int OEE_PARAM_INVALID = 40021;

    /** 检验单不存在 */
    public static final int INSPECTION_NOT_FOUND = 40423;

    /** 不合格品单不存在 */
    public static final int NCR_NOT_FOUND = 40424;

    /** 设备不存在 */
    public static final int EQUIPMENT_NOT_FOUND = 40425;

    /** 保养计划不存在 */
    public static final int MAINTENANCE_PLAN_NOT_FOUND = 40426;

    /** 保养工单不存在 */
    public static final int MAINTENANCE_ORDER_NOT_FOUND = 40427;

    /** 量具不存在 */
    public static final int TOOL_NOT_FOUND = 40428;

    /** 校准计划不存在 */
    public static final int CALIBRATION_PLAN_NOT_FOUND = 40429;

    /** 量具借还记录不存在 */
    public static final int TOOL_LOAN_NOT_FOUND = 40463;

    /** 设备备件不存在 */
    public static final int SPARE_PART_NOT_FOUND = 40464;

    /** FMEA 条目不存在 */
    public static final int FMEA_NOT_FOUND = 40465;

    /** 质量单据状态不允许该操作 */
    public static final int QC_STATE_CONFLICT = 40926;

    /** 检验单号已存在 */
    public static final int INSPECTION_ORDER_NO_CONFLICT = 40927;

    /** 设备编码已存在 */
    public static final int EQUIPMENT_CODE_CONFLICT = 40928;

    /** 量具编号已存在 */
    public static final int TOOL_CODE_CONFLICT = 40929;

    /** 备件编号已存在 */
    public static final int SPARE_PART_CODE_CONFLICT = 40968;

    /** 量具校准已过期，不可用于检验 */
    public static final int TOOL_EXPIRED = 40930;

    /** 该来源已存在不合格品单 */
    public static final int NCR_ALREADY_EXISTS = 40931;

    /** 分析与报表参数非法（维度、指标、周期、阈值校验失败） */
    public static final int ANALYTICS_INVALID = 40022;

    /** 驾驶舱快照不存在 */
    public static final int SNAPSHOT_NOT_FOUND = 40430;

    /** 报表定义不存在 */
    public static final int REPORT_NOT_FOUND = 40431;

    /** 报表计划不存在 */
    public static final int REPORT_SCHEDULE_NOT_FOUND = 40432;

    /** 预警规则不存在 */
    public static final int ALERT_RULE_NOT_FOUND = 40433;

    /** 预警事件不存在 */
    public static final int ALERT_EVENT_NOT_FOUND = 40434;

    /** 分析单据状态不允许该操作 */
    public static final int ALERT_STATE_CONFLICT = 40932;

    /** 报表编号已存在 */
    public static final int REPORT_NO_CONFLICT = 40933;

    /** 报表计划编号已存在 */
    public static final int SCHEDULE_NO_CONFLICT = 40934;

    /** 预警规则编号已存在 */
    public static final int ALERT_RULE_NO_CONFLICT = 40935;

    /** 预警计划建议不存在 */
    public static final int ALERT_PLAN_NOT_FOUND = 40466;

    /** 预警事件已存在未取消的计划建议 */
    public static final int ALERT_PLAN_ALREADY_EXISTS = 40969;

    /** 退货参数非法（源订单未收货/发货、仓库或行号不正确） */
    public static final int RETURN_INVALID = 40023;

    /** 采购退货单不存在 */
    public static final int PURCHASE_RETURN_NOT_FOUND = 40435;

    /** 销售退货单不存在 */
    public static final int SALES_RETURN_NOT_FOUND = 40436;

    /** 采购申请单不存在 */
    public static final int PURCHASE_REQUISITION_NOT_FOUND = 40437;

    /** 销售报价单不存在 */
    public static final int SALES_QUOTATION_NOT_FOUND = 40438;

    /** 价目表记录不存在或日期不匹配 */
    public static final int PRICE_LIST_NOT_FOUND = 40440;

    /** 退货数量超过订单可退数量 */
    public static final int RETURN_QUANTITY_EXCEEDED = 40936;

    /** 退货单状态不允许该操作 */
    public static final int RETURN_STATE_CONFLICT = 40937;

    /** 退货冲减额超过往来未核销余额 */
    public static final int RETURN_OFFSET_EXCEEDED = 40938;

    /** 价目表同「类型 + 往来方 + 物料」已存在 */
    public static final int PRICE_LIST_CONFLICT = 40940;

    /** 安全库存参数非法（数量为负或上限低于安全量） */
    public static final int SAFETY_STOCK_INVALID = 40024;

    /** 安全库存记录不存在 */
    public static final int SAFETY_STOCK_NOT_FOUND = 40439;

    /** 安全库存同「仓库 + 物料」配置已存在 */
    public static final int SAFETY_STOCK_CONFLICT = 40941;

    /** MRP 参数非法（需求行为空、数量越界、BOM 与物料不符） */
    public static final int MRP_INVALID = 40025;

    /** PDM BOM 快照拉取失败或快照不完整 */
    public static final int MRP_BOM_FETCH_FAILED = 40026;

    /** MRP 运行记录不存在 */
    public static final int MRP_RUN_NOT_FOUND = 40441;

    /** MRP 计划订单不存在 */
    public static final int MRP_PLANNED_ORDER_NOT_FOUND = 40442;

    /** CRP 参数非法（日期区间越界或工作中心编码为空） */
    public static final int CRP_INVALID = 40027;

    /** PDM 工艺路线快照拉取失败 */
    public static final int ROUTING_FETCH_FAILED = 40028;

    /** 生产工序参数非法（报工数量为负或超出计划） */
    public static final int OPERATION_INVALID = 40029;

    /** 工作中心不存在 */
    public static final int WORK_CENTER_NOT_FOUND = 40443;

    /** 生产工序不存在 */
    public static final int PRODUCTION_OPERATION_NOT_FOUND = 40444;

    /** 工作中心编码已存在 */
    public static final int WORK_CENTER_CODE_CONFLICT = 40942;

    /** 工序报工数量超过计划数量 */
    public static final int OPERATION_REPORT_EXCEEDED = 40943;

    /** 退料数量超过已领数量 */
    public static final int MATERIAL_RETURN_EXCEEDED = 40944;

    /** 报废数量超过已领数量 */
    public static final int MATERIAL_SCRAP_EXCEEDED = 40945;

    /** MES 下发或拉取失败（服务不可达、契约异常） */
    public static final int MES_GATEWAY_FAILED = 40030;

    /** MES 回传报文非法（事件键、单号或数量缺失） */
    public static final int MES_CALLBACK_INVALID = 40031;

    /** MES 回传与当前订单状态冲突（不可人工确认入库） */
    public static final int MES_CALLBACK_STATE_CONFLICT = 40946;

    /** 批次参数非法（批次号为空、有效期早于生产日期等） */
    public static final int BATCH_INVALID = 40032;

    /** 批次不存在或未登记 */
    public static final int BATCH_NOT_FOUND = 40445;

    /** 批次可用数量不足，禁止按批次负库存 */
    public static final int BATCH_QUANTITY_EXCEEDED = 40947;

    /** 固定资产参数非法（原值/使用月数/残值率等） */
    public static final int ASSET_INVALID = 40033;

    /** 固定资产不存在 */
    public static final int ASSET_NOT_FOUND = 40446;

    /** 该期间已完成折旧计提，禁止重复计提 */
    public static final int ASSET_PERIOD_ALREADY_DEPRECIATED = 40948;

    /** 资产已处置，不允许再次操作 */
    public static final int ASSET_ALREADY_DISPOSED = 40949;

    /** 成本核算参数非法（期间、成本中心、成本类型或分摊数量校验失败） */
    public static final int COST_INVALID = 40034;

    /** 成本归集记录不存在 */
    public static final int COST_NOT_FOUND = 40447;

    /** 该期间已完成成本分摊，禁止重复运行 */
    public static final int COST_PERIOD_ALREADY_ALLOCATED = 40950;

    /** 预算参数非法（期间、科目编码或预算金额校验失败） */
    public static final int BUDGET_INVALID = 40035;

    /** 资金参数非法（期间、账户、方向、类别或计划金额校验失败） */
    public static final int FUND_INVALID = 40036;

    /** 银行账户不存在 */
    public static final int BANK_ACCOUNT_NOT_FOUND = 40449;

    /** 银行账户编码已存在 */
    public static final int BANK_ACCOUNT_CODE_CONFLICT = 40951;

    /** 票据参数非法（票号、类型、往来方、承兑行、金额或日期校验失败） */
    public static final int NOTE_INVALID = 40037;

    /** 票据不存在 */
    public static final int NOTE_NOT_FOUND = 40450;

    /** 票据号码已存在 */
    public static final int NOTE_NO_CONFLICT = 40952;

    /** 票据当前状态不允许该流转 */
    public static final int NOTE_STATE_CONFLICT = 40953;

    /** 劳动合同参数非法（合同编号、类型、日期或终止原因校验失败） */
    public static final int HR_CONTRACT_INVALID = 40038;

    /** 劳动合同不存在 */
    public static final int HR_CONTRACT_NOT_FOUND = 40451;

    /** 合同编号已存在 */
    public static final int HR_CONTRACT_NO_CONFLICT = 40954;

    /** 劳动合同当前状态不允许该操作 */
    public static final int HR_CONTRACT_STATE_CONFLICT = 40955;

    /** 招聘参数非法（候选人、面试或 Offer 校验失败） */
    public static final int HR_RECRUIT_INVALID = 40039;

    /** 候选人不存在 */
    public static final int CANDIDATE_NOT_FOUND = 40452;

    /** 招聘 Offer 不存在 */
    public static final int OFFER_NOT_FOUND = 40453;

    /** 候选人当前状态不允许该操作 */
    public static final int CANDIDATE_STATE_CONFLICT = 40956;

    /** Offer 当前状态不允许该操作 */
    public static final int OFFER_STATE_CONFLICT = 40957;

    /** 候选人编号已存在 */
    public static final int CANDIDATE_CODE_CONFLICT = 40958;

    /** 考勤增强参数非法（班次编码/名称、上下班时间、工时或排班信息校验失败） */
    public static final int HR_ATTENDANCE_INVALID = 40040;

    /** 班次不存在 */
    public static final int SHIFT_NOT_FOUND = 40454;

    /** 班次编码已存在 */
    public static final int SHIFT_CODE_CONFLICT = 40959;

    /** 专项附加扣除参数非法（员工、类型、金额或状态校验失败） */
    public static final int HR_PAYROLL_DEDUCTION_INVALID = 40041;

    /** 专项附加扣除配置不存在 */
    public static final int DEDUCTION_NOT_FOUND = 40456;

    /** 同一员工同一扣除类型已配置 */
    public static final int DEDUCTION_CONFLICT = 40961;

    /** 年终奖参数非法（员工、年度或奖金金额校验失败） */
    public static final int BONUS_INVALID = 40042;

    /** 年终奖记录不存在 */
    public static final int BONUS_NOT_FOUND = 40457;

    /** 该员工该年度年终奖已存在 */
    public static final int BONUS_CONFLICT = 40962;

    /** 薪资项参数非法（编码、名称、类型或金额校验失败） */
    public static final int PAYROLL_ITEM_INVALID = 40043;

    /** 薪资项不存在 */
    public static final int PAYROLL_ITEM_NOT_FOUND = 40458;

    /** 薪资项编码已存在 */
    public static final int PAYROLL_ITEM_CONFLICT = 40963;

    /** 编制参数非法（组织、岗位、编制数或状态校验失败） */
    public static final int HEADCOUNT_INVALID = 40044;

    /** 编制记录不存在 */
    public static final int HEADCOUNT_NOT_FOUND = 40459;

    /** 同一组织同一岗位的编制已存在 */
    public static final int HEADCOUNT_CONFLICT = 40964;

    /** 岗位职级参数非法（编码、名称、职级或状态校验失败） */
    public static final int POSITION_INVALID = 40045;

    /** 岗位不存在 */
    public static final int POSITION_NOT_FOUND = 40460;

    /** 岗位编码已存在 */
    public static final int POSITION_CONFLICT = 40965;

    /** 调薪参数非法（员工、年度、比例或生效日期校验失败） */
    public static final int SALARY_ADJUST_INVALID = 40046;

    /** 调薪建议不存在 */
    public static final int SALARY_ADJUST_NOT_FOUND = 40461;

    /** 该员工该年度调薪建议已存在 */
    public static final int SALARY_ADJUST_CONFLICT = 40966;

    /** 年度汇算参数非法（员工、纳税年度或金额校验失败） */
    public static final int ANNUAL_SETTLE_INVALID = 40047;

    /** 年度汇算记录不存在 */
    public static final int ANNUAL_SETTLE_NOT_FOUND = 40462;

    /** 该员工该纳税年度汇算记录已存在 */
    public static final int ANNUAL_SETTLE_CONFLICT = 40967;

    /** 报表导出渲染失败（PDF 生成或字体加载异常） */
    public static final int REPORT_EXPORT_FAILED = 40048;

    /** 报表异步导出任务不存在 */
    public static final int REPORT_EXPORT_TASK_NOT_FOUND = 40448;

    /** 报表异步导出任务未完成，不可下载 */
    public static final int REPORT_EXPORT_TASK_NOT_READY = 40049;

    /** 报表异步导出任务状态不允许该操作（仅失败任务可重试） */
    public static final int REPORT_EXPORT_TASK_STATE_INVALID = 40939;

    /** 错误码与默认提示语 */
    private static final Map<Integer, String> MESSAGES = Map.ofEntries(
            Map.entry(AMOUNT_INVALID, "金额必须大于 0，且最多保留 2 位小数"),
            Map.entry(ACCOUNT_INVALID, "科目不存在、已停用或不是末级科目"),
            Map.entry(ACCOUNT_CODE_CONFLICT, "科目编码已存在"),
            Map.entry(PERIOD_NOT_FOUND, "会计期间不存在，请先维护期间"),
            Map.entry(PERIOD_CLOSED, "会计期间已关账，禁止记账；如需调整请使用红冲"),
            Map.entry(PERIOD_STATE_CONFLICT, "会计期间状态不允许该操作"),
            Map.entry(CUSTOMER_INVALID, "客户不存在或已停用"),
            Map.entry(ACCOUNT_NOT_FOUND, "科目不存在或无权访问"),
            Map.entry(CUSTOMER_NOT_FOUND, "客户不存在或无权访问"),
            Map.entry(WAREHOUSE_NOT_FOUND, "仓库不存在或无权访问"),
            Map.entry(CUSTOMER_CODE_CONFLICT, "客户编码已存在"),
            Map.entry(WAREHOUSE_CODE_CONFLICT, "仓库编码已存在"),
            Map.entry(VOUCHER_NOT_FOUND, "凭证不存在或无权访问"),
            Map.entry(VOUCHER_LINE_EMPTY, "凭证至少需要一条分录"),
            Map.entry(VOUCHER_UNBALANCED, "凭证借贷不平衡"),
            Map.entry(VOUCHER_STATE_CONFLICT, "凭证当前状态不允许该操作"),
            Map.entry(VOUCHER_DATE_INVALID, "凭证日期不在任何会计期间内"),
            Map.entry(DOC_DATE_INVALID, "单据日期非法，请检查到期日"),
            Map.entry(RECEIVABLE_NOT_FOUND, "应收单不存在或无权访问"),
            Map.entry(PAYABLE_NOT_FOUND, "应付单不存在或无权访问"),
            Map.entry(DOC_NO_CONFLICT, "单据号已存在"),
            Map.entry(SETTLE_EXCEEDED, "核销金额不能超过未核销余额"),
            Map.entry(LEDGER_CLOSED, "台账已结清或已核销坏账，不能继续操作"),
            Map.entry(BAD_DEBT_EXCEEDED, "坏账计提金额不能超过未核销余额"),
            Map.entry(ITEM_INVALID, "物料不存在、已停用或未维护"),
            Map.entry(SUPPLIER_INVALID, "供应商不存在或已停用"),
            Map.entry(QUANTITY_INVALID, "数量必须大于 0，且最多保留 4 位小数"),
            Map.entry(PRICE_INVALID, "单价必须大于 0，且最多保留 2 位小数"),
            Map.entry(PURCHASE_ORDER_NOT_FOUND, "采购订单不存在或无权访问"),
            Map.entry(SALES_ORDER_NOT_FOUND, "销售订单不存在或无权访问"),
            Map.entry(STOCK_NOT_FOUND, "库存记录不存在或无权访问"),
            Map.entry(ORDER_STATE_CONFLICT, "单据状态不允许该操作"),
            Map.entry(RECEIVE_EXCEEDED, "收货数量超过订单未收数量"),
            Map.entry(SHIP_EXCEEDED, "发货数量超过订单未发数量"),
            Map.entry(NEGATIVE_STOCK, "库存不足，禁止负库存"),
            Map.entry(CREDIT_LIMIT_EXCEEDED, "客户信用额度不足"),
            Map.entry(TRANSFER_NOT_FOUND, "调拨单不存在或无权访问"),
            Map.entry(STOCKTAKE_NOT_FOUND, "盘点单不存在或无权访问"),
            Map.entry(TRANSFER_INVALID, "调拨仓库非法：调出与调入仓库必须不同且均可用"),
            Map.entry(TRANSFER_STATE_CONFLICT, "调拨单当前状态不允许该操作"),
            Map.entry(STOCKTAKE_STATE_CONFLICT, "盘点单当前状态不允许该操作"),
            Map.entry(FORECAST_NOT_FOUND, "需求预测不存在或无权访问"),
            Map.entry(MPS_NOT_FOUND, "主生产计划不存在或无权访问"),
            Map.entry(PRODUCTION_ORDER_NOT_FOUND, "生产订单不存在或无权访问"),
            Map.entry(MFG_INVALID, "生产计划参数非法，请检查仓库、日期与物料"),
            Map.entry(MFG_STATE_CONFLICT, "生产单据当前状态不允许该操作"),
            Map.entry(MATERIAL_ISSUE_EXCEEDED, "领料数量超过用料需求数量"),
            Map.entry(MATERIAL_NOT_ISSUED, "存在未领完的用料，禁止完工入库"),
            Map.entry(PRODUCTION_COMPLETE_EXCEEDED, "完工数量超过计划生产数量"),
            Map.entry(HR_INVALID, "人力模块参数非法，请检查组织、员工、考勤或薪资数据"),
            Map.entry(ORG_NOT_FOUND, "组织不存在或无权访问"),
            Map.entry(EMPLOYEE_NOT_FOUND, "员工不存在或无权访问"),
            Map.entry(EMPLOYMENT_CHANGE_NOT_FOUND, "员工异动单不存在或无权访问"),
            Map.entry(ATTENDANCE_NOT_FOUND, "考勤记录不存在或无权访问"),
            Map.entry(PAYROLL_NOT_FOUND, "薪资批次不存在或无权访问"),
            Map.entry(PERFORMANCE_CYCLE_NOT_FOUND, "绩效周期不存在或无权访问"),
            Map.entry(KPI_NOT_FOUND, "绩效指标不存在或无权访问"),
            Map.entry(HR_STATE_CONFLICT, "人力单据当前状态不允许该操作"),
            Map.entry(PAYROLL_PERIOD_CONFLICT, "该薪资期间已存在批次，请勿重复创建"),
            Map.entry(EMPLOYEE_CODE_CONFLICT, "员工编号已存在"),
            Map.entry(ORG_CODE_CONFLICT, "组织编码已存在"),
            Map.entry(QC_INVALID, "质量与设备参数非法，请检查检验、设备或量具数据"),
            Map.entry(INSPECTION_ITEM_INCOMPLETE, "检验项未全部录入结论，不能判定整单"),
            Map.entry(NCR_DISPOSITION_REQUIRED, "不合格品处置方式不能为空"),
            Map.entry(OEE_PARAM_INVALID, "OEE 参数非法，请检查计划工时、产量与合格量"),
            Map.entry(INSPECTION_NOT_FOUND, "检验单不存在或无权访问"),
            Map.entry(NCR_NOT_FOUND, "不合格品单不存在或无权访问"),
            Map.entry(EQUIPMENT_NOT_FOUND, "设备不存在或无权访问"),
            Map.entry(MAINTENANCE_PLAN_NOT_FOUND, "保养计划不存在或无权访问"),
            Map.entry(MAINTENANCE_ORDER_NOT_FOUND, "保养工单不存在或无权访问"),
            Map.entry(TOOL_NOT_FOUND, "量具不存在或无权访问"),
            Map.entry(CALIBRATION_PLAN_NOT_FOUND, "校准计划不存在或无权访问"),
            Map.entry(TOOL_LOAN_NOT_FOUND, "量具借还记录不存在或无权访问"),
            Map.entry(SPARE_PART_NOT_FOUND, "设备备件不存在或无权访问"),
            Map.entry(QC_STATE_CONFLICT, "质量单据当前状态不允许该操作"),
            Map.entry(INSPECTION_ORDER_NO_CONFLICT, "检验单号已存在"),
            Map.entry(EQUIPMENT_CODE_CONFLICT, "设备编码已存在"),
            Map.entry(TOOL_CODE_CONFLICT, "量具编号已存在"),
            Map.entry(SPARE_PART_CODE_CONFLICT, "备件编号已存在"),
            Map.entry(TOOL_EXPIRED, "量具校准已过期，不可用于本次检验"),
            Map.entry(NCR_ALREADY_EXISTS, "该来源已存在不合格品单，请勿重复创建"),
            Map.entry(ANALYTICS_INVALID, "分析与报表参数非法，请检查维度、指标、周期或阈值"),
            Map.entry(SNAPSHOT_NOT_FOUND, "驾驶舱快照不存在或无权访问"),
            Map.entry(REPORT_NOT_FOUND, "报表定义不存在或无权访问"),
            Map.entry(REPORT_SCHEDULE_NOT_FOUND, "报表计划不存在或无权访问"),
            Map.entry(ALERT_RULE_NOT_FOUND, "预警规则不存在或无权访问"),
            Map.entry(ALERT_EVENT_NOT_FOUND, "预警事件不存在或无权访问"),
            Map.entry(ALERT_STATE_CONFLICT, "分析单据当前状态不允许该操作"),
            Map.entry(REPORT_NO_CONFLICT, "报表编号已存在"),
            Map.entry(SCHEDULE_NO_CONFLICT, "报表计划编号已存在"),
            Map.entry(ALERT_RULE_NO_CONFLICT, "预警规则编号已存在"),
            Map.entry(ALERT_PLAN_NOT_FOUND, "预警计划建议不存在或无权访问"),
            Map.entry(ALERT_PLAN_ALREADY_EXISTS, "该预警事件已存在未取消的计划建议"),
            Map.entry(RETURN_INVALID, "退货参数非法：源订单未收货/发货、仓库或行号不正确"),
            Map.entry(PURCHASE_RETURN_NOT_FOUND, "采购退货单不存在或无权访问"),
            Map.entry(SALES_RETURN_NOT_FOUND, "销售退货单不存在或无权访问"),
            Map.entry(PURCHASE_REQUISITION_NOT_FOUND, "采购申请单不存在或无权访问"),
            Map.entry(SALES_QUOTATION_NOT_FOUND, "销售报价单不存在或无权访问"),
            Map.entry(RETURN_QUANTITY_EXCEEDED, "退货数量超过订单可退数量"),
            Map.entry(RETURN_STATE_CONFLICT, "退货单当前状态不允许该操作"),
            Map.entry(RETURN_OFFSET_EXCEEDED, "退货冲减额超过往来未核销余额"),
            Map.entry(PRICE_LIST_NOT_FOUND, "价目表无匹配记录或不在有效期内"),
            Map.entry(PRICE_LIST_CONFLICT, "价目表同「类型 + 往来方 + 物料」已存在"),
            Map.entry(SAFETY_STOCK_INVALID, "安全库存参数非法：数量不能为负，且最高库存量不得低于安全库存量"),
            Map.entry(SAFETY_STOCK_NOT_FOUND, "安全库存记录不存在或无权访问"),
            Map.entry(SAFETY_STOCK_CONFLICT, "该仓库与物料已配置安全库存"),
            Map.entry(MRP_INVALID, "MRP 参数非法：请检查需求行、数量与 BOM 版本"),
            Map.entry(MRP_BOM_FETCH_FAILED, "PDM BOM 快照拉取失败或快照不完整，本次运算已终止"),
            Map.entry(MRP_RUN_NOT_FOUND, "MRP 运行记录不存在或无权访问"),
            Map.entry(MRP_PLANNED_ORDER_NOT_FOUND, "MRP 计划订单不存在或无权访问"),
            Map.entry(CRP_INVALID, "CRP 参数非法：查询区间不能超过 62 天，且开始日期不得晚于结束日期"),
            Map.entry(ROUTING_FETCH_FAILED, "PDM 工艺路线快照拉取失败，请稍后重试"),
            Map.entry(OPERATION_INVALID, "生产工序参数非法，请检查报工数量与工序顺序"),
            Map.entry(WORK_CENTER_NOT_FOUND, "工作中心不存在或无权访问"),
            Map.entry(PRODUCTION_OPERATION_NOT_FOUND, "生产工序不存在或无权访问"),
            Map.entry(WORK_CENTER_CODE_CONFLICT, "工作中心编码已存在"),
            Map.entry(OPERATION_REPORT_EXCEEDED, "工序累计报工数量超过计划数量"),
            Map.entry(MATERIAL_RETURN_EXCEEDED, "退料数量超过已领数量"),
            Map.entry(MATERIAL_SCRAP_EXCEEDED, "报废数量超过已领数量"),
            Map.entry(MES_GATEWAY_FAILED, "MES 服务不可达或返回异常，请稍后重试"),
            Map.entry(MES_CALLBACK_INVALID, "MES 回传报文非法：缺少事件键、单号或数量"),
            Map.entry(MES_CALLBACK_STATE_CONFLICT, "订单当前状态不允许 MES 完工确认"),
            Map.entry(BATCH_INVALID, "批次参数非法：批次号不能为空，且有效期不得早于生产日期"),
            Map.entry(BATCH_NOT_FOUND, "批次不存在或未登记"),
            Map.entry(BATCH_QUANTITY_EXCEEDED, "批次可用数量不足，禁止按批次负库存"),
            Map.entry(ASSET_INVALID, "固定资产参数非法：原值须大于 0、使用月数须大于 0、残值率须在 0 到 1 之间"),
            Map.entry(ASSET_NOT_FOUND, "固定资产不存在"),
            Map.entry(ASSET_PERIOD_ALREADY_DEPRECIATED, "该期间已完成折旧计提，禁止重复计提"),
            Map.entry(ASSET_ALREADY_DISPOSED, "固定资产已处置，不允许再次操作"),
            Map.entry(COST_INVALID, "成本核算参数非法：请检查期间、成本中心、成本类型与分摊数量"),
            Map.entry(COST_NOT_FOUND, "成本归集记录不存在，请先录入本期成本"),
            Map.entry(COST_PERIOD_ALREADY_ALLOCATED, "该期间已完成成本分摊，禁止重复运行"),
            Map.entry(BUDGET_INVALID, "预算参数非法：请检查期间、科目编码与预算金额"),
            Map.entry(FUND_INVALID, "资金参数非法：请检查期间、银行账户、方向、类别与计划金额"),
            Map.entry(BANK_ACCOUNT_NOT_FOUND, "银行账户不存在或无权访问"),
            Map.entry(BANK_ACCOUNT_CODE_CONFLICT, "银行账户编码已存在"),
            Map.entry(NOTE_INVALID, "票据参数非法：请检查票号、类型、往来方、承兑行、金额与出票/到期日"),
            Map.entry(NOTE_NOT_FOUND, "票据不存在或无权访问"),
            Map.entry(NOTE_NO_CONFLICT, "票据号码已存在"),
            Map.entry(NOTE_STATE_CONFLICT, "票据当前状态不允许该操作"),
            Map.entry(HR_CONTRACT_INVALID, "劳动合同参数非法：请检查合同编号、类型、日期与终止原因"),
            Map.entry(HR_CONTRACT_NOT_FOUND, "劳动合同不存在或无权访问"),
            Map.entry(HR_CONTRACT_NO_CONFLICT, "合同编号已存在"),
            Map.entry(HR_CONTRACT_STATE_CONFLICT, "劳动合同当前状态不允许该操作"),
            Map.entry(HR_RECRUIT_INVALID, "招聘参数非法：请检查候选人、面试与 Offer 信息"),
            Map.entry(CANDIDATE_NOT_FOUND, "候选人不存在或无权访问"),
            Map.entry(OFFER_NOT_FOUND, "招聘 Offer 不存在或无权访问"),
            Map.entry(CANDIDATE_STATE_CONFLICT, "候选人当前状态不允许该操作"),
            Map.entry(OFFER_STATE_CONFLICT, "Offer 当前状态不允许该操作"),
            Map.entry(CANDIDATE_CODE_CONFLICT, "候选人编号已存在"),
            Map.entry(HR_ATTENDANCE_INVALID, "考勤增强参数非法：请检查班次编码、名称、上下班时间与工时"),
            Map.entry(SHIFT_NOT_FOUND, "班次不存在或无权访问"),
            Map.entry(SHIFT_CODE_CONFLICT, "班次编码已存在"),
            Map.entry(HR_PAYROLL_DEDUCTION_INVALID, "专项附加扣除参数非法：请检查员工、扣除类型、金额与状态"),
            Map.entry(DEDUCTION_NOT_FOUND, "专项附加扣除配置不存在或无权访问"),
            Map.entry(DEDUCTION_CONFLICT, "该员工此扣除类型已配置，请勿重复建档"),
            Map.entry(BONUS_INVALID, "年终奖参数非法：请检查员工、奖金年度与奖金金额"),
            Map.entry(BONUS_NOT_FOUND, "年终奖记录不存在或无权访问"),
            Map.entry(BONUS_CONFLICT, "该员工该年度年终奖已存在，请勿重复创建"),
            Map.entry(PAYROLL_ITEM_INVALID, "薪资项参数非法：请检查编码、名称、类型与金额"),
            Map.entry(PAYROLL_ITEM_NOT_FOUND, "薪资项不存在或无权访问"),
            Map.entry(PAYROLL_ITEM_CONFLICT, "薪资项编码已存在，请更换编码"),
            Map.entry(HEADCOUNT_INVALID, "编制参数非法：请检查组织、岗位、编制数与状态"),
            Map.entry(HEADCOUNT_NOT_FOUND, "编制记录不存在或无权访问"),
            Map.entry(HEADCOUNT_CONFLICT, "该组织该岗位的编制已存在，请直接编辑"),
            Map.entry(POSITION_INVALID, "岗位参数非法：请检查岗位编码、名称、职级与状态"),
            Map.entry(POSITION_NOT_FOUND, "岗位不存在或无权访问"),
            Map.entry(POSITION_CONFLICT, "岗位编码已存在，请更换编码"),
            Map.entry(SALARY_ADJUST_INVALID, "调薪参数非法：请检查员工、调薪年度、比例与生效日期"),
            Map.entry(SALARY_ADJUST_NOT_FOUND, "调薪建议不存在或无权访问"),
            Map.entry(SALARY_ADJUST_CONFLICT, "该员工该年度调薪建议已存在，请勿重复生成"),
            Map.entry(ANNUAL_SETTLE_INVALID, "年度汇算参数非法：请检查员工、纳税年度与金额"),
            Map.entry(ANNUAL_SETTLE_NOT_FOUND, "年度汇算记录不存在或无权访问"),
            Map.entry(ANNUAL_SETTLE_CONFLICT, "该员工该纳税年度汇算记录已存在，请勿重复生成"),
            Map.entry(REPORT_EXPORT_FAILED, "报表导出失败，请稍后重试或联系管理员"),
            Map.entry(REPORT_EXPORT_TASK_NOT_FOUND, "报表导出任务不存在或无权访问"),
            Map.entry(REPORT_EXPORT_TASK_NOT_READY, "报表导出任务尚未完成，请稍后再试"),
            Map.entry(REPORT_EXPORT_TASK_STATE_INVALID, "报表导出任务状态不允许该操作"));

    /**
     * 私有构造器：错误码常量类，禁止实例化。
     */
    private ErpErrorCode() {
    }

    /**
     * 查询错误码默认提示语。
     *
     * @param code 业务错误码
     * @return 默认提示语；未知码返回通用失败文案
     */
    public static String messageOf(int code) {
        return MESSAGES.getOrDefault(code, "ERP 操作失败");
    }

    /**
     * 以错误码构造业务异常。
     *
     * @param code 业务错误码
     * @return 业务异常
     */
    public static BizException exception(int code) {
        return new BizException(code, messageOf(code));
    }

    /**
     * 以错误码与自定义消息构造业务异常。
     *
     * @param code 业务错误码
     * @param message 自定义提示语
     * @return 业务异常
     */
    public static BizException exception(int code, String message) {
        return new BizException(code, message);
    }
}
