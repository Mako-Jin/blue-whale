package com.bluewhale.erp.hr.application.command;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Map;

/**
 * 按绩效结果生成调薪建议命令。
 *
 * <p>调薪金额 = 调薪前月基本工资 × 等级比例；等级比例可覆盖，未提供时按默认
 * A=0.10、B=0.05、C=0、D=-0.05 计算。</p>
 *
 * @author BlueWhale
 */
@Data
public class SalaryAdjustmentFromPerformanceCommand {

    /** 绩效周期主键 */
    @NotNull
    private Long cycleId;

    /** 调薪年度 */
    @NotNull
    @Min(2000)
    @Max(2100)
    private Integer adjustYear;

    /** 等级比例覆盖（可选，键为 A/B/C/D，未提供的等级取默认比例） */
    private Map<String, BigDecimal> gradeRatios;

    /** 生效日期 */
    @NotNull
    private LocalDate effectiveDate;

    /** 备注 */
    private String remark;
}
