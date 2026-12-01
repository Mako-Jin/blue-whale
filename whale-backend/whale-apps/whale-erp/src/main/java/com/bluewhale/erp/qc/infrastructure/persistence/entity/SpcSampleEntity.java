package com.bluewhale.erp.qc.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * SPC 过程能力样本实体，对应表 {@code erp_qc_spc_sample}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_qc_spc_sample")
public class SpcSampleEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 物料编码 */
    private String itemCode;

    /** 物料名称快照 */
    private String itemName;

    /** 质量特性 */
    private String characteristic;

    /** 设备/工序编码 */
    private String equipmentNo;

    /** 规格上限 */
    private BigDecimal usl;

    /** 规格下限 */
    private BigDecimal lsl;

    /** 目标值 */
    private BigDecimal targetValue;

    /** 实测值 */
    private BigDecimal measuredValue;

    /** 测量日期 */
    private LocalDate measureDate;

    /** 样本序号 */
    private Integer sampleNo;

    /** 测量人 */
    private String operator;

    /** 备注 */
    private String remark;
}
