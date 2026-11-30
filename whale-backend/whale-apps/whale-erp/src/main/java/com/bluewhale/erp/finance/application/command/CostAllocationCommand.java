package com.bluewhale.erp.finance.application.command;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import lombok.Data;

import java.util.List;

/**
 * 成本分摊运行命令。
 *
 * @author BlueWhale
 */
@Data
public class CostAllocationCommand {

    /** 期间 yyyyMM */
    @NotBlank
    private String periodCode;

    /** 产品分摊行 */
    @NotEmpty
    @Valid
    private List<CostAllocationLineCommand> lines;
}
