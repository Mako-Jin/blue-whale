package com.bluewhale.bi.application.view;

import lombok.Data;

import java.util.List;

/**
 * 图表取数视图（渲染接口契约）。
 *
 * @author BlueWhale
 */
@Data
public class ChartDataView {

    /** 列定义（含字段键、角色、聚合） */
    private List<ChartColumnView> columns;

    /** 行数据（每行按列顺序） */
    private List<List<Object>> rows;

    /** 本次返回行数 */
    private int total;

    /** 是否命中缓存（M1 未启用缓存，恒为 {@code false}） */
    private boolean cached;

    /** 是否因行数上限被截断 */
    private boolean truncated;

    /** 查询耗时（毫秒） */
    private long costMs;
}
