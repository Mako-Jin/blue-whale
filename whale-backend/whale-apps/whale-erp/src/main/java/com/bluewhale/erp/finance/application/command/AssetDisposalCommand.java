package com.bluewhale.erp.finance.application.command;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 固定资产处置命令。
 *
 * @author BlueWhale
 */
@Data
public class AssetDisposalCommand {

    /** 处置日期 */
    @NotNull
    private LocalDate disposedDate;

    /** 处置收入（可为空，视为 0） */
    private BigDecimal disposalAmount;

    /** 处置收款科目（可为空，默认银行存款） */
    private String offsetAccount;

    /** 凭证日期（可为空，默认处置日期） */
    private LocalDate voucherDate;
}
