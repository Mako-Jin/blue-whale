package com.bluewhale.farm.application.command;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

/**
 * 管理端作物上下架命令。
 *
 * @author BlueWhale
 */
@Data
public class CropEnabledCommand {

    /** 是否启用 */
    @NotNull(message = "启用状态不能为空")
    private Boolean enabled;
}
