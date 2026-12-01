package com.bluewhale.erp.hr.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 员工绩效结果实体，对应表 {@code erp_hr_perf_result}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_hr_perf_result")
public class PerfResultEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 绩效周期主键 */
    private Long cycleId;

    /** 员工编号 */
    private String employeeNo;

    /** 员工姓名快照 */
    private String employeeName;

    /** 自评加权得分 */
    private BigDecimal selfScore;

    /** 上级评估加权得分 */
    private BigDecimal managerScore;

    /** 同事评估加权得分 */
    private BigDecimal peerScore;

    /** 绩效总分 */
    private BigDecimal totalScore;

    /** 等级 */
    private String grade;

    /** 汇总人 */
    private Long computedBy;

    /** 汇总时间 */
    private LocalDateTime computedAt;

    /** 备注 */
    private String remark;
}
