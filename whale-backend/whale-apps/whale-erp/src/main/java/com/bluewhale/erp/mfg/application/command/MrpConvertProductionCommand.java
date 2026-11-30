package com.bluewhale.erp.mfg.application.command;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.LocalDate;
import java.util.List;

/**
 * MRP 计划订单转生产订单命令。
 *
 * <p>产出物料与计划数量取自计划订单，领料/完工仓库、计划日期与用料由用户填写。</p>
 *
 * @author BlueWhale
 */
@Data
public class MrpConvertProductionCommand {

    /** 领料仓库 */
    @NotNull
    private Long issueWarehouseId;

    /** 完工入库仓库 */
    @NotNull
    private Long targetWarehouseId;

    /** 计划开工日期 */
    @NotNull
    private LocalDate planStartDate;

    /** 计划完工日期 */
    private LocalDate planEndDate;

    /** 备注 */
    private String remark;

    /** 用料 */
    @Valid
    @NotEmpty
    private List<ProductionOrderCreateCommand.Material> materials;
}
