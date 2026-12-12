package com.bluewhale.bi.domain.model;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * BI 导出任务。
 *
 * <p>导出的 CSV / XLSX 本体存 whale-file，本对象只留 {@code fileId} 与运行留痕；
 * 状态迁移固定为 {@code PENDING → RUNNING → SUCCESS/FAILED}，失败必须写原因，
 * 避免前端只看到「失败」而无从定位。</p>
 *
 * @author BlueWhale
 */
@Data
public class BiExportTask {

    /** 导出目标：图表 */
    public static final String TARGET_CHART = "CHART";

    /** 导出目标：数据集 */
    public static final String TARGET_DATASET = "DATASET";

    /** 排队中 */
    public static final String STATUS_PENDING = "PENDING";

    /** 生成中 */
    public static final String STATUS_RUNNING = "RUNNING";

    /** 成功 */
    public static final String STATUS_SUCCESS = "SUCCESS";

    /** 失败 */
    public static final String STATUS_FAILED = "FAILED";

    /** 主键 */
    private Long id;

    /** 租户ID */
    private Long tenantId;

    /** 导出目标类型 */
    private String targetType;

    /** 图表ID（targetType=CHART） */
    private Long chartId;

    /** 数据集ID（targetType=DATASET） */
    private Long datasetId;

    /** 导出格式 */
    private String format;

    /** whale-file 文件ID */
    private Long fileId;

    /** 导出文件名 */
    private String fileName;

    /** 导出行数 */
    private long rowCount;

    /** 状态 */
    private String status;

    /** 失败原因 */
    private String errorMessage;

    /** 生成耗时（毫秒） */
    private long costMs;

    /** 开始时间 */
    private LocalDateTime startedAt;

    /** 结束时间 */
    private LocalDateTime finishedAt;

    /** 创建时间 */
    private LocalDateTime createTime;

    /** 更新时间 */
    private LocalDateTime updateTime;
}
