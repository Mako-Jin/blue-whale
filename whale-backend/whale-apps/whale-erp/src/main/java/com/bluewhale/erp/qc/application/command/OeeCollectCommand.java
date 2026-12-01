package com.bluewhale.erp.qc.application.command;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.List;

/**
 * OEE 批量采集命令（MES / SCADA 网关推送）。
 *
 * @author BlueWhale
 */
@Data
public class OeeCollectCommand {

    /** 采集批次号（租户内唯一，重复推送幂等） */
    @NotBlank
    @Size(max = 64)
    private String batchNo;

    /** 采集来源：MES / SCADA */
    @NotBlank
    private String source;

    /** 采集明细 */
    @NotEmpty
    @Valid
    private List<OeeRecordCommand> records;

    /** 备注 */
    @Size(max = 255)
    private String remark;
}
