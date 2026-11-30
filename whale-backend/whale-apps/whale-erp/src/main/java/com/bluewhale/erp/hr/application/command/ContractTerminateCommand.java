package com.bluewhale.erp.hr.application.command;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.LocalDate;

/**
 * 劳动合同终止命令。
 *
 * @author BlueWhale
 */
@Data
public class ContractTerminateCommand {

    /** 终止日期 */
    @NotNull
    private LocalDate terminatedDate;

    /** 终止原因 */
    @NotBlank
    private String terminationReason;
}
