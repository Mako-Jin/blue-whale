package com.bluewhale.mes.execution.vo;

import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 批次领用去向视图：这批料领到了哪张工单、哪道工序。
 *
 * <p>批次台账只回答"还有多少"，正向追溯要回答"这批已被领走的料做成了什么"。
 * 这条链在 MES 侧是「领料明细（batchNo）→ 领料单（workOrderId / taskId）→ 工单 + 工序」，
 * ERP 的库存流水里没有工单号，所以由 MES 单独提供。</p>
 *
 * @author BlueWhale
 */
@Data
public class MesBatchIssueVO {

    /** 领料单号 */
    private String issueNo;

    /** 领料类型：ISSUE 领料 / SUPPLEMENT 补料 */
    private String issueType;

    /** 工单 ID */
    private Long workOrderId;

    /** 工单编码 */
    private String workOrderCode;

    /** 工单名称 */
    private String workOrderName;

    /** 任务 ID */
    private Long taskId;

    /** 任务号 */
    private String taskNo;

    /** 工序编码 */
    private String operationCode;

    /** 物料编码 */
    private String itemCode;

    /** 物料名称 */
    private String itemName;

    /** 领用数量 */
    private BigDecimal quantity;

    /** 计量单位 */
    private String uom;

    /** 批次号 */
    private String batchNo;

    /** 领料时间 */
    private LocalDateTime issuedAt;
}
