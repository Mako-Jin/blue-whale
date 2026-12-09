package com.bluewhale.farm.application.command;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

/**
 * 玩家浇水 / 收获命令。
 *
 * @author BlueWhale
 */
@Data
public class PlotActionCommand {

    /** 客户端读取到的农场版本 */
    @NotNull(message = "农场版本不能为空")
    @Min(value = 1, message = "农场版本非法")
    private Long expectedVersion;
}
