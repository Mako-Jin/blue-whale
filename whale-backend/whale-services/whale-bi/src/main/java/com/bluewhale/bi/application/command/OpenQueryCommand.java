package com.bluewhale.bi.application.command;

import com.bluewhale.bi.domain.model.ChartFilter;
import com.bluewhale.bi.domain.model.ChartMeasure;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.List;

/**
 * 开放 API 取数命令。
 *
 * <p>只接受「数据集 + 维度/度量/过滤」，<b>永远不接受裸 SQL</b>；字段键由编译层按数据集
 * 字段白名单复核，越界直接拒绝。</p>
 *
 * @author BlueWhale
 */
@Data
public class OpenQueryCommand {

    /** 数据集主键 */
    @NotNull(message = "数据集不能为空")
    private Long datasetId;

    /** 维度字段键 */
    @Size(max = 5, message = "维度最多 5 个")
    private List<String> dimensions;

    /** 度量槽位 */
    @Size(max = 6, message = "度量最多 6 个")
    private List<ChartMeasure> measures;

    /** 过滤条件 */
    @Size(max = 20, message = "过滤条件最多 20 条")
    private List<ChartFilter> filters;

    /** 排序字段（须来自已选槽位） */
    @Size(max = 64, message = "排序字段最多 64 个字符")
    private String sortField;

    /** 排序方向：ASC / DESC */
    @Size(max = 8, message = "排序方向最多 8 个字符")
    private String sortOrder;

    /** TOP N（空表示默认 500 行上限） */
    private Integer topN;
}
