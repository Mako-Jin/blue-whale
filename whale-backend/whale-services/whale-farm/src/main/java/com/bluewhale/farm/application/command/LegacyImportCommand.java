package com.bluewhale.farm.application.command;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * 本地旧存档一次性导入命令。
 *
 * @author BlueWhale
 */
@Data
public class LegacyImportCommand {

    /** 客户端读取到的空白农场版本（应为 1） */
    @NotNull(message = "农场版本不能为空")
    @Min(value = 1, message = "农场版本非法")
    private Long expectedVersion;

    /** 本地菜畦 */
    @NotNull(message = "菜畦列表不能为空")
    @Size(max = 32, message = "最多导入 32 块菜畦")
    private List<@Valid ImportPlotCommand> plots = new ArrayList<>();

    /** 本地粮仓 */
    private Map<String, Integer> granary;

    /** 本地农事册 */
    private List<String> album;
}
