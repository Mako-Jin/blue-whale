package com.bluewhale.bi.domain.model;

import lombok.Data;

import java.util.ArrayList;
import java.util.List;

/**
 * 图表槽位配置（{@code bi_chart.slot_json} 的领域形态）。
 *
 * <p>槽位只保存数据集字段键，不保存 SQL 片段；维度进 {@code GROUP BY}，度量进聚合函数，
 * 排序与 TOP N 由编译层翻译成受控的 {@code ORDER BY} / {@code LIMIT}。</p>
 *
 * @author BlueWhale
 */
@Data
public class ChartSlot {

    /** 维度字段键（0..5 个，按图表类型限制） */
    private List<String> dimensions = new ArrayList<>();

    /** 度量槽位（0..6 个） */
    private List<ChartMeasure> measures = new ArrayList<>();

    /** 排序字段键（必须是已选维度或度量字段；为空时按类型取默认排序） */
    private String sortField;

    /** 排序方向：ASC / DESC（为空时维度默认 ASC、度量默认 DESC） */
    private String sortOrder;

    /** TOP N（空表示按默认行数上限） */
    private Integer topN;
}
