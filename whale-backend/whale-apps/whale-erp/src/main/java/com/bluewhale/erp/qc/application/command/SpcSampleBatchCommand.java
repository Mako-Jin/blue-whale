package com.bluewhale.erp.qc.application.command;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * SPC 样本批量录入命令：同一物料、同一质量特性的一次测量批次。
 *
 * @author BlueWhale
 */
@Data
public class SpcSampleBatchCommand {

    /** 物料编码 */
    @NotBlank
    private String itemCode;

    /** 物料名称快照 */
    private String itemName;

    /** 质量特性 */
    @NotBlank
    private String characteristic;

    /** 设备/工序编码 */
    private String equipmentNo;

    /** 规格上限 */
    private BigDecimal usl;

    /** 规格下限 */
    private BigDecimal lsl;

    /** 目标值 */
    private BigDecimal targetValue;

    /** 测量日期 */
    @NotNull
    private LocalDate measureDate;

    /** 测量人 */
    private String operator;

    /** 备注 */
    private String remark;

    /** 实测值列表（单个批次最多 50 个） */
    @NotEmpty
    @Size(max = 50)
    private List<@NotNull BigDecimal> values;
}
