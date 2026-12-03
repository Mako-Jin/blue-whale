package com.bluewhale.map.entity;

import com.baomidou.mybatisplus.annotation.FieldFill;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 供应商月度配额用量实体，对应表 {@code map_quota_monthly}。
 *
 * <p>平台级共享：一个供应商一个月一行，跨月自然换行。日表 {@code map_quota_usage}
 * 仍按租户记流水，只用于近七日趋势，不再承担准入判定。</p>
 *
 * @author BlueWhale
 */
@Data
@TableName("map_quota_monthly")
public class MapQuotaMonthly {

    /** 主键ID */
    @TableId(type = IdType.ASSIGN_ID)
    private Long id;

    /** 供应商名 */
    private String provider;

    /** 统计月份（YYYY-MM） */
    private String usageMonth;

    /** 本月已用次数 */
    private Integer usedCount;

    /** 本月上限（0 表示不限） */
    private Integer limitCount;

    /** 创建时间 */
    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createTime;

    /** 更新时间 */
    @TableField(fill = FieldFill.INSERT_UPDATE)
    private LocalDateTime updateTime;
}
