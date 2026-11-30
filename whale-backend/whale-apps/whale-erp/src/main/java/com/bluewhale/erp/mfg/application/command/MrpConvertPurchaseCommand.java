package com.bluewhale.erp.mfg.application.command;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * MRP 计划订单转采购申请命令。
 *
 * <p>物料、数量与单位取自计划订单；申请日期为空取当天，需求日期为空取计划订单需求日期。</p>
 *
 * @author BlueWhale
 */
@Data
public class MrpConvertPurchaseCommand {

    /** 供应商主键 */
    @NotNull
    private Long supplierId;

    /** 收货仓库主键 */
    @NotNull
    private Long warehouseId;

    /** 预估单价 */
    @NotNull
    private BigDecimal unitPrice;

    /** 申请日期，为空取当天 */
    private LocalDate docDate;

    /** 需求到货日期，为空取计划订单需求日期 */
    private LocalDate requiredDate;

    /** 币种 */
    private String currency;

    /** 备注 */
    private String remark;
}
