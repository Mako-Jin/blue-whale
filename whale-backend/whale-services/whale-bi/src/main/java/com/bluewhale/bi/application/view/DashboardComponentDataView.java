package com.bluewhale.bi.application.view;

import lombok.Data;

/**
 * 大屏单个图表组件的数据视图。
 *
 * <p>组件级失败返回 {@code error}，不阻断其它组件渲染；禁止用 0 或假数据填充。</p>
 *
 * @author BlueWhale
 */
@Data
public class DashboardComponentDataView {

    /** 组件 ID（布局内唯一） */
    private String componentId;

    /** 图表 ID */
    private String chartId;

    /** 图表名称 */
    private String chartName;

    /** 图表类型 */
    private String chartType;

    /** 图表样式 JSON（渲染色板/标题/图例） */
    private String styleJson;

    /** 取数结果（失败为空） */
    private ChartDataView data;

    /** 失败原因（成功为空） */
    private String error;
}
