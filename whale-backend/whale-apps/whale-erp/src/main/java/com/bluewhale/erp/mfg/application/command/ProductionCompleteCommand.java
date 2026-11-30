package com.bluewhale.erp.mfg.application.command;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 生产完工入库命令。
 *
 * @author BlueWhale
 */
@Data
public class ProductionCompleteCommand {

    /** 完工日期 */
    @NotNull
    private LocalDate completeDate;

    /** 本次完工数量 */
    @NotNull
    private BigDecimal quantity;

    /** 批次号（可选，填写则登记批次并写入完工入库流水） */
    private String batchNo;

    /** 批次生产日期（可选） */
    private LocalDate productionDate;

    /** 批次有效期至（可选） */
    private LocalDate expiryDate;
}
