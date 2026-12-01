package com.bluewhale.erp.hr.domain.model;

import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 员工绩效结果（按周期汇总的快照）。
 *
 * <p>不变量：同一周期同一员工唯一；总分由加权汇总产生，等级由总分推导。</p>
 *
 * @author BlueWhale
 */
@Data
public class PerfResult {

    /** 主键 */
    private Long id;

    /** 绩效周期主键 */
    private Long cycleId;

    /** 员工编号 */
    private String employeeNo;

    /** 员工姓名快照 */
    private String employeeName;

    /** 自评加权得分（无自评时为空） */
    private BigDecimal selfScore;

    /** 上级评估加权得分（无上级评分时为空） */
    private BigDecimal managerScore;

    /** 同事评估加权得分（无同事评分时为空） */
    private BigDecimal peerScore;

    /** 绩效总分 */
    private BigDecimal totalScore;

    /** 等级：A / B / C / D */
    private String grade;

    /** 汇总人 */
    private Long computedBy;

    /** 汇总时间 */
    private LocalDateTime computedAt;

    /** 备注 */
    private String remark;
}
