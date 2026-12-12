package com.bluewhale.bi.application.command;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

/**
 * 导出提交命令。
 *
 * <p>{@code targetType=CHART} 时只填 {@code chartId}，{@code =DATASET} 时只填
 * {@code datasetId}；格式支持 CSV 与 XLSX（缺省 CSV），其它格式在用例层按
 * 「格式不支持」失败关闭。</p>
 *
 * @author BlueWhale
 */
@Data
public class ExportCommand {

    /** 导出目标类型：CHART / DATASET */
    @NotBlank(message = "导出目标不能为空")
    @Pattern(regexp = "^(?i)(CHART|DATASET)$", message = "导出目标取值为 CHART 或 DATASET")
    private String targetType;

    /** 图表ID（targetType=CHART 必填） */
    private Long chartId;

    /** 数据集ID（targetType=DATASET 必填） */
    private Long datasetId;

    /** 导出格式：CSV / XLSX，缺省 CSV */
    @Pattern(regexp = "^(?i)(CSV|XLSX)?$", message = "当前仅支持 CSV / XLSX 导出")
    private String format;
}
