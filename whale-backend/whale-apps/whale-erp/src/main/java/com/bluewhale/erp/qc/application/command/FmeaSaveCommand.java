package com.bluewhale.erp.qc.application.command;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDate;

/**
 * FMEA 条目新增/编辑命令。
 *
 * @author BlueWhale
 */
@Data
public class FmeaSaveCommand {

    /** 物料编码 */
    @NotBlank
    @Size(max = 64)
    private String itemCode;

    /** 物料名称快照 */
    @Size(max = 128)
    private String itemName;

    /** 过程/工序名称 */
    @NotBlank
    @Size(max = 128)
    private String processName;

    /** 失效模式 */
    @NotBlank
    @Size(max = 255)
    private String failureMode;

    /** 失效影响 */
    @Size(max = 500)
    private String failureEffect;

    /** 失效原因 */
    @Size(max = 500)
    private String failureCause;

    /** 严重度（1-10） */
    @NotNull
    @Min(1)
    @Max(10)
    private Integer severity;

    /** 频度（1-10） */
    @NotNull
    @Min(1)
    @Max(10)
    private Integer occurrence;

    /** 探测度（1-10） */
    @NotNull
    @Min(1)
    @Max(10)
    private Integer detection;

    /** 改进/预防措施 */
    @Size(max = 500)
    private String actionPlan;

    /** 责任人 */
    @Size(max = 128)
    private String responsible;

    /** 计划完成日期 */
    private LocalDate targetDate;

    /** 状态（编辑时可选，新建固定为 OPEN） */
    private String status;

    /** 备注 */
    @Size(max = 255)
    private String remark;
}
