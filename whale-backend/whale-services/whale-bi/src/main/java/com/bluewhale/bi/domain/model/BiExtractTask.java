package com.bluewhale.bi.domain.model;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * BI 抽取任务：把一个 {@code source_mode=EXTRACT} 数据集按水位同步到自有宽表。
 *
 * <p>任务与数据集一对一（{@code uk_bi_extract_task(tenant_id, dataset_id, deleted)}）。
 * {@code lastWatermark} 是「已成功写入宽表的最大水位」，运行前先删除
 * {@code 水位 >= lastWatermark} 的行再写入，保证失败重跑幂等。</p>
 *
 * @author BlueWhale
 */
@Data
public class BiExtractTask {

    /** 主键 */
    private Long id;

    /** 租户 ID（调度线程跨租户扫描时用于绑定租户上下文） */
    private Long tenantId;

    /** 数据集 ID */
    private Long datasetId;

    /** 抽取模式：FULL 全量覆盖 / INCREMENT 水位增量 */
    private String extractMode;

    /** 增量水位字段（INCREMENT 必填） */
    private String watermarkField;

    /** 最近一次成功写入的最大水位 */
    private String lastWatermark;

    /** 宽表名（与数据集冗余，便于定位） */
    private String extractTable;

    /** 单批读取行数上限 */
    private int batchSize;

    /** 调度表达式（M5 落库；调度接入在订阅推送阶段完成） */
    private String cron;

    /** 状态：1 运行 / 0 停止 */
    private int status;

    /** 最近一次运行结果：NEVER / SUCCESS / FAILED */
    private String lastStatus;

    /** 最近一次写入行数 */
    private long lastRows;

    /** 最近一次运行耗时（毫秒） */
    private long lastCostMs;

    /** 最近一次失败原因（成功时清空） */
    private String lastError;

    /** 最近一次运行时间 */
    private LocalDateTime lastRunAt;

    /** 最近一次调度认领时间（cron 到期判定与多实例抢占） */
    private LocalDateTime lastScheduleAt;

    /** 说明 */
    private String description;

    /** 创建时间 */
    private LocalDateTime createTime;

    /** 更新时间 */
    private LocalDateTime updateTime;
}
