package com.bluewhale.erp.qc.application.command;

import jakarta.validation.constraints.Pattern;
import lombok.Data;

/**
 * 设备资产计提折旧命令。
 *
 * @author BlueWhale
 */
@Data
public class EquipmentDepreciateCommand {

    /** 折旧期间 yyyyMM（空表示当前月份） */
    @Pattern(regexp = "\\d{6}", message = "折旧期间须为 yyyyMM")
    private String periodCode;
}
