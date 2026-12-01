package com.bluewhale.erp.qc.application.command;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.LocalDate;

/**
 * 量具归还命令。
 *
 * @author BlueWhale
 */
@Data
public class ToolLoanReturnCommand {

    /** 归还日期 */
    @NotNull
    private LocalDate returnDate;
}
