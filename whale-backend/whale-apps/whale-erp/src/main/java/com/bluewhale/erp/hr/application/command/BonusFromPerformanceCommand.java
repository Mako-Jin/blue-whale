package com.bluewhale.erp.hr.application.command;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;
import java.util.Map;

/**
 * 按绩效结果生成年终奖命令。
 *
 * <p>奖金金额 = 基础奖金金额 × 绩效等级系数；等级系数可覆盖，未提供时按默认
 * A=1.5、B=1.2、C=1.0、D=0.5 计算。</p>
 *
 * @author BlueWhale
 */
@Data
public class BonusFromPerformanceCommand {

    /** 绩效周期主键 */
    @NotNull
    private Long cycleId;

    /** 奖金所属年度 */
    @NotNull
    @Min(2000)
    @Max(2100)
    private Integer bonusYear;

    /** 基础奖金金额（乘以等级系数得到奖金） */
    @NotNull
    @DecimalMin("0.01")
    private BigDecimal baseAmount;

    /** 等级系数覆盖（可选，键为 A/B/C/D，未提供的等级取默认系数） */
    private Map<String, BigDecimal> gradeCoefficients;

    /** 备注 */
    private String remark;
}
