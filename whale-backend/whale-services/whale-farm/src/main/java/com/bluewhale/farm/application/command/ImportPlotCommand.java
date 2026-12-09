package com.bluewhale.farm.application.command;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/**
 * 本地旧存档中的单块菜畦。
 *
 * @author BlueWhale
 */
@Data
public class ImportPlotCommand {

    /** 菜畦下标 0–31 */
    @Min(value = 0, message = "菜畦下标取值为 0-31")
    @Max(value = 31, message = "菜畦下标取值为 0-31")
    private int index;

    /** 作物编码 */
    @NotBlank(message = "作物编码不能为空")
    private String cropCode;

    /** 本地播种时间（epoch 毫秒）；缺省按服务端当前时间 */
    private Long plantedAt;

    /** 本地是否已浇水 */
    private boolean watered;
}
