package com.bluewhale.bi.application.view;

import com.bluewhale.bi.domain.model.PreAggregateMeasure;
import lombok.Data;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * 预聚合视图。
 *
 * @author BlueWhale
 */
@Data
public class PreAggregateView {

    /** 主键 */
    private Long id;

    /** 数据集主键 */
    private Long datasetId;

    /** 数据集编码 */
    private String datasetCode;

    /** 数据集名称 */
    private String datasetName;

    /** 预聚合编码 */
    private String code;

    /** 预聚合名称 */
    private String name;

    /** 汇总表名 */
    private String aggTable;

    /** 维度字段 */
    private List<String> dimensions = new ArrayList<>();

    /** 度量字段与聚合 */
    private List<PreAggregateMeasure> measures = new ArrayList<>();

    /** 刷新方式 */
    private String refreshMode;

    /** 定时刷新表达式 */
    private String cron;

    /** 状态 */
    private int status;

    /** 最近一次刷新结果 */
    private String lastStatus;

    /** 最近一次写入行数 */
    private long lastRows;

    /** 最近一次耗时（毫秒） */
    private long lastCostMs;

    /** 最近一次失败原因 */
    private String lastError;

    /** 最近一次刷新完成时间 */
    private LocalDateTime lastRefreshAt;

    /** 说明 */
    private String description;

    /** 更新时间 */
    private LocalDateTime updateTime;
}
