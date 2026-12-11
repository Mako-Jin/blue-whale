package com.bluewhale.bi.application.view;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 图表视图（与前端契约字段一致）。
 *
 * @author BlueWhale
 */
@Data
public class ChartView {

    /** 主键 */
    private Long id;

    /** 图表编码 */
    private String code;

    /** 图表名称 */
    private String name;

    /** 所属数据集 */
    private Long datasetId;

    /** 所属数据集编码（展示用） */
    private String datasetCode;

    /** 所属数据集名称（展示用） */
    private String datasetName;

    /** 图表类型 */
    private String chartType;

    /** 槽位配置 JSON */
    private String slotJson;

    /** 样式覆盖 JSON */
    private String styleJson;

    /** 过滤条件 JSON */
    private String filterJson;

    /** TOP N */
    private Integer topN;

    /** 状态：1 启用 / 0 停用 */
    private int status;

    /** 说明 */
    private String description;

    /** 更新时间 */
    private LocalDateTime updateTime;
}
