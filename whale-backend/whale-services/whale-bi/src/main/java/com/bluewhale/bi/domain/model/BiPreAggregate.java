package com.bluewhale.bi.domain.model;

import lombok.Data;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * BI 预聚合定义：在某个数据集之上按「维度 + 度量」预先算好一张汇总表。
 *
 * <p>汇总表（{@code bi_agg_<id>_<code>}）是派生数据：刷新即「删本租户 + 按维度重算写回」，
 * 因此可以随时重建。图表查询命中该定义时改读汇总表，把「跨域大屏每刷一次都扫明细」
 * 变成「扫已经聚合好的小表」。</p>
 *
 * <p><b>只能命中可二次汇总的聚合</b>：SUM / COUNT / MAX / MIN 可以在汇总结果上再聚合，
 * AVG 与 COUNT_DISTINCT 不行（二次平均会失真、去重计数无法合并），保存时直接拒绝。</p>
 *
 * @author BlueWhale
 */
@Data
public class BiPreAggregate {

    /** 主键 */
    private Long id;

    /** 租户 ID */
    private Long tenantId;

    /** 数据集 ID */
    private Long datasetId;

    /** 预聚合编码（租户内唯一） */
    private String code;

    /** 预聚合名称 */
    private String name;

    /** 汇总表名（服务端生成） */
    private String aggTable;

    /** 维度字段键 */
    private List<String> dimensions = new ArrayList<>();

    /** 度量字段与聚合方式 */
    private List<PreAggregateMeasure> measures = new ArrayList<>();

    /** 刷新方式：MANUAL 手动 / CRON 定时 */
    private String refreshMode;

    /** 定时刷新表达式（refreshMode=CRON） */
    private String cron;

    /** 状态：1 启用 / 0 停用 */
    private int status;

    /** 最近一次刷新结果：NEVER / SUCCESS / FAILED */
    private String lastStatus;

    /** 最近一次写入行数 */
    private long lastRows;

    /** 最近一次刷新耗时（毫秒） */
    private long lastCostMs;

    /** 最近一次失败原因（成功时清空） */
    private String lastError;

    /** 最近一次刷新完成时间 */
    private LocalDateTime lastRefreshAt;

    /** 最近一次调度认领时间（cron 到期判定） */
    private LocalDateTime lastScheduleAt;

    /** 说明 */
    private String description;

    /** 创建时间 */
    private LocalDateTime createTime;

    /** 更新时间 */
    private LocalDateTime updateTime;

    /**
     * 是否启用。
     *
     * @return 启用返回 {@code true}
     */
    public boolean isEnabled() {
        return status == 1;
    }
}
