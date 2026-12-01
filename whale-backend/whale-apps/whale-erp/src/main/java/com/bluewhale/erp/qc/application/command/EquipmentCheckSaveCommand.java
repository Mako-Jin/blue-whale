package com.bluewhale.erp.qc.application.command;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.LocalDate;

/**
 * 设备点检保存命令（同设备同日期重复提交覆盖同一记录）。
 *
 * @author BlueWhale
 */
@Data
public class EquipmentCheckSaveCommand {

    /** 设备编码 */
    @NotBlank
    private String equipmentNo;

    /** 点检日期 */
    @NotNull
    private LocalDate checkDate;

    /** 点检人 */
    @NotBlank
    private String checker;

    /** 点检结果：NORMAL / ABNORMAL */
    private String result;

    /** 异常描述（结果为 ABNORMAL 时必填） */
    private String abnormalDesc;

    /** 备注 */
    private String remark;
}
