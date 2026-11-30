package com.bluewhale.erp.finance.application.command;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

import java.time.LocalDate;

/**
 * 固定资产折旧计提命令。
 *
 * @author BlueWhale
 */
@Data
public class AssetDepreciationCommand {

    /** 计提期间 yyyyMM */
    @NotBlank
    @Pattern(regexp = "\\d{6}")
    private String periodCode;

    /** 凭证日期（可为空，默认期间最后一天） */
    private LocalDate voucherDate;
}
