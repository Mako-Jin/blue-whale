package com.bluewhale.erp.qc.application.command;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

import java.math.BigDecimal;

/**
 * 设备备件新增/编辑命令。
 *
 * @author BlueWhale
 */
@Data
public class SparePartSaveCommand {

    /** 备件编号 */
    @NotBlank
    private String spareNo;

    /** 备件名称 */
    @NotBlank
    private String name;

    /** 规格型号 */
    private String spec;

    /** 计量单位 */
    private String unit;

    /** 适用设备编码（空表示通用备件） */
    private String equipmentNo;

    /** 当前库存数量 */
    private BigDecimal stockQty;

    /** 最低库存量 */
    private BigDecimal minQty;

    /** 存放位置 */
    private String location;

    /** 备注 */
    private String remark;
}
