package com.bluewhale.erp.hr.application.command;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

/**
 * 薪资年度汇算生成命令。
 *
 * <p>汇总一个纳税年度内已确认工资条，按综合所得年度税率计算应主要补/应退税额。</p>
 *
 * @author BlueWhale
 */
@Data
public class AnnualSettlementGenerateCommand {

    /** 纳税年度 */
    @NotNull
    @Min(2000)
    @Max(2100)
    private Integer taxYear;

    /** 备注 */
    private String remark;
}
