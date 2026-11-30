package com.bluewhale.erp.hr.application.command;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.LocalDate;

/**
 * 劳动合同续签命令。
 *
 * @author BlueWhale
 */
@Data
public class ContractRenewCommand {

    /** 新的合同结束日期 */
    @NotNull
    private LocalDate endDate;
}
