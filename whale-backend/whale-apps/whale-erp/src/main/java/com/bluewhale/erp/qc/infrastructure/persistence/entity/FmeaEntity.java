package com.bluewhale.erp.qc.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.LocalDate;

/**
 * FMEA 条目实体，对应表 {@code erp_qc_fmea}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_qc_fmea")
public class FmeaEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** FMEA 编号 */
    private String fmeaNo;

    /** 物料编码 */
    private String itemCode;

    /** 物料名称快照 */
    private String itemName;

    /** 过程/工序名称 */
    private String processName;

    /** 失效模式 */
    private String failureMode;

    /** 失效影响 */
    private String failureEffect;

    /** 失效原因 */
    private String failureCause;

    /** 严重度 */
    private Integer severity;

    /** 频度 */
    private Integer occurrence;

    /** 探测度 */
    private Integer detection;

    /** 风险优先数 */
    private Integer rpn;

    /** 改进措施 */
    private String actionPlan;

    /** 责任人 */
    private String responsible;

    /** 计划完成日期 */
    private LocalDate targetDate;

    /** 状态 */
    private String status;

    /** 备注 */
    private String remark;
}
