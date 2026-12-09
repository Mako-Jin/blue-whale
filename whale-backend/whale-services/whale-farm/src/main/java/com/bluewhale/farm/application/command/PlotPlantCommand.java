package com.bluewhale.farm.application.command;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

/**
 * 玩家播种命令。
 *
 * @author BlueWhale
 */
@Data
public class PlotPlantCommand {

    /** 作物编码 */
    @NotBlank(message = "作物编码不能为空")
    private String cropCode;

    /** 客户端读取到的农场版本 */
    @NotNull(message = "农场版本不能为空")
    @Min(value = 1, message = "农场版本非法")
    private Long expectedVersion;
}
