package com.bluewhale.bi.application.command;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 抽取任务新增 / 编辑命令。
 *
 * <p>数据集必须是 {@code source_mode=EXTRACT}；{@code extractMode=INCREMENT} 时
 * {@code watermarkField} 必填且必须出现在数据集字段中。</p>
 *
 * @author BlueWhale
 */
@Data
public class ExtractTaskSaveCommand {

    /** 数据集主键 */
    @NotNull(message = "数据集不能为空")
    private Long datasetId;

    /** 抽取模式：FULL 全量覆盖 / INCREMENT 水位增量 */
    @Pattern(regexp = "^(FULL|INCREMENT)$", message = "抽取模式取值为 FULL 或 INCREMENT")
    private String extractMode;

    /** 增量水位字段 */
    @Pattern(regexp = "^[A-Za-z_][A-Za-z0-9_]{0,63}$", message = "水位字段必须是合法标识符")
    private String watermarkField;

    /** 单批读取行数上限 */
    @Min(value = 100, message = "批量至少 100 行")
    @Max(value = 20000, message = "批量最多 20000 行")
    private Integer batchSize;

    /** 调度表达式（落库，调度接入在订阅推送阶段） */
    @Size(max = 64, message = "调度表达式最多 64 个字符")
    private String cron;

    /** 状态：1 运行 / 0 停止 */
    private Integer status;

    /** 说明 */
    @Size(max = 500, message = "说明最多 500 个字符")
    private String description;
}
