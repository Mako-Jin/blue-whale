package com.bluewhale.erp.qc.application.view;

import lombok.Data;

import java.math.BigDecimal;

/**
 * SPC 过程能力汇总视图（按「物料 + 质量特性 + 设备/工序」分组）。
 *
 * @author BlueWhale
 */
@Data
public class SpcCapabilityView {

    /** 物料编码 */
    private String itemCode;

    /** 物料名称快照 */
    private String itemName;

    /** 质量特性 */
    private String characteristic;

    /** 设备/工序编码 */
    private String equipmentNo;

    /** 样本数量 */
    private int sampleCount;

    /** 均值 */
    private BigDecimal mean;

    /** 样本标准差 */
    private BigDecimal stdDev;

    /** 最小值 */
    private BigDecimal minValue;

    /** 最大值 */
    private BigDecimal maxValue;

    /** 规格上限 */
    private BigDecimal usl;

    /** 规格下限 */
    private BigDecimal lsl;

    /** Cp（仅双边规格） */
    private BigDecimal cp;

    /** Cpu */
    private BigDecimal cpu;

    /** Cpl */
    private BigDecimal cpl;

    /** Cpk */
    private BigDecimal cpk;

    /** 判定等级 */
    private String grade;
}
