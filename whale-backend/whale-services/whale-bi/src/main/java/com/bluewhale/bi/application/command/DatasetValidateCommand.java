package com.bluewhale.bi.application.command;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 数据集 SQL 试算命令（不落库，仅校验语法并发现字段）。
 *
 * @author BlueWhale
 */
@Data
public class DatasetValidateCommand {

    /** 所属数据源 */
    @NotNull(message = "数据源不能为空")
    private Long datasourceId;

    /** 数据集 SQL（单条 SELECT） */
    @NotBlank(message = "数据集 SQL 不能为空")
    @Size(max = 20000, message = "数据集 SQL 最多 20000 个字符")
    private String sqlText;
}
